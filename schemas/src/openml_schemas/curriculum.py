"""Curriculum, course, module, and lesson schemas for Open ML."""

from enum import StrEnum

from pydantic import Field

from openml_schemas.base import SCHEMA_VERSION, OpenMLBaseModel


class DifficultyLevel(StrEnum):
    """Difficulty rating for courses and lessons."""

    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"


class LessonType(StrEnum):
    """Kind of learning unit inside a module."""

    CONCEPT = "concept"
    EXPERIMENT = "experiment"
    QUIZ = "quiz"
    CHALLENGE = "challenge"


class LessonSummary(OpenMLBaseModel):
    """Lightweight lesson metadata used in navigation and manifests."""

    id: str = Field(..., min_length=1, description="Unique lesson slug/ID.")
    title: str = Field(..., min_length=1, max_length=200)
    type: LessonType = Field(default=LessonType.CONCEPT)
    order: int = Field(..., ge=0, description="Display order within the module.")
    estimated_minutes: int = Field(..., gt=0, description="Estimated reading/activity time.")
    xp_reward: int = Field(default=25, ge=0, description="XP earned on completion.")
    content_path: str | None = Field(
        default=None,
        description="Optional path relative to curriculum/ pointing to the MDX lesson file.",
    )


class Lesson(LessonSummary):
    """Full lesson record including MDX content location and prerequisites."""

    course_id: str = Field(..., min_length=1)
    module_id: str = Field(..., min_length=1)
    summary: str = Field(default="", max_length=500)
    content_path: str = Field(..., min_length=1, description="Relative path to the MDX file.")  # type: ignore[assignment]
    prerequisites: list[str] = Field(default_factory=list, description="Required lesson IDs.")
    tags: list[str] = Field(default_factory=list)


class Module(OpenMLBaseModel):
    """A grouped set of lessons within a course."""

    id: str = Field(..., min_length=1, description="Unique module slug/ID.")
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(default="", max_length=500)
    order: int = Field(..., ge=0, description="Display order within the course.")
    lessons: list[LessonSummary] = Field(default_factory=list)


class CourseSummary(OpenMLBaseModel):
    """Course card metadata used in the course catalog."""

    id: str = Field(..., min_length=1, description="Unique course slug/ID.")
    slug: str = Field(..., min_length=1, description="URL-friendly course slug.")
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(..., min_length=1, max_length=1000)
    difficulty: DifficultyLevel = Field(default=DifficultyLevel.BEGINNER)
    category: str = Field(..., min_length=1, description="Top-level curriculum category.")
    estimated_hours: float = Field(..., gt=0, description="Estimated completion time in hours.")
    module_count: int = Field(default=0, ge=0)
    lesson_count: int = Field(default=0, ge=0)
    tags: list[str] = Field(default_factory=list)


class Course(CourseSummary):
    """Full course definition including ordered modules."""

    schema_version: str = Field(default=SCHEMA_VERSION)
    prerequisites: list[str] = Field(default_factory=list, description="Required course IDs.")
    modules: list[Module] = Field(default_factory=list)


class CurriculumManifest(OpenMLBaseModel):
    """Top-level manifest describing available Open ML courses."""

    schema_version: str = Field(default=SCHEMA_VERSION)
    courses: list[CourseSummary] = Field(default_factory=list)
