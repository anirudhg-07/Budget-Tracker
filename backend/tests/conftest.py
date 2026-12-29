"""Tests run on real MySQL, in a separate database that never holds student data."""
import os

import pytest
from dotenv import dotenv_values

from pathlib import Path

env = dotenv_values(Path(__file__).resolve().parents[2] / ".env")
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL") or env["DATABASE_URL"].replace("/student_budget?", "/student_budget_test?")

from fastapi.testclient import TestClient  # noqa: E402

from app.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402

assert engine.url.database == "student_budget_test"


@pytest.fixture(scope="session", autouse=True)
def tables():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)


@pytest.fixture(autouse=True)
def clean():
    yield
    with engine.begin() as db:
        db.exec_driver_sql("DELETE FROM login_attempts")
        db.exec_driver_sql("DELETE FROM users")  # everything else cascades


def signed_in(email: str) -> TestClient:
    client = TestClient(app)
    response = client.post("/api/auth/register", json={"name": "Asha Rao", "email": email, "password": "sunny-day-42"})
    assert response.status_code == 201, response.text
    return client


@pytest.fixture
def client():
    return signed_in("asha@example.com")


@pytest.fixture
def other():
    return signed_in("other@example.com")
