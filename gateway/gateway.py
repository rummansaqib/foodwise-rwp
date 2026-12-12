"""
FoodWise API Gateway  (single entry point on http://localhost:8080)

    Browser / Android app  ──►  Gateway :8080  ──►  FastAPI backend :8000  ──►  database

What it does
  * /api/*          reverse-proxies to the backend (prefix stripped: /api/auth/login -> /auth/login)
  * everything else serves the built React app (dist/) with single-page-app fallback
  * per-client rate limiting (sliding window): general limit + a stricter one on login/signup
  * request id (X-Request-ID) on every request/response, structured access log
  * security headers, upstream timeouts, clean 502/504 JSON errors when the backend is down
  * /gateway/health reports gateway + backend status

Settings (environment variables, all optional)
  FOODWISE_BACKEND_URL     default http://127.0.0.1:8000
  GATEWAY_STATIC_DIR       default ../dist
  GATEWAY_RATE_LIMIT       requests per minute per client, default 240
  GATEWAY_AUTH_RATE_LIMIT  login/signup attempts per minute per client, default 20
  GATEWAY_TIMEOUT          upstream timeout seconds, default 20
Run:  uvicorn gateway:app --port 8080
"""
import logging
import os
import time
import uuid
from collections import defaultdict, deque
from pathlib import Path

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse, Response

BACKEND_URL = os.getenv("FOODWISE_BACKEND_URL", "http://127.0.0.1:8000").rstrip("/")
STATIC_DIR = Path(os.getenv("GATEWAY_STATIC_DIR", Path(__file__).resolve().parents[1] / "dist")).resolve()
RATE_LIMIT = int(os.getenv("GATEWAY_RATE_LIMIT", "240"))
AUTH_RATE_LIMIT = int(os.getenv("GATEWAY_AUTH_RATE_LIMIT", "20"))
TIMEOUT = float(os.getenv("GATEWAY_TIMEOUT", "20"))
WINDOW = 60.0

HOP_BY_HOP = {"connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailers",
              "transfer-encoding", "upgrade", "host", "content-length", "content-encoding"}

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("gateway")

app = FastAPI(title="FoodWise API Gateway", docs_url=None, redoc_url=None, openapi_url=None)
client = httpx.AsyncClient(base_url=BACKEND_URL, timeout=TIMEOUT)

_hits: dict[str, deque] = defaultdict(deque)


def _limited(key: str, limit: int) -> tuple[bool, int]:
    """Sliding-window limiter. Returns (blocked, retry_after_seconds)."""
    now = time.monotonic()
    q = _hits[key]
    while q and now - q[0] > WINDOW:
        q.popleft()
    if len(q) >= limit:
        return True, max(1, int(WINDOW - (now - q[0])))
    q.append(now)
    return False, 0


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


@app.middleware("http")
async def gateway_middleware(request: Request, call_next):
    rid = request.headers.get("x-request-id") or uuid.uuid4().hex[:12]
    request.state.rid = rid
    started = time.perf_counter()
    path = request.url.path

    if path.startswith("/api/"):
        ip = _client_ip(request)
        sensitive = request.method == "POST" and path in ("/api/auth/login", "/api/auth/signup")
        blocked, retry = _limited(f"{ip}:auth", AUTH_RATE_LIMIT) if sensitive else (False, 0)
        if not blocked:
            blocked, retry = _limited(f"{ip}:all", RATE_LIMIT)
        if blocked:
            resp = JSONResponse({"detail": "Too many requests. Please slow down and try again shortly."},
                                status_code=429, headers={"Retry-After": str(retry)})
            resp.headers["X-Request-ID"] = rid
            log.warning("rid=%s %s %s -> 429 (rate limited) ip=%s", rid, request.method, path, ip)
            return resp

    response = await call_next(request)
    response.headers["X-Request-ID"] = rid
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    ms = (time.perf_counter() - started) * 1000
    log.info("rid=%s %s %s -> %s %.1fms", rid, request.method, path, response.status_code, ms)
    return response


@app.get("/gateway/health")
async def gateway_health():
    try:
        r = await client.get("/health", timeout=3)
        backend = "up" if r.status_code == 200 else f"error {r.status_code}"
    except httpx.HTTPError:
        backend = "down"
    return {"gateway": "up", "backend": backend, "backend_url": BACKEND_URL,
            "frontend": "built" if (STATIC_DIR / "index.html").exists() else "missing (run npm run build)"}


@app.api_route("/api/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"])
async def proxy(path: str, request: Request):
    upstream_headers = {k: v for k, v in request.headers.items() if k.lower() not in HOP_BY_HOP}
    upstream_headers["X-Request-ID"] = request.state.rid
    upstream_headers["X-Forwarded-For"] = _client_ip(request)
    try:
        r = await client.request(
            request.method, "/" + path, params=request.query_params,
            content=await request.body(), headers=upstream_headers,
        )
    except httpx.ConnectError:
        return JSONResponse({"detail": "The FoodWise backend is not reachable. Is it running on " + BACKEND_URL + "?"}, status_code=502)
    except httpx.TimeoutException:
        return JSONResponse({"detail": "The FoodWise backend took too long to respond."}, status_code=504)
    headers = {k: v for k, v in r.headers.items() if k.lower() not in HOP_BY_HOP}
    return Response(content=r.content, status_code=r.status_code, headers=headers)


@app.get("/{full_path:path}")
async def frontend(full_path: str):
    """Serve the built React app; unknown paths fall back to index.html (client-side routing)."""
    index = STATIC_DIR / "index.html"
    if not index.exists():
        return JSONResponse({"detail": "Frontend not built yet. Run `npm run build` in the project root."}, status_code=404)
    candidate = (STATIC_DIR / full_path).resolve()
    if full_path and STATIC_DIR in candidate.parents and candidate.is_file():
        headers = {"Cache-Control": "public, max-age=31536000, immutable"} if "/assets/" in f"/{full_path}" else {}
        return FileResponse(candidate, headers=headers)
    return FileResponse(index, headers={"Cache-Control": "no-cache"})


@app.on_event("shutdown")
async def _close():
    await client.aclose()
