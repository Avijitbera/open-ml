"""Unit tests for openml_schemas."""

from datetime import UTC, datetime
from pathlib import Path

import pytest
from pydantic import ValidationError

from openml_schemas import (
    Course,
    CourseSummary,
    CurriculumManifest,
    DifficultyLevel,
    Lesson,
    LessonSummary,
    LessonType,
    LoginRequest,
    Module,
    RegisterRequest,
    TokenResponse,
    User,
    UserRole,
)
from openml_schemas.export import EXPORTED_MODELS, export_schemas


def test_user_and_auth_schemas() -> None:
    req = RegisterRequest(name="Ada Lovelace", email="ada@example.com", password="strongpassword")
    assert req.email == "ada@example.com"

    login = LoginRequest(email="ada@example.com", password="strongpassword")
    assert login.password == "strongpassword"

    user = User(
        id="usr_1",
        name="Ada Lovelace",
        email="ada@example.com",
        created_at=datetime.now(UTC),
    )
    assert user.role == UserRole.LEARNER
    assert user.is_active is True

    tokens = TokenResponse(access_token="abc", expires_in=3600)
    assert tokens.token_type == "bearer"


def test_register_rejects_short_password_and_extra_fields() -> None:
    with pytest.raises(ValidationError):
        RegisterRequest(name="Ada", email="ada@example.com", password="short")

    with pytest.raises(ValidationError):
        RegisterRequest(
            name="Ada",
            email="ada@example.com",
            password="strongpassword",
            unexpected="nope",  # type: ignore[call-arg]
        )


def test_curriculum_schemas() -> None:
    lesson_summary = LessonSummary(
        id="intro-ml",
        title="What is Machine Learning?",
        type=LessonType.CONCEPT,
        order=0,
        estimated_minutes=10,
    )
    lesson = Lesson(
        **lesson_summary.model_dump(exclude={"content_path"}),
        course_id="ml-foundations",
        module_id="getting-started",
        content_path="curriculum/foundations/intro-ml.mdx",
    )
    assert lesson.xp_reward == 25

    module = Module(
        id="getting-started",
        title="Getting Started",
        order=0,
        lessons=[lesson_summary],
    )
    course_summary = CourseSummary(
        id="ml-foundations",
        slug="ml-foundations",
        title="ML Foundations",
        description="Start your machine learning journey.",
        difficulty=DifficultyLevel.BEGINNER,
        category="foundations",
        estimated_hours=4.0,
        module_count=1,
        lesson_count=1,
    )
    course = Course(**course_summary.model_dump(), modules=[module])
    manifest = CurriculumManifest(courses=[course_summary])

    assert course.schema_version == "1.0"
    assert len(manifest.courses) == 1


def test_export_schemas_writes_json_and_ts(tmp_path: Path) -> None:
    json_dir, ts_path = export_schemas(tmp_path)

    assert (json_dir / "bundle.json").is_file()
    for model_cls in EXPORTED_MODELS:
        assert (json_dir / f"{model_cls.__name__}.json").is_file()

    ts_content = ts_path.read_text(encoding="utf-8")
    assert "export type UserRole" in ts_content
    assert "export interface User" in ts_content
    assert "export interface Course" in ts_content
    assert "export interface Lesson" in ts_content
