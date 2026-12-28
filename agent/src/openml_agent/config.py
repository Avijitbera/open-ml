"""Configuration for the Open ML local agent."""

import os
import secrets
from dataclasses import dataclass, field


@dataclass(slots=True)
class AgentConfig:
    """Runtime settings for the local agent server."""

    host: str = field(default_factory=lambda: os.getenv("OPENML_AGENT_HOST", "127.0.0.1"))
    port: int = field(default_factory=lambda: int(os.getenv("OPENML_AGENT_PORT", "8765")))
    pairing_code: str = field(
        default_factory=lambda: (
            os.getenv("OPENML_AGENT_PAIRING_CODE") or f"{secrets.randbelow(1_000_000):06d}"
        )
    )
    cors_origins: list[str] = field(
        default_factory=lambda: [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ]
    )


config = AgentConfig()
