"""Local dataset management, algorithm registry, real ML training jobs, and model export."""

from __future__ import annotations

import csv
import io
import math
import time
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

ALGORITHMS: list[dict[str, Any]] = [
    {
        "id": "linear_regression",
        "name": "Linear Regression",
        "task": "regression",
        "description": "Fits a continuous linear model minimizing Mean Squared Error (MSE).",
        "requires_target": True,
        "default_epochs": 150,
        "default_lr": 0.05,
    },
    {
        "id": "logistic_regression",
        "name": "Logistic Regression",
        "task": "classification",
        "description": "Binary classifier trained with gradient descent on cross-entropy loss.",
        "requires_target": True,
        "default_epochs": 150,
        "default_lr": 0.2,
    },
    {
        "id": "kmeans",
        "name": "K-Means Clustering",
        "task": "clustering",
        "description": "Unsupervised clustering grouping numeric records into K clusters.",
        "requires_target": False,
        "default_epochs": 20,
        "default_lr": 0.0,
    },
]


class TrainingStore:
    """In-memory store for uploaded datasets and completed training jobs."""

    def __init__(self) -> None:
        self.datasets: dict[str, dict[str, Any]] = {}
        self.jobs: dict[str, dict[str, Any]] = {}

    def add_csv_dataset(self, name: str, csv_text: str) -> dict[str, Any]:
        reader = csv.DictReader(io.StringIO(csv_text.strip()))
        columns = list(reader.fieldnames or [])
        if not columns:
            raise ValueError("CSV must include a header row with column names.")

        rows: list[dict[str, str]] = [dict(r) for r in reader if any(v for v in r.values())]
        if not rows:
            raise ValueError("CSV must contain at least one data row.")

        numeric_columns: list[str] = []
        missing_counts: dict[str, int] = {}
        for col in columns:
            missing = 0
            all_numeric = True
            for r in rows:
                val = (r.get(col) or "").strip()
                if val == "":
                    missing += 1
                    continue
                try:
                    float(val)
                except ValueError:
                    all_numeric = False
            missing_counts[col] = missing
            if all_numeric and missing < len(rows):
                numeric_columns.append(col)

        dataset_id = str(uuid4())
        record = {
            "id": dataset_id,
            "name": name.strip() or f"dataset-{dataset_id[:6]}.csv",
            "row_count": len(rows),
            "columns": columns,
            "numeric_columns": numeric_columns,
            "missing_counts": missing_counts,
            "preview": rows[:5],
            "created_at": datetime.now(UTC).isoformat(),
            "_rows": rows,
        }
        self.datasets[dataset_id] = record
        return self._public_dataset(record)

    @staticmethod
    def _public_dataset(record: dict[str, Any]) -> dict[str, Any]:
        return {k: v for k, v in record.items() if k != "_rows"}

    def list_datasets(self) -> list[dict[str, Any]]:
        return [self._public_dataset(d) for d in self.datasets.values()]

    def list_jobs(self) -> list[dict[str, Any]]:
        return sorted(self.jobs.values(), key=lambda j: j["created_at"], reverse=True)

    def _extract_matrix(
        self, dataset: dict[str, Any], features: list[str], target: str | None
    ) -> tuple[list[list[float]], list[float]]:
        x_rows: list[list[float]] = []
        y_vals: list[float] = []
        for raw in dataset["_rows"]:
            try:
                feats = [float(raw[col]) for col in features]
                if target is not None:
                    y_vals.append(float(raw[target]))
                x_rows.append(feats)
            except (KeyError, TypeError, ValueError):
                continue
        if len(x_rows) < 2:
            raise ValueError("Need at least 2 valid numeric rows for the selected columns.")
        return x_rows, y_vals

    def run_training_job(
        self,
        *,
        dataset_id: str,
        algorithm: str,
        features: list[str],
        target: str | None,
        epochs: int,
        learning_rate: float,
        k_clusters: int = 3,
    ) -> dict[str, Any]:
        if dataset_id not in self.datasets:
            raise KeyError(f"Dataset '{dataset_id}' not found.")
        if not features:
            raise ValueError("Select at least one feature column.")

        dataset = self.datasets[dataset_id]
        algo_ids = {a["id"] for a in ALGORITHMS}
        if algorithm not in algo_ids:
            raise ValueError(f"Unsupported algorithm '{algorithm}'.")

        started = time.perf_counter()
        job_id = str(uuid4())
        logs: list[str] = [
            f"Loaded dataset '{dataset['name']}' ({dataset['row_count']} rows).",
            f"Algorithm: {algorithm} | Features: {', '.join(features)}",
        ]

        x_rows, y_vals = self._extract_matrix(
            dataset, features, target if algorithm != "kmeans" else None
        )
        # Standardize features for stable gradient descent
        n_rows = len(x_rows)
        n_feats = len(features)
        means = [sum(row[j] for row in x_rows) / n_rows for j in range(n_feats)]
        stds = [
            max(
                1e-8,
                math.sqrt(sum((row[j] - means[j]) ** 2 for row in x_rows) / n_rows),
            )
            for j in range(n_feats)
        ]
        x_norm = [[(row[j] - means[j]) / stds[j] for j in range(n_feats)] for row in x_rows]

        loss_history: list[float] = []
        metrics: dict[str, Any] = {}
        model_params: dict[str, Any] = {
            "algorithm": algorithm,
            "features": features,
            "target": target,
            "scaler": {"means": means, "stds": stds},
        }

        if algorithm == "linear_regression":
            if not y_vals:
                raise ValueError("Linear regression requires a target column.")
            weights = [0.0] * n_feats
            bias = 0.0
            for epoch in range(epochs):
                dw = [0.0] * n_feats
                db = 0.0
                mse = 0.0
                for row, y in zip(x_norm, y_vals, strict=True):
                    pred = sum(w * x for w, x in zip(weights, row, strict=True)) + bias
                    err = pred - y
                    mse += err * err
                    for j in range(n_feats):
                        dw[j] += (2.0 / n_rows) * err * row[j]
                    db += (2.0 / n_rows) * err
                mse /= n_rows
                loss_history.append(round(mse, 5))
                for j in range(n_feats):
                    weights[j] -= learning_rate * dw[j]
                bias -= learning_rate * db
                if epoch in (0, epochs // 2, epochs - 1):
                    logs.append(f"Epoch {epoch + 1}/{epochs} — MSE: {mse:.4f}")

            y_mean = sum(y_vals) / n_rows
            ss_tot = sum((y - y_mean) ** 2 for y in y_vals) or 1e-8
            ss_res = sum(
                (sum(w * x for w, x in zip(weights, row, strict=True)) + bias - y) ** 2
                for row, y in zip(x_norm, y_vals, strict=True)
            )
            r2 = 1.0 - (ss_res / ss_tot)
            metrics = {"mse": round(loss_history[-1], 4), "r2": round(r2, 4)}
            model_params["weights"] = [round(w, 6) for w in weights]
            model_params["bias"] = round(bias, 6)

        elif algorithm == "logistic_regression":
            if not y_vals:
                raise ValueError("Logistic regression requires a target column.")
            labels = [1.0 if y >= 0.5 else 0.0 for y in y_vals]
            weights = [0.0] * n_feats
            bias = 0.0
            for epoch in range(epochs):
                dw = [0.0] * n_feats
                db = 0.0
                log_loss = 0.0
                for row, y in zip(x_norm, labels, strict=True):
                    z = sum(w * x for w, x in zip(weights, row, strict=True)) + bias
                    z = max(-20.0, min(20.0, z))
                    prob = 1.0 / (1.0 + math.exp(-z))
                    p_clip = max(1e-6, min(1.0 - 1e-6, prob))
                    log_loss += -(y * math.log(p_clip) + (1.0 - y) * math.log(1.0 - p_clip))
                    err = prob - y
                    for j in range(n_feats):
                        dw[j] += err * row[j] / n_rows
                    db += err / n_rows
                log_loss /= n_rows
                loss_history.append(round(log_loss, 5))
                for j in range(n_feats):
                    weights[j] -= learning_rate * dw[j]
                bias -= learning_rate * db
                if epoch in (0, epochs // 2, epochs - 1):
                    logs.append(f"Epoch {epoch + 1}/{epochs} — Log Loss: {log_loss:.4f}")

            correct = sum(
                1
                for row, y in zip(x_norm, labels, strict=True)
                if (
                    1.0
                    / (
                        1.0
                        + math.exp(
                            -max(
                                -20.0,
                                min(
                                    20.0,
                                    sum(w * x for w, x in zip(weights, row, strict=True)) + bias,
                                ),
                            )
                        )
                    )
                    >= 0.5
                )
                == (y == 1.0)
            )
            metrics = {
                "accuracy": round((correct / n_rows) * 100.0, 2),
                "log_loss": round(loss_history[-1], 4),
            }
            model_params["weights"] = [round(w, 6) for w in weights]
            model_params["bias"] = round(bias, 6)

        else:  # kmeans
            k = max(2, min(k_clusters, n_rows))
            centroids = [list(x_norm[i]) for i in range(k)]
            assignments = [0] * n_rows
            for epoch in range(epochs):
                inertia = 0.0
                for i, row in enumerate(x_norm):
                    dists = [sum((row[j] - c[j]) ** 2 for j in range(n_feats)) for c in centroids]
                    best = min(range(k), key=lambda idx: dists[idx])
                    assignments[i] = best
                    inertia += dists[best]
                loss_history.append(round(inertia, 5))
                for c_idx in range(k):
                    members = [x_norm[i] for i in range(n_rows) if assignments[i] == c_idx]
                    if members:
                        centroids[c_idx] = [
                            sum(m[j] for m in members) / len(members) for j in range(n_feats)
                        ]
                if epoch in (0, epochs // 2, epochs - 1):
                    logs.append(f"Iteration {epoch + 1}/{epochs} — Inertia: {inertia:.4f}")
            metrics = {"inertia": round(loss_history[-1], 4), "clusters": k}
            model_params["centroids"] = [[round(v, 6) for v in c] for c in centroids]

        duration_ms = round((time.perf_counter() - started) * 1000.0, 2)
        logs.append(f"Training completed in {duration_ms} ms.")

        job = {
            "id": job_id,
            "dataset_id": dataset_id,
            "dataset_name": dataset["name"],
            "algorithm": algorithm,
            "features": features,
            "target": target,
            "epochs": epochs,
            "learning_rate": learning_rate,
            "status": "completed",
            "metrics": metrics,
            "loss_history": loss_history,
            "logs": logs,
            "duration_ms": duration_ms,
            "created_at": datetime.now(UTC).isoformat(),
            "model": model_params,
        }
        self.jobs[job_id] = job
        return job
