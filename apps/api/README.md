# Open ML API

FastAPI backend for authentication, user profiles, curriculum sync, and cloud compute coordination.
Uses `openml-schemas` (Pydantic v2) as the single source of truth for request and response schemas.

## Local Development

```bash
# 1. Start PostgreSQL
docker compose -f ../../infrastructure/docker/docker-compose.yml up -d postgres

# 2. Configure env
cp .env.example .env

# 3. Install dependencies & run migrations
uv sync
uv run alembic upgrade head

# 4. Run the API server
uv run api
```

## Checks

```bash
uv run pytest
uv run ruff check .
uv run ruff format --check .
```
