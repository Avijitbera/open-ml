"""Local FastAPI server for the Open ML agent."""

from __future__ import annotations

import asyncio
import platform
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from openml_agent.compute import get_compute_devices, get_install_plans, run_benchmark
from openml_agent.config import config
from openml_agent.hardware import collect_live_metrics, detect_hardware
from openml_agent.pairing import PairingManager
from openml_agent.training import ALGORITHMS, TrainingStore

pairing_manager = PairingManager(config.pairing_code)
training_store = TrainingStore()
bearer_scheme = HTTPBearer(auto_error=False)


class PairRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=64, description="Agent pairing code.")


class PairResponse(BaseModel):
    token: str
    agent_version: str = "0.1.0"
    platform: str


class SelectDeviceRequest(BaseModel):
    device_id: str = Field(..., min_length=1, max_length=32)


class UploadDatasetRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    csv_text: str = Field(..., min_length=1)


class TrainJobRequest(BaseModel):
    dataset_id: str = Field(..., min_length=1)
    algorithm: str = Field(..., min_length=1)
    features: list[str] = Field(..., min_length=1)
    target: str | None = None
    epochs: int = Field(default=100, ge=1, le=2000)
    learning_rate: float = Field(default=0.05, gt=0.0, le=5.0)
    k_clusters: int = Field(default=3, ge=2, le=10)


def require_paired_token(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> str:
    token = credentials.credentials if credentials else None
    if not pairing_manager.is_valid_token(token):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Valid agent pairing token required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return token or ""


def create_app() -> FastAPI:
    app = FastAPI(
        title="Open ML Local Agent",
        version="0.1.0",
        description="Local compute agent for hardware detection and model training.",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health")
    def health() -> dict[str, str]:
        return {
            "status": "ok",
            "service": "openml-agent",
            "version": "0.1.0",
            "platform": f"{platform.system()} {platform.machine()}",
        }

    @app.post("/pair", response_model=PairResponse)
    def pair(payload: PairRequest) -> PairResponse:
        token = pairing_manager.pair(payload.code)
        if token is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid pairing code.",
            )
        return PairResponse(
            token=token,
            platform=f"{platform.system()} {platform.machine()}",
        )

    @app.get("/hardware")
    def hardware(_token: Annotated[str, Depends(require_paired_token)]) -> dict:
        return detect_hardware()

    selected_device: dict[str, str] = {"id": "cpu"}

    @app.get("/metrics")
    def metrics(_token: Annotated[str, Depends(require_paired_token)]) -> dict:
        return collect_live_metrics()

    @app.get("/compute/devices")
    def compute_devices(_token: Annotated[str, Depends(require_paired_token)]) -> dict:
        devices = get_compute_devices()
        return {
            "selected_device": selected_device["id"],
            "devices": devices,
            "install_plans": get_install_plans(),
        }

    @app.post("/compute/select")
    def select_device(
        payload: SelectDeviceRequest,
        _token: Annotated[str, Depends(require_paired_token)],
    ) -> dict:
        devices = get_compute_devices()
        match = next((d for d in devices if d["id"] == payload.device_id), None)
        if match is None or not match["available"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Compute device '{payload.device_id}' is not available on this machine.",
            )
        selected_device["id"] = match["id"]
        return {"selected_device": selected_device["id"], "device": match}

    @app.post("/compute/benchmark")
    def benchmark(_token: Annotated[str, Depends(require_paired_token)]) -> dict:
        return run_benchmark(selected_device["id"])

    # --- M6: Datasets & Real ML Training ---
    @app.get("/datasets")
    def list_datasets(_token: Annotated[str, Depends(require_paired_token)]) -> dict:
        return {"datasets": training_store.list_datasets()}

    @app.post("/datasets/upload")
    def upload_dataset(
        payload: UploadDatasetRequest,
        _token: Annotated[str, Depends(require_paired_token)],
    ) -> dict:
        try:
            return training_store.add_csv_dataset(payload.name, payload.csv_text)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    @app.get("/training/algorithms")
    def list_algorithms(_token: Annotated[str, Depends(require_paired_token)]) -> dict:
        return {"algorithms": ALGORITHMS}

    @app.post("/training/jobs")
    def create_training_job(
        payload: TrainJobRequest,
        _token: Annotated[str, Depends(require_paired_token)],
    ) -> dict:
        try:
            return training_store.run_training_job(
                dataset_id=payload.dataset_id,
                algorithm=payload.algorithm,
                features=payload.features,
                target=payload.target,
                epochs=payload.epochs,
                learning_rate=payload.learning_rate,
                k_clusters=payload.k_clusters,
            )
        except KeyError as exc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    @app.get("/training/jobs")
    def list_training_jobs(_token: Annotated[str, Depends(require_paired_token)]) -> dict:
        return {"jobs": training_store.list_jobs()}

    @app.get("/training/jobs/{job_id}/export")
    def export_model(
        job_id: str,
        _token: Annotated[str, Depends(require_paired_token)],
    ) -> dict:
        job = training_store.jobs.get(job_id)
        if job is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")
        return {
            "job_id": job["id"],
            "algorithm": job["algorithm"],
            "metrics": job["metrics"],
            "model": job["model"],
        }

    @app.websocket("/ws")
    async def websocket_metrics(websocket: WebSocket, token: str | None = None) -> None:
        if not pairing_manager.is_valid_token(token):
            await websocket.close(code=1008)
            return
        await websocket.accept()
        try:
            while True:
                await websocket.send_json({"type": "metrics", "data": collect_live_metrics()})
                await asyncio.sleep(1.5)
        except WebSocketDisconnect:
            return

    return app


app = create_app()
