"""Learning progress and idempotent XP endpoints backed by PostgreSQL."""

from datetime import UTC, date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from openml_schemas import (
    CompleteLessonRequest,
    CompleteLessonResponse,
    UserProgressResponse,
)
from sqlalchemy import select
from sqlalchemy.orm import Session

from api.db import get_db
from api.models import (
    CourseModel,
    LessonModel,
    LessonProgressModel,
    ModuleModel,
    UserCourseProgressModel,
    UserModel,
    UserProfileModel,
    XPEventModel,
)
from api.routes.auth import get_current_user
from api.routes.curriculum import get_course

router = APIRouter(prefix="/progress", tags=["progress"])


def _utcnow() -> datetime:
    return datetime.now(UTC)


def _compute_level(total_xp: int) -> int:
    return (total_xp // 100) + 1


def _get_or_create_profile(db: Session, user_id: str) -> UserProfileModel:
    profile = db.scalar(select(UserProfileModel).where(UserProfileModel.user_id == user_id))
    if profile is None:
        profile = UserProfileModel(user_id=user_id)
        db.add(profile)
        db.flush()
    return profile


def _update_streak(profile: UserProfileModel, today: date) -> None:
    if profile.last_activity_date == today:
        return
    if profile.last_activity_date == today - timedelta(days=1):
        profile.current_streak += 1
    else:
        profile.current_streak = 1
    if profile.current_streak > profile.longest_streak:
        profile.longest_streak = profile.current_streak
    profile.last_activity_date = today


def _ensure_curriculum_rows(
    db: Session, course_id_or_slug: str, lesson_id_or_slug: str
) -> tuple[CourseModel, LessonModel, int]:
    """Ensure course/module/lesson rows exist in DB matching the validated YAML curriculum."""
    course_schema = get_course(course_id_or_slug)

    course_row = db.scalar(select(CourseModel).where(CourseModel.slug == course_schema.slug))
    if course_row is None:
        course_row = CourseModel(
            slug=course_schema.slug,
            title=course_schema.title,
            description=course_schema.description,
            difficulty=course_schema.difficulty.value,
            version=course_schema.schema_version,
            published=True,
        )
        db.add(course_row)
        db.flush()

    target_lesson: LessonModel | None = None
    total_lessons = 0

    for mod_schema in course_schema.modules:
        mod_row = db.scalar(
            select(ModuleModel).where(
                ModuleModel.course_id == course_row.id,
                ModuleModel.slug == mod_schema.id,
            )
        )
        if mod_row is None:
            mod_row = ModuleModel(
                course_id=course_row.id,
                slug=mod_schema.id,
                title=mod_schema.title,
                position=mod_schema.order,
            )
            db.add(mod_row)
            db.flush()

        for lesson_schema in mod_schema.lessons:
            total_lessons += 1
            lesson_row = db.scalar(
                select(LessonModel).where(
                    LessonModel.module_id == mod_row.id,
                    LessonModel.slug == lesson_schema.id,
                )
            )
            if lesson_row is None:
                rel_path = (
                    lesson_schema.content_path
                    or f"{course_schema.category}/lessons/{lesson_schema.id}.mdx"
                )
                lesson_row = LessonModel(
                    module_id=mod_row.id,
                    slug=lesson_schema.id,
                    title=lesson_schema.title,
                    content_path=f"curriculum/{rel_path}",
                    difficulty=course_schema.difficulty.value,
                    xp_reward=lesson_schema.xp_reward,
                    estimated_minutes=lesson_schema.estimated_minutes,
                    position=lesson_schema.order,
                )
                db.add(lesson_row)
                db.flush()

            if lesson_schema.id == lesson_id_or_slug:
                target_lesson = lesson_row

    if target_lesson is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lesson '{lesson_id_or_slug}' not found in course '{course_id_or_slug}'.",
        )

    return course_row, target_lesson, total_lessons


def _build_progress_response(db: Session, user_id: str) -> UserProgressResponse:
    profile = _get_or_create_profile(db, user_id)
    rows = db.execute(
        select(CourseModel.slug, LessonModel.slug)
        .join(ModuleModel, ModuleModel.course_id == CourseModel.id)
        .join(LessonModel, LessonModel.module_id == ModuleModel.id)
        .join(LessonProgressModel, LessonProgressModel.lesson_id == LessonModel.id)
        .where(
            LessonProgressModel.user_id == user_id,
            LessonProgressModel.status == "completed",
        )
    ).all()
    completed_keys = sorted(f"{course_slug}:{lesson_slug}" for course_slug, lesson_slug in rows)
    return UserProgressResponse(
        total_xp=profile.total_xp,
        current_level=profile.current_level,
        current_streak=profile.current_streak,
        longest_streak=profile.longest_streak,
        completed_lessons=completed_keys,
    )


@router.get("", response_model=UserProgressResponse)
def get_progress(
    current_user: Annotated[UserModel, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> UserProgressResponse:
    """Return the authenticated learner's XP, level, streaks, and completed lessons."""
    response = _build_progress_response(db, current_user.id)
    db.commit()
    return response


@router.post("/lessons/complete", response_model=CompleteLessonResponse)
def complete_lesson(
    payload: CompleteLessonRequest,
    current_user: Annotated[UserModel, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> CompleteLessonResponse:
    """Mark a lesson complete and award XP idempotently inside a transaction."""
    course_row, lesson_row, total_lessons = _ensure_curriculum_rows(
        db, payload.course_id, payload.lesson_id
    )

    progress_row = db.get(LessonProgressModel, (current_user.id, lesson_row.id))
    now = _utcnow()

    if progress_row is not None and progress_row.status == "completed":
        if payload.time_spent_seconds > 0:
            progress_row.time_spent_seconds += payload.time_spent_seconds
        response_progress = _build_progress_response(db, current_user.id)
        db.commit()
        return CompleteLessonResponse(
            already_completed=True,
            xp_awarded=0,
            progress=response_progress,
        )

    if progress_row is None:
        progress_row = LessonProgressModel(
            user_id=current_user.id,
            lesson_id=lesson_row.id,
            status="completed",
            time_spent_seconds=payload.time_spent_seconds,
            completed_at=now,
        )
        db.add(progress_row)
    else:
        progress_row.status = "completed"
        progress_row.time_spent_seconds += payload.time_spent_seconds
        progress_row.completed_at = now
    db.flush()

    # Append-only XP event ledger
    xp_awarded = lesson_row.xp_reward
    db.add(
        XPEventModel(
            user_id=current_user.id,
            event_type="lesson_completed",
            reference_id=f"{course_row.slug}:{lesson_row.slug}",
            xp_amount=xp_awarded,
        )
    )

    # Update profile totals and daily streak
    profile = _get_or_create_profile(db, current_user.id)
    profile.total_xp += xp_awarded
    profile.current_level = _compute_level(profile.total_xp)
    _update_streak(profile, now.date())

    # Update aggregate course progress
    completed_in_course = (
        db.query(LessonProgressModel)
        .join(LessonModel, LessonModel.id == LessonProgressModel.lesson_id)
        .join(ModuleModel, ModuleModel.id == LessonModel.module_id)
        .filter(
            LessonProgressModel.user_id == current_user.id,
            LessonProgressModel.status == "completed",
            ModuleModel.course_id == course_row.id,
        )
        .count()
    )
    pct = (completed_in_course / total_lessons * 100.0) if total_lessons > 0 else 0.0
    course_progress = db.get(UserCourseProgressModel, (current_user.id, course_row.id))
    course_done = completed_in_course >= total_lessons and total_lessons > 0
    if course_progress is None:
        course_progress = UserCourseProgressModel(
            user_id=current_user.id,
            course_id=course_row.id,
            completed_lessons=completed_in_course,
            progress_percentage=pct,
            completed_at=now if course_done else None,
        )
        db.add(course_progress)
    else:
        course_progress.completed_lessons = completed_in_course
        course_progress.progress_percentage = pct
        if course_done:
            course_progress.completed_at = course_progress.completed_at or now

    db.flush()
    response_progress = _build_progress_response(db, current_user.id)
    db.commit()

    return CompleteLessonResponse(
        already_completed=False,
        xp_awarded=xp_awarded,
        progress=response_progress,
    )
