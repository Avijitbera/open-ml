"""Integration tests for health and authentication endpoints."""

from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from api.db import Base, get_db
from api.main import create_app


@pytest.fixture()
def client(tmp_path: Path) -> Generator[TestClient, None, None]:
    db_file = tmp_path / "test_openml.db"
    test_engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(
        bind=test_engine, autoflush=False, autocommit=False, expire_on_commit=False
    )
    Base.metadata.create_all(bind=test_engine)

    def override_get_db() -> Generator[Session, None, None]:
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app = create_app()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client

    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


def test_health_endpoint(client: TestClient) -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "service": "openml-api"}


def test_register_login_me_refresh_logout_flow(client: TestClient) -> None:
    register_res = client.post(
        "/auth/register",
        json={
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "password": "strongpassword",
        },
    )
    assert register_res.status_code == 201
    reg_body = register_res.json()
    assert reg_body["user"]["email"] == "ada@example.com"
    assert reg_body["user"]["role"] == "learner"
    assert reg_body["tokens"]["access_token"]
    assert reg_body["tokens"]["refresh_token"]

    # Duplicate email returns 409
    dup_res = client.post(
        "/auth/register",
        json={
            "name": "Ada Again",
            "email": "ada@example.com",
            "password": "strongpassword",
        },
    )
    assert dup_res.status_code == 409

    # Wrong password returns 401
    bad_login = client.post(
        "/auth/login",
        json={"email": "ada@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # Valid login
    login_res = client.post(
        "/auth/login",
        json={"email": "ADA@example.com", "password": "strongpassword"},
    )
    assert login_res.status_code == 200
    access_token = login_res.json()["tokens"]["access_token"]
    refresh_token = login_res.json()["tokens"]["refresh_token"]

    # Unauthorized /auth/me
    assert client.get("/auth/me").status_code == 401

    # Authorized /auth/me
    me_res = client.get("/auth/me", headers={"Authorization": f"Bearer {access_token}"})
    assert me_res.status_code == 200
    assert me_res.json()["name"] == "Ada Lovelace"

    # Refresh token issues new pair
    refresh_res = client.post("/auth/refresh", json={"refresh_token": refresh_token})
    assert refresh_res.status_code == 200
    assert refresh_res.json()["access_token"]

    # Logout acknowledges 204
    logout_res = client.post("/auth/logout")
    assert logout_res.status_code == 204
