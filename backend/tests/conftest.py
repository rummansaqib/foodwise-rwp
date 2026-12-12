import os
import sys
import tempfile
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
_db = Path(tempfile.mkdtemp()) / "test.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_db}"

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402
from app import seed_data  # noqa: E402


@pytest.fixture(scope="session")
def client():
    seed_data.seed()
    return TestClient(app)


def _login(client, email, password):
    r = client.post("/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="session")
def user_h(client):
    return _login(client, "demo@foodwise.pk", "password123")


@pytest.fixture(scope="session")
def admin_h(client):
    return _login(client, "admin@foodwise.pk", "admin12345")
