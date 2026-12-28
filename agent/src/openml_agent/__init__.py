"""Open ML local compute agent package."""

import uvicorn

from openml_agent.config import config


def main() -> None:
    """Start the local Open ML agent server and display the pairing code."""
    print("=" * 48)
    print("  Open ML Local Agent")
    print(f"  Listening on: http://{config.host}:{config.port}")
    print(f"  Pairing code: {config.pairing_code}")
    print("=" * 48)
    uvicorn.run("openml_agent.main:app", host=config.host, port=config.port, reload=False)
