"""Integration tests for M3 gamification summary and achievement unlocking."""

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
    db_file = tmp_path / "test_gamification.db"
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


def test_gamification_unlocks_achievements_idempotently(client: TestClient) -> None:
    assert client.get("/gamification/summary").status_code == 401

    reg = client.post(
        "/auth/register",
        json={
            "name": "Alan Turing",
            "email": "alan@example.com",
            "password": "strongpassword",
        },
    )
    headers = {"Authorization": f"Bearer {reg.json()['tokens']['access_token']}"}

    # Initial summary seeds 5 locked achievements
    initial = client.get("/gamification/summary", headers=headers)
    assert initial.status_code == 200
    body = initial.json()
    assert len(body["achievements"]) == 5
    assert all(not a["unlocked"] for a in body["achievements"])

    # Complete 1 lesson -> triggers first-lesson (+20) and streak-starter (+15)
    client.post(
        "/progress/lessons/complete",
        headers=headers,
        json={"course_id": "ml-foundations", "lesson_id": "what-is-ml"},
    )

    after_one = client.get("/gamification/summary", headers=headers).json()
    unlocked_slugs = {a["slug"] for a in after_one["achievements"] if a["unlocked"]}
    assert "first-lesson" in unlocked_slugs
    assert "streak-starter" in unlocked_slugs
    xp_after_first = after_one["total_xp"]
    assert xp_after_first >= 25 + 20 + 15

    # Repeating summary call must NOT re-award achievement XP
    repeat = client.get("/gamification/summary", headers=headers).json()
    assert repeat["total_xp"] == xp_after_first
