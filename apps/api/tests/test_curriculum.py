"""Tests for curriculum manifest, course, and lesson endpoints."""

from fastapi.testclient import TestClient

from api.main import create_app


def test_curriculum_endpoints() -> None:
    client = TestClient(create_app())

    manifest_res = client.get("/curriculum/manifest")
    assert manifest_res.status_code == 200
    manifest = manifest_res.json()
    assert manifest["schema_version"] == "1.0"
    assert len(manifest["courses"]) == 7

    # Every course and lesson listed in the manifest must validate and load cleanly
    total_lessons = 0
    for summary in manifest["courses"]:
        course_res = client.get(f"/curriculum/courses/{summary['id']}")
        assert course_res.status_code == 200
        course = course_res.json()
        for mod in course["modules"]:
            for lesson in mod["lessons"]:
                total_lessons += 1
                lesson_res = client.get(
                    f"/curriculum/courses/{course['id']}/lessons/{lesson['id']}"
                )
                assert lesson_res.status_code == 200
                assert len(lesson_res.json()["content"].strip()) > 0

    assert total_lessons == 21
    assert client.get("/curriculum/courses/nonexistent").status_code == 404
    assert client.get("/curriculum/courses/ml-foundations/lessons/missing").status_code == 404
