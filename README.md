<p align="center">
  <img src=".github/assets/logo.svg" alt="Open ML Logo" width="120" height="120" />
</p>

<h1 align="center">Open ML</h1>

<p align="center">
  An open-source, interactive machine learning education and model training platform.<br />
  Learn AI/ML concepts through gamified lessons, experiment with algorithms visually, and train real models on your own CPU, GPU, or remote cloud compute.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License: Apache 2.0" /></a>
  <a href="https://github.com/Avijitbera/open-ml/actions"><img src="https://github.com/Avijitbera/open-ml/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs Welcome" /></a>
</p>

<p align="center">
  <strong>Learn AI. Understand ML. Experiment. Train. Build.</strong>
</p>

---

## Status

> **Early Development (`M0 — Project Foundation`)** — The repository foundation, open-source config, and initial web app scaffold are in place. Features described below reflect the planned architecture and milestone roadmap.

## Table of Contents

- [Core Philosophy](#core-philosophy)
- [Product Modes](#product-modes)
- [Key Features](#key-features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Repository Layout](#repository-layout)
- [Getting Started](#getting-started)
- [Schema Convention](#schema-convention)
- [Roadmap & Milestones](#roadmap--milestones)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

## Core Philosophy

1. **Learn by doing** — interactive visualizations and experiments before memorization.
2. **Train on your own hardware** — CPU, NVIDIA CUDA, Apple MPS, and AMD ROCm support without requiring cloud compute to learn.
3. **Accessible without coding** — approachable for beginners while providing a path to professional ML workflows.
4. **Local-first & privacy-focused** — learning progress and local training stay on your device by default; cloud sync is optional.
5. **Community-driven curriculum** — courses, lessons, and experiments authored in open YAML + MDX formats.
6. **Clear separation** — educational browser simulations are kept distinct from real ML model execution.

## Product Modes

| Mode | Purpose |
|---|---|
| **Learner Mode** | Authenticated guided learning paths, interactive visualizations, quizzes, practical challenges, XP, and offline progress caching. |
| **Compute Studio** | Hardware & GPU detection, runtime setup and benchmarking, dataset management, training job lifecycle, live metrics, and model export via the local Python agent. |
| **Visual ML Studio** *(future)* | Drag-and-drop model architecture builder, visual preprocessing pipelines, experiment comparison, and deployment workflows. |

## Key Features

- **Learning Platform:** Course catalog, learning paths, MDX lessons, KaTeX math rendering, knowledge checks, and offline caching.
- **Interactive Experiments:** In-browser algorithm playgrounds (linear/logistic regression, gradient descent, K-Means, decision trees, neural networks) powered by Web Workers and Pyodide.
- **Gamification:** XP, levels, achievements, daily streaks, skill trees, and challenges.
- **Local Python Agent:** Securely pairs with the web/desktop app to detect CPU, RAM, GPUs, and ML frameworks and run real training jobs locally.
- **Real ML Training:** Dataset upload/inspection/validation, preprocessing, scikit-learn and PyTorch execution, live metrics/logs, evaluation, and model export.
- **Cross-Platform Desktop:** Planned Tauri 2 desktop app bundling the Python agent as a sidecar.
- **Authentication, Cloud Sync & Compute:** FastAPI + PostgreSQL backend for required account login, progress synchronization, and optional cloud compute provider integrations.

## Architecture

Open ML is organized into three layers: **Learning**, **Execution**, and **Infrastructure**.

```text
                         OPEN ML
                            |
              +-------------+-------------+
              |                           |
         Next.js Web                 Tauri Desktop
              |                           |
              +-------------+-------------+
                            |
                  Shared Application
                       Packages
                            |
          +-----------------+------------------+
          |                                    |
     Learning Engine                      Compute UI
          |                                    |
          |                           Agent Client
          |                                    |
          |                             Local Agent
          |                                    |
          |                           ML Execution Engine
          |                                    |
          |                         PyTorch / scikit-learn
          |                                    |
          |                          CPU / CUDA / MPS / ROCm
          |
     IndexedDB / Dexie
          |
      Local Sync
          |
       FastAPI
          |
      PostgreSQL
```

Local training jobs run directly on your machine through the local agent and are not routed through the cloud backend.

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Zustand, TanStack Query, Dexie.js (IndexedDB), Recharts, D3.js, KaTeX, MDX, Pyodide, Web Workers |
| **Backend & API** | Python, FastAPI, SQLAlchemy 2.0, PostgreSQL, Alembic, Pydantic, `uv`, Ruff, Pytest |
| **Schemas & Validation** | Python (Pydantic) as the single source of truth; JSON Schema / TypeScript types generated for the frontend |
| **ML & Compute** | PyTorch, scikit-learn, NumPy, Pandas, Matplotlib, torchvision, CPU / CUDA / MPS / ROCm (future: Hugging Face Transformers, ONNX, TensorBoard) |
| **Desktop** | Tauri 2, React, Python sidecar |
| **Tooling & Testing** | pnpm, Turborepo, Docker, GitHub Actions, ESLint, Ruff, Pytest, Vitest, Playwright |

## Repository Layout

```text
open-ml/
├── apps/
│   ├── web/                 # Next.js web application
│   ├── api/                 # FastAPI backend (planned)
│   └── desktop/             # Tauri 2 desktop app (planned)
├── packages/                # Shared TypeScript packages (ui, curriculum-engine,
│                            # experiment-engine, visualization, gamification,
│                            # local-storage, sync-engine, agent-client, shared-types)
├── schemas/                 # Python Pydantic schemas (single source of truth, planned)
├── agent/                   # Python local agent (openml_agent, planned)
├── runtimes/                # ML execution runtimes (sklearn, pytorch, browser, planned)
├── curriculum/              # Community-driven YAML + MDX courses (planned)
├── database/                # Migrations, seeds, and DB schemas (planned)
├── scripts/                 # Validators, build, and release scripts (planned)
├── docs/                    # Architecture, API, curriculum, and contributor docs (planned)
├── infrastructure/          # Docker and deployment configuration (planned)
└── .github/                 # CI workflows, assets, issue & PR templates
```

## Getting Started

### Prerequisites

- **Node.js** `>= 20`
- **pnpm** `>= 9` (workspace pins `pnpm@10.33.0`)
- **Python** `>= 3.12` and **`uv`** (for `apps/api`, `schemas/`, and `agent/` once added)

### Install & Run

```bash
# Install workspace dependencies
pnpm install

# Start development servers
pnpm dev

# Run checks
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Schema Convention

All shared data schemas are defined in **Python using Pydantic** inside `schemas/src/openml_schemas/` as the single source of truth. TypeScript types under `packages/shared-types/` are generated from those Python schemas rather than duplicated manually.

## Roadmap & Milestones

Development follows a **Learn → Connect → Train → Expand** sequence — establishing a great local-first learning experience before building full ML execution infrastructure.

| Milestone | Scope | Target Release |
|---|---|---|
| **M0** | Project foundation (monorepo, CI, docs, Docker) | — |
| **M1** | Learner platform (courses, MDX, KaTeX, IndexedDB, offline) | `v0.1.0` |
| **M2** | Interactive experiments (Web Workers, algorithm visualizers, quizzes) | `v0.2.0` |
| **M3** | Gamification (XP, levels, achievements, streaks, skill tree) | `v0.3.0` |
| **M4** | Python local agent (pairing, hardware/framework detection, WebSockets) | `v0.4.0` |
| **M5** | GPU configuration (CPU, CUDA, MPS, ROCm, benchmarks) | `v0.5.0` |
| **M6** | Real ML training (datasets, scikit-learn/PyTorch, live metrics, export) | `v0.6.0` |
| — | Cloud compute integrations | `v0.7.0` |
| **M7** | Desktop beta (Tauri 2 + sidecar, packaging, security & perf testing) | `v0.8.0` |
| — | Visual ML Studio beta | `v0.9.0` |
| — | Stable public release | `v1.0.0` |

*Future enhancements include a drag-and-drop Visual Model Builder, Advanced Dataset Studio, LLM Learning Studio (tokenizers, attention, LoRA/QLoRA), an optional AI Learning Assistant, and collaborative workspaces.*

## Contributing

Contributions are welcome — from curriculum content and visualizations to ML runtimes, GPU backends, docs, and accessibility.

- Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup instructions and PR workflow.
- Review our [Code of Conduct](CODE_OF_CONDUCT.md).
- Browse or open issues using the templates in [`.github/ISSUE_TEMPLATE/`](.github/ISSUE_TEMPLATE/).

## Security

Please report security vulnerabilities privately via [GitHub Security Advisories](https://github.com/Avijitbera/open-ml/security/advisories/new). See [SECURITY.md](SECURITY.md) for details and scope.

## License

Open ML is open-source software licensed under the [Apache License 2.0](LICENSE).
