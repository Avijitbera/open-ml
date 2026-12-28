"""Open ML FastAPI package."""

import uvicorn


def main() -> None:
    """Start the local development API server."""
    uvicorn.run("api.main:app", host="127.0.0.1", port=8000, reload=True)
