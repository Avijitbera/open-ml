"""FastAPI application factory for Open ML."""

from __future__ import annotations

import logging
import os
import shutil
import socket
import subprocess
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.config import get_settings
from api.routes.auth import router as auth_router
from api.routes.curriculum import router as curriculum_router
from api.routes.gamification import router as gamification_router
from api.routes.health import router as health_router
from api.routes.progress import router as progress_router

logger = logging.getLogger(__name__)

# apps/api/src/api/main.py -> repo root -> agent/
AGENT_DIR = Path(__file__).resolve().parents[4] / "agent"


def _is_port_open(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.3)
        return sock.connect_ex((host, port)) == 0


def _start_local_agent() -> subprocess.Popen[bytes] | None:
    if os.getenv("PYTEST_CURRENT_TEST"):
        return None
    settings = get_settings()
    if not settings.auto_start_agent or settings.environment != "development":
        return None
    if not AGENT_DIR.is_dir():
        return None
    if _is_port_open(settings.agent_host, settings.agent_port):
        logger.info(
            "Local agent already running on %s:%s; skipping auto-start.",
            settings.agent_host,
            settings.agent_port,
        )
        return None

    uv_bin = shutil.which("uv")
    if uv_bin is None:
        logger.warning("uv not found on PATH; cannot auto-start local agent.")
        return None

    env = os.environ.copy()
    env["OPENML_AGENT_HOST"] = settings.agent_host
    env["OPENML_AGENT_PORT"] = str(settings.agent_port)
    if settings.agent_pairing_code:
        env["OPENML_AGENT_PAIRING_CODE"] = settings.agent_pairing_code

    logger.info(
        "Starting Open ML local agent on http://%s:%s ...",
        settings.agent_host,
        settings.agent_port,
    )
    return subprocess.Popen(
        [uv_bin, "run", "--offline", "openml-agent"],
        cwd=str(AGENT_DIR),
        env=env,
    )


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    agent_proc = _start_local_agent()
    try:
        yield
    finally:
        if agent_proc is not None and agent_proc.poll() is None:
            logger.info("Stopping Open ML local agent subprocess...")
            agent_proc.terminate()
            try:
                agent_proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                agent_proc.kill()


def create_app() -> FastAPI:
    """Create and configure the Open ML FastAPI app."""
    settings = get_settings()

    app = FastAPI(
        title="Open ML API",
        version="0.1.0",
        description="Backend API for Open ML authentication, curriculum sync, and cloud compute.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health_router)
    app.include_router(auth_router)
    app.include_router(curriculum_router)
    app.include_router(progress_router)
    app.include_router(gamification_router)
    return app


app = create_app()
