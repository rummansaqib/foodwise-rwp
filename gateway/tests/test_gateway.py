"""Gateway tests: run with   pytest gateway/tests   from the project root (backend need NOT be running)."""
import importlib
import sys
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


@pytest.fixture()
def gw(tmp_path, monkeypatch):
    (tmp_path / "index.html").write_text("<html>FoodWise SPA</html>")
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "app.js").write_text("console.log(1)")
    monkeypatch.setenv("GATEWAY_STATIC_DIR", str(tmp_path))
    monkeypatch.setenv("GATEWAY_RATE_LIMIT", "5")
    monkeypatch.setenv("GATEWAY_AUTH_RATE_LIMIT", "2")
    monkeypatch.setenv("FOODWISE_BACKEND_URL", "http://backend.test")
    import gateway
    importlib.reload(gateway)

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/boom":
            raise httpx.ConnectError("down")
        return httpx.Response(200, json={"path": request.url.path, "rid": request.headers.get("x-request-id"), "q": str(request.url.query, "utf8")})

    gateway.client = httpx.AsyncClient(base_url="http://backend.test", transport=httpx.MockTransport(handler))
    return TestClient(gateway.app)


def test_proxy_strips_prefix_and_forwards_request_id(gw):
    r = gw.get("/api/restaurants?area=Saddar")
    assert r.status_code == 200 and r.json()["path"] == "/restaurants" and r.json()["q"] == "area=Saddar"
    assert r.json()["rid"] == r.headers["x-request-id"]


def test_backend_down_gives_502_json(gw):
    r = gw.get("/api/boom")
    assert r.status_code == 502 and "not reachable" in r.json()["detail"]


def test_rate_limit_general_and_auth(gw):
    codes = [gw.post("/api/auth/login", json={}).status_code for _ in range(4)]
    assert codes == [200, 200, 429, 429]
    assert gw.post("/api/auth/login", json={}).headers.get("retry-after")


def test_general_rate_limit(gw):
    codes = [gw.get("/api/x").status_code for _ in range(7)]
    assert codes[:5] == [200] * 5 and codes[5] == 429


def test_static_and_spa_fallback(gw):
    assert "FoodWise SPA" in gw.get("/").text
    assert "FoodWise SPA" in gw.get("/find-food").text  # client-side route
    assert gw.get("/assets/app.js").text == "console.log(1)"
    assert gw.get("/../../etc/passwd").status_code in (200, 404) and "root:" not in gw.get("/..%2f..%2fetc/passwd").text
    assert gw.get("/").headers["x-content-type-options"] == "nosniff"
