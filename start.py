#!/usr/bin/env python3
"""
FoodWise one-command launcher (Windows / macOS / Linux).

    python start.py            install (first run only), build, then start everything
    python start.py --dev      same, plus the Vite hot-reload dev server on :5173
    python start.py --reseed   wipe the database and re-load the demo dataset
    python start.py --rebuild  force a fresh frontend build

Services
    Backend  (FastAPI + SQLite)  http://127.0.0.1:8000   (Swagger docs at /docs)
    Gateway  (API gateway + web) http://127.0.0.1:8080   <- open this one
    Vite dev (only with --dev)   http://127.0.0.1:5173
Press Ctrl+C to stop everything.
"""
import hashlib
import os
import shutil
import signal
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND = ROOT / "backend"
GATEWAY = ROOT / "gateway"
VENV = ROOT / ".venv"
IS_WIN = os.name == "nt"
PY = VENV / ("Scripts/python.exe" if IS_WIN else "bin/python")
NPM = "npm.cmd" if IS_WIN else "npm"
args = set(sys.argv[1:])


def say(msg):
    print(f"\n\033[1;32m==>\033[0m {msg}" if not IS_WIN else f"\n==> {msg}", flush=True)


def run(cmd, cwd=ROOT, **kw):
    return subprocess.run([str(c) for c in cmd], cwd=cwd, check=True, **kw)


def fail(msg):
    print(f"\nERROR: {msg}", file=sys.stderr)
    sys.exit(1)


def ensure_python_env():
    if sys.version_info < (3, 9):
        fail("Python 3.9 or newer is required.")
    if not PY.exists():
        say("Creating Python virtual environment (.venv) ...")
        run([sys.executable, "-m", "venv", VENV])
    reqs = [BACKEND / "requirements.txt", GATEWAY / "requirements.txt"]
    stamp = VENV / ".reqs-hash"
    digest = hashlib.sha256(b"".join(p.read_bytes() for p in reqs)).hexdigest()
    if not stamp.exists() or stamp.read_text() != digest:
        say("Installing Python packages (first run takes a few minutes) ...")
        run([PY, "-m", "pip", "install", "--disable-pip-version-check", "-q", "--upgrade", "pip"])
        run([PY, "-m", "pip", "install", "--disable-pip-version-check", "-q"] + [x for p in reqs for x in ("-r", p)])
        stamp.write_text(digest)


def newest_mtime(path: Path):
    files = [p for p in path.rglob("*") if p.is_file()]
    return max((p.stat().st_mtime for p in files), default=0)


def ensure_frontend():
    if not shutil.which(NPM):
        print("\nNode.js / npm not found: skipping the web build (install Node 18+ from nodejs.org).")
        print("The API still starts; open http://127.0.0.1:8000/docs to try it.")
        return False
    if not (ROOT / "node_modules").exists():
        say("Installing frontend packages (npm install) ...")
        run([NPM, "install", "--no-audit", "--no-fund"])
    dist_index = ROOT / "dist" / "index.html"
    stale = (not dist_index.exists()) or newest_mtime(ROOT / "src") > dist_index.stat().st_mtime
    if "--rebuild" in args or stale:
        say("Building the web app ...")
        run([NPM, "run", "build"])
    return True


def seed():
    cmd = [PY, "-m", "app.seed_data"] + ([] if "--reseed" in args else ["--if-empty"])
    say("Preparing the database ...")
    run(cmd, cwd=BACKEND)


def wait_for(url, name, seconds=40):
    end = time.time() + seconds
    while time.time() < end:
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.5)
    print(f"WARNING: {name} did not answer at {url}")
    return False


def main():
    ensure_python_env()
    has_node = ensure_frontend()
    seed()

    procs = []
    kw = {"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP} if IS_WIN else {}
    env = dict(os.environ, PYTHONUNBUFFERED="1")
    try:
        say("Starting backend on :8000 ...")
        procs.append(subprocess.Popen([str(PY), "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"], cwd=BACKEND, env=env, **kw))
        wait_for("http://127.0.0.1:8000/health", "backend")
        say("Starting API gateway on :8080 ...")
        procs.append(subprocess.Popen([str(PY), "-m", "uvicorn", "gateway:app", "--host", "127.0.0.1", "--port", "8080", "--app-dir", str(GATEWAY)], cwd=ROOT, env=env, **kw))
        wait_for("http://127.0.0.1:8080/gateway/health", "gateway")
        if "--dev" in args and has_node:
            say("Starting Vite dev server on :5173 ...")
            procs.append(subprocess.Popen([NPM, "run", "dev", "--", "--host", "127.0.0.1"], cwd=ROOT, env=env, **kw))

        print("\n" + "=" * 62)
        print("  FoodWise is running")
        print("  Open the app ....... http://127.0.0.1:8080" + ("   (or :5173 with hot reload)" if "--dev" in args else ""))
        print("  API docs ........... http://127.0.0.1:8000/docs")
        print("  User login ......... demo@foodwise.pk  / password123")
        print("  Admin login ........ admin@foodwise.pk / admin12345")
        print("  Stop ............... press Ctrl+C")
        print("=" * 62 + "\n", flush=True)

        while all(p.poll() is None for p in procs):
            time.sleep(1)
        print("A service exited unexpectedly; shutting down.")
    except KeyboardInterrupt:
        print("\nStopping ...")
    finally:
        for p in procs:
            if p.poll() is None:
                (p.send_signal(signal.CTRL_BREAK_EVENT) if IS_WIN else p.terminate())
        for p in procs:
            try:
                p.wait(timeout=8)
            except subprocess.TimeoutExpired:
                p.kill()


if __name__ == "__main__":
    main()
