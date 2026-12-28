"""Curriculum loader and read endpoints validated with openml_schemas."""

from pathlib import Path

import yaml
from fastapi import APIRouter, HTTPException, status
from openml_schemas import Course, CurriculumManifest, Lesson, OpenMLBaseModel

router = APIRouter(prefix="/curriculum", tags=["curriculum"])

# apps/api/src/api/routes/curriculum.py -> repo root -> curriculum/
CURRICULUM_ROOT = Path(__file__).resolve().parents[5] / "curriculum"


class LessonDetailResponse(OpenMLBaseModel):
    """Lesson metadata paired with its raw MDX content."""

    lesson: Lesson
    content: str


def _load_yaml(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as handle:
        data = yaml.safe_load(handle)
    if not isinstance(data, dict):
        raise ValueError(f"Expected YAML mapping in {path}")
    return data


def _find_course_file(course_id: str) -> Path | None:
    for course_yaml in CURRICULUM_ROOT.glob("*/course.yaml"):
        data = _load_yaml(course_yaml)
        if data.get("id") == course_id or data.get("slug") == course_id:
            return course_yaml
    return None


@router.get("/manifest", response_model=CurriculumManifest)
def get_manifest() -> CurriculumManifest:
    """Return the validated top-level curriculum manifest."""
    manifest_path = CURRICULUM_ROOT / "manifest.yaml"
    if not manifest_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Curriculum manifest not found.",
        )
    return CurriculumManifest.model_validate(_load_yaml(manifest_path))


@router.get("/courses/{course_id}", response_model=Course)
def get_course(course_id: str) -> Course:
    """Return a single validated course with ordered modules and lessons."""
    course_file = _find_course_file(course_id)
    if course_file is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Course '{course_id}' not found.",
        )
    return Course.model_validate(_load_yaml(course_file))


@router.get("/courses/{course_id}/lessons/{lesson_id}", response_model=LessonDetailResponse)
def get_lesson(course_id: str, lesson_id: str) -> LessonDetailResponse:
    """Return a lesson's metadata and MDX content using its YAML content_path."""
    course = get_course(course_id)

    for module in course.modules:
        for summary in module.lessons:
            if summary.id == lesson_id:
                rel_path = summary.content_path
                if not rel_path:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail=f"Content path for lesson '{lesson_id}' is not configured.",
                    )
                content_file = (CURRICULUM_ROOT / rel_path).resolve()
                if not content_file.is_relative_to(CURRICULUM_ROOT.resolve()):
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Invalid lesson content path.",
                    )
                if not content_file.is_file():
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail=f"Lesson file '{rel_path}' missing.",
                    )
                lesson_data = summary.model_dump(exclude={"content_path"})
                lesson = Lesson(
                    **lesson_data,
                    course_id=course.id,
                    module_id=module.id,
                    summary=module.description,
                    content_path=f"curriculum/{rel_path}",
                )
                return LessonDetailResponse(
                    lesson=lesson,
                    content=content_file.read_text(encoding="utf-8"),
                )

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Lesson '{lesson_id}' not found in course '{course_id}'.",
    )
