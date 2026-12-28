# Open ML

An open-source, interactive machine learning education and model training platform. Learn AI/ML concepts through gamified lessons, experiment with algorithms visually, and train real machine learning models using your own CPU, GPU, or remote cloud compute.

**License:** Apache License 2.0

## Repository Layout

- `apps/` — `web` (Next.js frontend), `api` (FastAPI backend), `desktop` (Tauri 2)
- `packages/` — Shared libraries (`ui`, `curriculum-engine`, `experiment-engine`, `visualization`, `gamification`, `local-storage`, `sync-engine`, `agent-client`, `shared-types`)
- `schemas/` — Python Pydantic schemas (single source of truth for all schemas)
- `agent/` — Python local agent (`openml_agent`)
- `runtimes/` — ML execution runtimes (`sklearn`, `pytorch`, `browser`)
- `curriculum/` — Community-driven YAML + MDX learning content
- `database/` — Migrations, seeds, and schemas
- `infrastructure/` — Docker and deployment configs
- `docs/` — Architecture, API, curriculum, and contributor guides

## Development

Requires Node.js >= 20 and pnpm >= 9 (and Python + `uv` for backend/agent packages).

```bash
pnpm install
pnpm dev
pnpm build
pnpm lint
pnpm typecheck
```
