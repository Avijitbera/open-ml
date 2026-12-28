"""Export Pydantic schemas to JSON Schema and TypeScript types."""

from __future__ import annotations

import json
from enum import StrEnum
from pathlib import Path
from typing import Any

from pydantic import BaseModel

from openml_schemas.auth import (
    AuthResponse,
    LoginRequest,
    RefreshTokenRequest,
    RegisterRequest,
    TokenResponse,
    User,
    UserRole,
)
from openml_schemas.curriculum import (
    Course,
    CourseSummary,
    CurriculumManifest,
    DifficultyLevel,
    Lesson,
    LessonSummary,
    LessonType,
    Module,
)
from openml_schemas.progress import (
    CompleteLessonRequest,
    CompleteLessonResponse,
    UserProgressResponse,
)

EXPORTED_MODELS: list[type[BaseModel]] = [
    User,
    RegisterRequest,
    LoginRequest,
    RefreshTokenRequest,
    TokenResponse,
    AuthResponse,
    LessonSummary,
    Lesson,
    Module,
    CourseSummary,
    Course,
    CurriculumManifest,
    UserProgressResponse,
    CompleteLessonRequest,
    CompleteLessonResponse,
]

EXPORTED_ENUMS: list[type[StrEnum]] = [
    UserRole,
    DifficultyLevel,
    LessonType,
]


def _default_output_dir() -> Path:
    # schemas/src/openml_schemas/export.py -> repo root -> packages/shared-types
    return Path(__file__).resolve().parents[3] / "packages" / "shared-types"


def _json_schema_type_to_ts(schema: dict[str, Any], defs: dict[str, Any]) -> str:
    if "$ref" in schema:
        ref_name = schema["$ref"].split("/")[-1]
        return ref_name

    if "anyOf" in schema:
        parts = [_json_schema_type_to_ts(option, defs) for option in schema["anyOf"]]
        deduped = list(dict.fromkeys(parts))
        return " | ".join(deduped)

    if "oneOf" in schema:
        parts = [_json_schema_type_to_ts(option, defs) for option in schema["oneOf"]]
        deduped = list(dict.fromkeys(parts))
        return " | ".join(deduped)

    if "enum" in schema:
        return " | ".join(json.dumps(val) for val in schema["enum"])

    if "const" in schema:
        return json.dumps(schema["const"])

    schema_type = schema.get("type")
    if schema_type == "string":
        return "string"
    if schema_type in ("integer", "number"):
        return "number"
    if schema_type == "boolean":
        return "boolean"
    if schema_type == "null":
        return "null"
    if schema_type == "array":
        items = schema.get("items")
        if isinstance(items, dict):
            item_type = _json_schema_type_to_ts(items, defs)
            return f"({item_type})[]" if " | " in item_type else f"{item_type}[]"
        return "unknown[]"
    if schema_type == "object":
        additional = schema.get("additionalProperties")
        if isinstance(additional, dict):
            return f"Record<string, {_json_schema_type_to_ts(additional, defs)}>"
        return "Record<string, unknown>"

    return "unknown"


def _render_enum_ts(enum_cls: type[StrEnum]) -> str:
    values = " | ".join(json.dumps(member.value) for member in enum_cls)
    doc = (enum_cls.__doc__ or "").strip()
    header = f"/** {doc} */\n" if doc else ""
    return f"{header}export type {enum_cls.__name__} = {values};"


def _render_interface_ts(model_cls: type[BaseModel], schema: dict[str, Any]) -> str:
    defs = schema.get("$defs", {})
    properties = schema.get("properties", {})
    required = set(schema.get("required", []))
    lines: list[str] = []

    doc = (model_cls.__doc__ or schema.get("description") or "").strip()
    if doc:
        lines.append(f"/** {doc} */")

    lines.append(f"export interface {model_cls.__name__} {{")
    for prop_name, prop_schema in properties.items():
        prop_doc = prop_schema.get("description")
        if prop_doc:
            lines.append(f"  /** {prop_doc} */")
        optional = "?" if prop_name not in required else ""
        ts_type = _json_schema_type_to_ts(prop_schema, defs)
        lines.append(f"  {prop_name}{optional}: {ts_type};")
    lines.append("}")
    return "\n".join(lines)


def export_schemas(output_dir: Path | None = None) -> tuple[Path, Path]:
    """Write JSON Schema files and generated TypeScript types to output_dir."""
    target = output_dir or _default_output_dir()
    json_dir = target / "json-schema"
    src_dir = target / "src"
    json_dir.mkdir(parents=True, exist_ok=True)
    src_dir.mkdir(parents=True, exist_ok=True)

    bundle: dict[str, Any] = {}
    ts_blocks: list[str] = [
        "/*",
        " * AUTO-GENERATED FILE — DO NOT EDIT MANUALLY.",
        " * Source of truth: schemas/src/openml_schemas/ (Python Pydantic).",
        " * Regenerate with: cd schemas && uv run openml-export-schemas",
        " */",
        "",
    ]

    for enum_cls in EXPORTED_ENUMS:
        ts_blocks.append(_render_enum_ts(enum_cls))
        ts_blocks.append("")

    for model_cls in EXPORTED_MODELS:
        schema = model_cls.model_json_schema()
        bundle[model_cls.__name__] = schema
        model_path = json_dir / f"{model_cls.__name__}.json"
        model_path.write_text(json.dumps(schema, indent=2) + "\n", encoding="utf-8")
        ts_blocks.append(_render_interface_ts(model_cls, schema))
        ts_blocks.append("")

    bundle_path = json_dir / "bundle.json"
    bundle_path.write_text(json.dumps(bundle, indent=2) + "\n", encoding="utf-8")

    ts_path = src_dir / "generated.ts"
    ts_path.write_text("\n".join(ts_blocks).rstrip() + "\n", encoding="utf-8")
    return json_dir, ts_path


def main() -> None:
    json_dir, ts_path = export_schemas()
    print(f"Exported {len(EXPORTED_MODELS)} JSON Schemas to {json_dir}")
    print(f"Generated TypeScript types at {ts_path}")


if __name__ == "__main__":
    main()
