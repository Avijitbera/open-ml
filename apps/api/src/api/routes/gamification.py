"""Gamification endpoints: achievements, streaks, daily challenge, and XP history."""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from openml_schemas import OpenMLBaseModel
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from api.db import get_db
from api.models import (
    AchievementModel,
    LessonProgressModel,
    UserAchievementModel,
    UserModel,
    UserProfileModel,
    XPEventModel,
)
from api.routes.auth import get_current_user

router = APIRouter(prefix="/gamification", tags=["gamification"])

STARTER_ACHIEVEMENTS = [
    {
        "slug": "first-lesson",
        "title": "First Steps",
        "description": "Complete your very first Open ML lesson.",
        "icon": "sparkles",
        "xp_reward": 20,
        "criteria": {"type": "lessons_completed", "target": 1},
    },
    {
        "slug": "ml-explorer",
        "title": "ML Explorer",
        "description": "Complete 2 lessons in Learner Mode.",
        "icon": "compass",
        "xp_reward": 35,
        "criteria": {"type": "lessons_completed", "target": 2},
    },
    {
        "slug": "foundation-finisher",
        "title": "Foundation Builder",
        "description": "Complete all 3 starter lessons in ML Foundations.",
        "icon": "award",
        "xp_reward": 60,
        "criteria": {"type": "lessons_completed", "target": 3},
    },
    {
        "slug": "streak-starter",
        "title": "On a Roll",
        "description": "Reach a 1-day learning streak.",
        "icon": "flame",
        "xp_reward": 15,
        "criteria": {"type": "streak_days", "target": 1},
    },
    {
        "slug": "xp-century",
        "title": "Century Club",
        "description": "Earn at least 100 total XP.",
        "icon": "trophy",
        "xp_reward": 50,
        "criteria": {"type": "total_xp", "target": 100},
    },
]


class AchievementItem(OpenMLBaseModel):
    slug: str
    title: str
    description: str
    icon: str
    xp_reward: int
    unlocked: bool
    unlocked_at: datetime | None = None


class XPEventItem(OpenMLBaseModel):
    id: str
    event_type: str
    reference_id: str
    xp_amount: int
    created_at: datetime


class DailyChallengeItem(OpenMLBaseModel):
    title: str
    description: str
    href: str
    xp_reward: int


class GamificationSummaryResponse(OpenMLBaseModel):
    total_xp: int
    current_level: int
    xp_into_level: int
    xp_for_next_level: int
    current_streak: int
    longest_streak: int
    completed_lessons_count: int
    achievements: list[AchievementItem]
    recent_xp_events: list[XPEventItem]
    daily_challenge: DailyChallengeItem


def _ensure_achievements(db: Session) -> list[AchievementModel]:
    existing_by_slug = {row.slug: row for row in db.scalars(select(AchievementModel)).all()}
    created = False
    for spec in STARTER_ACHIEVEMENTS:
        if spec["slug"] not in existing_by_slug:
            row = AchievementModel(
                slug=spec["slug"],
                title=spec["title"],
                description=spec["description"],
                icon=spec["icon"],
                xp_reward=spec["xp_reward"],
                criteria=spec["criteria"],
            )
            db.add(row)
            existing_by_slug[spec["slug"]] = row
            created = True
    if created:
        db.flush()
    return [existing_by_slug[spec["slug"]] for spec in STARTER_ACHIEVEMENTS]


def _get_or_create_profile(db: Session, user_id: str) -> UserProfileModel:
    profile = db.scalar(select(UserProfileModel).where(UserProfileModel.user_id == user_id))
    if profile is None:
        profile = UserProfileModel(user_id=user_id)
        db.add(profile)
        db.flush()
    return profile


def _evaluate_achievements(
    db: Session,
    user_id: str,
    profile: UserProfileModel,
    achievements: list[AchievementModel],
    completed_count: int,
) -> dict[str, UserAchievementModel]:
    unlocked_rows = {
        row.achievement_id: row
        for row in db.scalars(
            select(UserAchievementModel).where(UserAchievementModel.user_id == user_id)
        ).all()
    }

    now = datetime.now(UTC)
    for ach in achievements:
        if ach.id in unlocked_rows:
            continue
        criteria = ach.criteria or {}
        ctype = criteria.get("type")
        target = int(criteria.get("target", 0))
        earned = (
            (ctype == "lessons_completed" and completed_count >= target)
            or (ctype == "streak_days" and profile.longest_streak >= target)
            or (ctype == "total_xp" and profile.total_xp >= target)
        )
        if not earned:
            continue

        link = UserAchievementModel(user_id=user_id, achievement_id=ach.id, unlocked_at=now)
        db.add(link)
        unlocked_rows[ach.id] = link
        profile.total_xp += ach.xp_reward
        profile.current_level = (profile.total_xp // 100) + 1
        db.add(
            XPEventModel(
                user_id=user_id,
                event_type="achievement_unlocked",
                reference_id=ach.slug,
                xp_amount=ach.xp_reward,
            )
        )

    db.flush()
    return unlocked_rows


@router.get("/summary", response_model=GamificationSummaryResponse)
def get_gamification_summary(
    current_user: Annotated[UserModel, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> GamificationSummaryResponse:
    """Evaluate achievements and return the full gamification dashboard payload."""
    profile = _get_or_create_profile(db, current_user.id)
    achievements = _ensure_achievements(db)
    completed_count = (
        db.query(LessonProgressModel)
        .filter(
            LessonProgressModel.user_id == current_user.id,
            LessonProgressModel.status == "completed",
        )
        .count()
    )

    unlocked_map = _evaluate_achievements(
        db, current_user.id, profile, achievements, completed_count
    )

    events = db.scalars(
        select(XPEventModel)
        .where(XPEventModel.user_id == current_user.id)
        .order_by(desc(XPEventModel.created_at))
        .limit(8)
    ).all()

    db.commit()

    ach_items = [
        AchievementItem(
            slug=ach.slug,
            title=ach.title,
            description=ach.description,
            icon=ach.icon,
            xp_reward=ach.xp_reward,
            unlocked=ach.id in unlocked_map,
            unlocked_at=unlocked_map[ach.id].unlocked_at if ach.id in unlocked_map else None,
        )
        for ach in achievements
    ]

    event_items = [
        XPEventItem(
            id=ev.id,
            event_type=ev.event_type,
            reference_id=ev.reference_id,
            xp_amount=ev.xp_amount,
            created_at=ev.created_at,
        )
        for ev in events
    ]

    xp_into_level = profile.total_xp % 100
    daily_challenge = DailyChallengeItem(
        title="Fit a line under 0.50 MSE",
        description=(
            "Open the Linear Regression playground and tune slope w & bias b with Gradient Descent."
        ),
        href="/experiments",
        xp_reward=30,
    )

    return GamificationSummaryResponse(
        total_xp=profile.total_xp,
        current_level=profile.current_level,
        xp_into_level=xp_into_level,
        xp_for_next_level=100,
        current_streak=profile.current_streak,
        longest_streak=profile.longest_streak,
        completed_lessons_count=completed_count,
        achievements=ach_items,
        recent_xp_events=event_items,
        daily_challenge=daily_challenge,
    )
