# Contributing to Open ML

Thank you for your interest in contributing to **Open ML**! We welcome contributions of all kinds from the community.

## Ways to Contribute

- Educational content (courses, modules, lessons under `curriculum/`)
- Interactive experiments and visualizations
- ML algorithms and execution runtimes
- Hardware detection and GPU backend support
- Frontend (`apps/web`, `packages/`) and backend (`apps/api`, `schemas/`, `agent/`) features
- Documentation, translations, testing, and accessibility

## Development Setup

### Prerequisites

- Node.js >= 20
- pnpm >= 9 (this repo pins `pnpm@10.33.0`)
- Python >= 3.12 and `uv` (for `apps/api`, `schemas/`, and `agent/`)

### Getting Started

```bash
pnpm install
pnpm dev
```

Before opening a pull request, run the checks that apply to your changes:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

For Python packages (once scaffolded):

```bash
uv run ruff check .
uv run ruff format --check .
uv run pytest
```

## Schema Convention

All shared data schemas are defined in Python using **Pydantic** inside `schemas/src/openml_schemas/` as the single source of truth. TypeScript types under `packages/shared-types/` are derived from those Python schemas — do not duplicate schema definitions manually.

## Pull Request Workflow

1. Fork the repository and create a feature branch from `main`.
2. Keep changes focused and well-scoped.
3. Add or update tests for behavioral changes.
4. Ensure linting, type checking, and tests pass.
5. Open a pull request using the PR template and describe what changed and why.

## Code of Conduct

All contributors are expected to follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## License

By contributing to Open ML, you agree that your contributions will be licensed under the [Apache License 2.0](LICENSE).
