"""Learning progress and XP synchronization schemas."""

from pydantic import Field

from openml_schemas.base import OpenMLBaseModel, OpenMLRequestModel


class UserProgressResponse(OpenMLBaseModel):
    """Current authenticated learner's progress and gamification summary."""

    total_xp: int = Field(default=0, ge=0, description="Total accumulated XP.")
    current_level: int = Field(default=1, ge=1, description="Current learner level.")
    current_streak: int = Field(default=0, ge=0, description="Current daily streak.")
    longest_streak: int = Field(default=0, ge=0, description="Longest achieved daily streak.")
    completed_lessons: list[str] = Field(
        default_factory=list,
        description="Completed lesson keys formatted as '<course_slug>:<lesson_slug>'.",
    )


class CompleteLessonRequest(OpenMLRequestModel):
    """Payload for POST /progress/lessons/complete."""

    course_id: str = Field(..., min_length=1, description="Course ID or slug.")
    lesson_id: str = Field(..., min_length=1, description="Lesson ID or slug.")
    time_spent_seconds: int = Field(
        default=0, ge=0, description="Optional time spent on the lesson in seconds."
    )


class CompleteLessonResponse(OpenMLBaseModel):
    """Result of completing a lesson (idempotent XP award)."""

    already_completed: bool = Field(
        default=False, description="True if the lesson was already marked completed."
    )
    xp_awarded: int = Field(default=0, ge=0, description="XP awarded by this request.")
    progress: UserProgressResponse
