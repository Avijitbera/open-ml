"""Integration tests for progress and idempotent XP endpoints."""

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
    db_file = tmp_path / "test_progress.db"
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


def _register_and_headers(client: TestClient) -> dict[str, str]:
    res = client.post(
        "/auth/register",
        json={
            "name": "Grace Hopper",
            "email": "grace@example.com",
            "password": "strongpassword",
        },
    )
    assert res.status_code == 201
    token = res.json()["tokens"]["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_progress_requires_auth(client: TestClient) -> None:
    assert client.get("/progress").status_code == 401
    assert (
        client.post(
            "/progress/lessons/complete",
            json={"course_id": "ml-foundations", "lesson_id": "what-is-ml"},
        ).status_code
        == 401
    )


def test_complete_lesson_awards_xp_idempotently(client: TestClient) -> None:
    headers = _register_and_headers(client)

    initial = client.get("/progress", headers=headers)
    assert initial.status_code == 200
    assert initial.json()["total_xp"] == 0
    assert initial.json()["current_level"] == 1
    assert initial.json()["completed_lessons"] == []

    first = client.post(
        "/progress/lessons/complete",
        headers=headers,
        json={"course_id": "ml-foundations", "lesson_id": "what-is-ml"},
    )
    assert first.status_code == 200
    first_body = first.json()
    assert first_body["already_completed"] is False
    assert first_body["xp_awarded"] == 25
    assert first_body["progress"]["total_xp"] == 25
    assert first_body["progress"]["current_streak"] == 1
    assert first_body["progress"]["completed_lessons"] == ["ml-foundations:what-is-ml"]

    # Completing the same lesson again must NOT award duplicate XP
    repeat = client.post(
        "/progress/lessons/complete",
        headers=headers,
        json={"course_id": "ml-foundations", "lesson_id": "what-is-ml"},
    )
    assert repeat.status_code == 200
    repeat_body = repeat.json()
    assert repeat_body["already_completed"] is True
    assert repeat_body["xp_awarded"] == 0
    assert repeat_body["progress"]["total_xp"] == 25

    # Completing a second lesson accumulates XP
    second = client.post(
        "/progress/lessons/complete",
        headers=headers,
        json={"course_id": "ml-foundations", "lesson_id": "supervised-vs-unsupervised"},
    )
    assert second.status_code == 200
    second_body = second.json()
    assert second_body["xp_awarded"] == 30
    assert second_body["progress"]["total_xp"] == 55
    assert len(second_body["progress"]["completed_lessons"]) == 2
