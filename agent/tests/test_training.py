"""Integration tests for M6 dataset upload, training jobs, and model export."""

from fastapi.testclient import TestClient

from openml_agent.main import create_app, pairing_manager


def _paired_headers(client: TestClient) -> dict[str, str]:
    pairing_manager.set_pairing_code("654321")
    res = client.post("/pair", json={"code": "654321"})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['token']}"}


def test_dataset_upload_and_training_lifecycle() -> None:
    client = TestClient(create_app())
    headers = _paired_headers(client)

    csv_data = "\n".join(
        [
            "size,bedrooms,price,high_price",
            "800,1,150,0",
            "1000,2,200,0",
            "1200,2,240,0",
            "1600,3,320,1",
            "2000,4,400,1",
            "2400,4,480,1",
        ]
    )

    upload = client.post(
        "/datasets/upload",
        headers=headers,
        json={"name": "housing.csv", "csv_text": csv_data},
    )
    assert upload.status_code == 200
    dataset = upload.json()
    assert dataset["row_count"] == 6
    assert "size" in dataset["numeric_columns"]

    # Linear regression job
    lin_job = client.post(
        "/training/jobs",
        headers=headers,
        json={
            "dataset_id": dataset["id"],
            "algorithm": "linear_regression",
            "features": ["size", "bedrooms"],
            "target": "price",
            "epochs": 80,
            "learning_rate": 0.1,
        },
    )
    assert lin_job.status_code == 200
    assert lin_job.json()["status"] == "completed"
    assert lin_job.json()["metrics"]["r2"] > 0.8

    # Logistic regression job
    log_job = client.post(
        "/training/jobs",
        headers=headers,
        json={
            "dataset_id": dataset["id"],
            "algorithm": "logistic_regression",
            "features": ["size", "bedrooms"],
            "target": "high_price",
            "epochs": 60,
            "learning_rate": 0.5,
        },
    )
    assert log_job.status_code == 200
    assert log_job.json()["metrics"]["accuracy"] >= 80.0

    # Export trained model
    exp = client.get(f"/training/jobs/{lin_job.json()['id']}/export", headers=headers)
    assert exp.status_code == 200
    assert exp.json()["model"]["algorithm"] == "linear_regression"
