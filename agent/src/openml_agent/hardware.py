"""Cross-platform CPU, RAM, GPU, and ML framework detection."""

from __future__ import annotations

import importlib.metadata
import platform
import shutil
import subprocess
from typing import Any

import psutil


def _detect_cpu() -> dict[str, Any]:
    freq_mhz: float | None = None
    try:
        freq = psutil.cpu_freq()
        if freq is not None:
            freq_mhz = round(freq.current, 1)
    except Exception:
        freq_mhz = None
    return {
        "architecture": platform.machine(),
        "processor": platform.processor() or platform.machine(),
        "physical_cores": psutil.cpu_count(logical=False) or 1,
        "logical_cores": psutil.cpu_count(logical=True) or 1,
        "frequency_mhz": freq_mhz,
        "usage_percent": psutil.cpu_percent(interval=0.05),
    }


def _detect_memory() -> dict[str, Any]:
    mem = psutil.virtual_memory()
    gib = 1024**3
    return {
        "total_gb": round(mem.total / gib, 2),
        "available_gb": round(mem.available / gib, 2),
        "used_gb": round(mem.used / gib, 2),
        "usage_percent": mem.percent,
    }


def _detect_gpus() -> list[dict[str, Any]]:
    devices: list[dict[str, Any]] = []

    # NVIDIA CUDA via nvidia-smi
    if shutil.which("nvidia-smi"):
        try:
            proc = subprocess.run(
                [
                    "nvidia-smi",
                    "--query-gpu=name,memory.total,driver_version",
                    "--format=csv,noheader,nounits",
                ],
                capture_output=True,
                text=True,
                timeout=3,
                check=False,
            )
            if proc.returncode == 0:
                for line in proc.stdout.strip().splitlines():
                    parts = [p.strip() for p in line.split(",")]
                    if len(parts) >= 2:
                        mem_mb = float(parts[1]) if parts[1].replace(".", "", 1).isdigit() else None
                        devices.append(
                            {
                                "vendor": "nvidia",
                                "backend": "cuda",
                                "name": parts[0],
                                "memory_gb": round(mem_mb / 1024, 2) if mem_mb else None,
                                "driver": parts[2] if len(parts) >= 3 else None,
                                "available": True,
                            }
                        )
        except (OSError, subprocess.SubprocessError):
            pass

    # Apple Silicon Metal / MPS
    if platform.system() == "Darwin" and platform.machine() == "arm64":
        mps_available = True
        try:
            import torch  # type: ignore[import-not-found]

            mps_available = bool(torch.backends.mps.is_available())
        except Exception:
            mps_available = True
        devices.append(
            {
                "vendor": "apple",
                "backend": "mps",
                "name": "Apple Silicon GPU (Metal/MPS)",
                "memory_gb": None,
                "driver": platform.mac_ver()[0] or None,
                "available": mps_available,
            }
        )

    # AMD ROCm probe
    if shutil.which("rocm-smi"):
        devices.append(
            {
                "vendor": "amd",
                "backend": "rocm",
                "name": "AMD ROCm GPU",
                "memory_gb": None,
                "driver": None,
                "available": True,
            }
        )

    return devices


def _detect_frameworks() -> list[dict[str, Any]]:
    targets = [
        ("torch", "PyTorch"),
        ("scikit-learn", "scikit-learn"),
        ("numpy", "NumPy"),
        ("pandas", "Pandas"),
        ("matplotlib", "Matplotlib"),
        ("onnx", "ONNX"),
    ]
    results: list[dict[str, Any]] = []
    for pkg, display in targets:
        try:
            version = importlib.metadata.version(pkg)
            results.append({"name": display, "package": pkg, "installed": True, "version": version})
        except importlib.metadata.PackageNotFoundError:
            results.append({"name": display, "package": pkg, "installed": False, "version": None})
    return results


def detect_hardware() -> dict[str, Any]:
    """Return a complete snapshot of local CPU, RAM, GPU, and ML framework availability."""
    gpus = _detect_gpus()
    recommended_backend = "cpu"
    for gpu in gpus:
        if gpu["available"]:
            recommended_backend = gpu["backend"]
            break

    return {
        "platform": {
            "system": platform.system(),
            "release": platform.release(),
            "machine": platform.machine(),
            "python_version": platform.python_version(),
        },
        "cpu": _detect_cpu(),
        "memory": _detect_memory(),
        "gpus": gpus,
        "frameworks": _detect_frameworks(),
        "recommended_backend": recommended_backend,
    }


def collect_live_metrics() -> dict[str, Any]:
    """Return lightweight live CPU and memory usage metrics."""
    mem = psutil.virtual_memory()
    return {
        "cpu_percent": psutil.cpu_percent(interval=None),
        "memory_percent": mem.percent,
        "memory_used_gb": round(mem.used / (1024**3), 2),
        "memory_total_gb": round(mem.total / (1024**3), 2),
    }
