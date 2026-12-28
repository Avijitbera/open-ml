# Open ML Local Agent (`openml_agent`)

Local FastAPI service that pairs with the Open ML web/desktop app to detect hardware (CPU, RAM, GPU), inspect installed ML frameworks, and stream live resource metrics over WebSocket.

## Run Locally

```bash
cd agent
uv sync
uv run openml-agent
```

The agent listens on `http://127.0.0.1:8765` by default and prints a one-time pairing code on startup (override with `OPENML_AGENT_PAIRING_CODE`).

## Checks

```bash
uv run pytest -v
uv run ruff check .
uv run ruff format --check .
```
