# openml-schemas

Single source of truth for all Open ML data schemas, written in Python with **Pydantic v2**.

TypeScript types and JSON Schemas in `packages/shared-types/` are generated from this package — do not edit generated files manually.

## Usage

```bash
cd schemas
uv sync
uv run openml-export-schemas
uv run pytest
uv run ruff check .
```
