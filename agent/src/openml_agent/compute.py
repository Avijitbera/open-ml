"""GPU/compute backend compatibility checks, device selection, install plans, and benchmarks."""

from __future__ import annotations

import importlib.metadata
import platform
import time
from typing import Any

from openml_agent.hardware import _detect_gpus


def _is_installed(package: str) -> bool:
    try:
        importlib.metadata.version(package)
        return True
    except importlib.metadata.PackageNotFoundError:
        return False


def get_install_plans() -> list[dict[str, Any]]:
    """Return user-approved installation commands for missing ML packages."""
    system = platform.system()
    machine = platform.machine()
    torch_cmd = "uv pip install torch"
    if system == "Linux" and machine == "x86_64":
        torch_cmd = "uv pip install torch --index-url https://download.pytorch.org/whl/cu124"

    candidates = [
        ("torch", "PyTorch", torch_cmd, "Required for neural networks, CUDA, MPS, and ROCm."),
        (
            "scikit-learn",
            "scikit-learn",
            "uv pip install scikit-learn numpy pandas",
            "Required for traditional ML models (regression, trees, clustering).",
        ),
        (
            "numpy",
            "NumPy",
            "uv pip install numpy",
            "Core numerical array engine and fast CPU benchmarks.",
        ),
        (
            "pandas",
            "Pandas",
            "uv pip install pandas",
            "Dataset loading, inspection, and preprocessing.",
        ),
    ]
    return [
        {
            "package": pkg,
            "name": display,
            "installed": _is_installed(pkg),
            "command": cmd,
            "description": desc,
        }
        for pkg, display, cmd, desc in candidates
    ]


def get_compute_devices() -> list[dict[str, Any]]:
    """Return CPU and detected GPU backends with compatibility details."""
    has_torch = _is_installed("torch")
    gpus = _detect_gpus()

    devices: list[dict[str, Any]] = [
        {
            "id": "cpu",
            "name": f"CPU ({platform.processor() or platform.machine()})",
            "vendor": "generic",
            "backend": "cpu",
            "available": True,
            "ready": True,
            "note": "Always available fallback backend.",
        }
    ]

    for gpu in gpus:
        backend = gpu["backend"]
        ready = bool(gpu["available"]) and has_torch
        note = (
            "Ready for accelerated PyTorch training."
            if ready
            else (
                "Install PyTorch to enable this accelerator."
                if gpu["available"] and not has_torch
                else "Hardware detected but backend reported unavailable."
            )
        )
        devices.append(
            {
                "id": backend,
                "name": gpu["name"],
                "vendor": gpu["vendor"],
                "backend": backend,
                "available": bool(gpu["available"]),
                "ready": ready,
                "note": note,
            }
        )

    return devices


def run_benchmark(device_id: str) -> dict[str, Any]:
    """Run a quick, safe compute benchmark on the selected device."""
    start = time.perf_counter()
    engine = "python"
    matrix_size = 64

    # Try PyTorch first when available
    if _is_installed("torch"):
        try:
            import torch  # type: ignore[import-not-found]

            target = device_id
            if target == "mps" and not torch.backends.mps.is_available():
                target = "cpu"
            elif target == "cuda" and not torch.cuda.is_available():
                target = "cpu"
            elif target not in ("cpu", "cuda", "mps"):
                target = "cpu"

            matrix_size = 1024 if target != "cpu" else 512
            a = torch.randn((matrix_size, matrix_size), device=target)
            b = torch.randn((matrix_size, matrix_size), device=target)
            _ = a @ b
            if target == "cuda":
                torch.cuda.synchronize()
            elif target == "mps":
                torch.mps.synchronize()
            engine = f"pytorch ({target})"
            elapsed_ms = (time.perf_counter() - start) * 1000.0
            ops = 2 * (matrix_size**3)
            gflops = ops / (elapsed_ms / 1000.0) / 1e9 if elapsed_ms > 0 else 0.0
            return {
                "device": target,
                "engine": engine,
                "matrix_size": matrix_size,
                "duration_ms": round(elapsed_ms, 2),
                "score": round(gflops, 2),
                "unit": "GFLOP/s",
            }
        except Exception:
            pass

    # Try NumPy on CPU
    if _is_installed("numpy"):
        try:
            import numpy as np  # type: ignore[import-not-found]

            matrix_size = 512
            rng = np.random.default_rng(42)
            a = rng.standard_normal((matrix_size, matrix_size), dtype=np.float32)
            b = rng.standard_normal((matrix_size, matrix_size), dtype=np.float32)
            _ = a @ b
            engine = "numpy (cpu)"
            elapsed_ms = (time.perf_counter() - start) * 1000.0
            ops = 2 * (matrix_size**3)
            gflops = ops / (elapsed_ms / 1000.0) / 1e9 if elapsed_ms > 0 else 0.0
            return {
                "device": "cpu",
                "engine": engine,
                "matrix_size": matrix_size,
                "duration_ms": round(elapsed_ms, 2),
                "score": round(gflops, 2),
                "unit": "GFLOP/s",
            }
        except Exception:
            pass

    # Pure-Python fallback (always works with zero ML packages installed)
    matrix_size = 64
    a = [[float((i + j) % 7) for j in range(matrix_size)] for i in range(matrix_size)]
    b = [[float((i * 2 + j) % 5) for j in range(matrix_size)] for i in range(matrix_size)]
    acc = 0.0
    for i in range(matrix_size):
        row = a[i]
        for j in range(matrix_size):
            total = 0.0
            for k in range(matrix_size):
                total += row[k] * b[k][j]
            acc += total
    elapsed_ms = (time.perf_counter() - start) * 1000.0
    ops = 2 * (matrix_size**3)
    mflops = ops / (elapsed_ms / 1000.0) / 1e6 if elapsed_ms > 0 else 0.0
    return {
        "device": "cpu",
        "engine": f"python ({'ok' if acc >= 0 else 'err'})",
        "matrix_size": matrix_size,
        "duration_ms": round(elapsed_ms, 2),
        "score": round(mflops, 2),
        "unit": "MFLOP/s",
    }
