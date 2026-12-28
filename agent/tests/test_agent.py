"""Unit and API tests for openml_agent."""

from fastapi.testclient import TestClient

from openml_agent.main import create_app, pairing_manager


def test_agent_health_pair_and_hardware() -> None:
    pairing_manager.set_pairing_code("123456")
    client = TestClient(create_app())

    # Health check is open
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["service"] == "openml-agent"

    # Hardware & metrics require pairing token
    assert client.get("/hardware").status_code == 401
    assert client.get("/metrics").status_code == 401

    # Invalid pairing code rejected
    bad = client.post("/pair", json={"code": "000000"})
    assert bad.status_code == 403

    # Valid pairing code issues token
    paired = client.post("/pair", json={"code": "123456"})
    assert paired.status_code == 200
    token = paired.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Hardware snapshot succeeds
    hw = client.get("/hardware", headers=headers)
    assert hw.status_code == 200
    hw_body = hw.json()
    assert hw_body["cpu"]["logical_cores"] >= 1
    assert hw_body["memory"]["total_gb"] > 0
    assert isinstance(hw_body["gpus"], list)
    assert isinstance(hw_body["frameworks"], list)

    # Live metrics succeeds
    metrics = client.get("/metrics", headers=headers)
    assert metrics.status_code == 200
    assert "cpu_percent" in metrics.json()
    assert "memory_percent" in metrics.json()

    # M5 compute endpoints: devices, selection, install plans, benchmark
    dev_res = client.get("/compute/devices", headers=headers)
    assert dev_res.status_code == 200
    dev_body = dev_res.json()
    assert dev_body["selected_device"] == "cpu"
    assert any(d["id"] == "cpu" for d in dev_body["devices"])
    assert len(dev_body["install_plans"]) >= 1

    sel_res = client.post("/compute/select", headers=headers, json={"device_id": "cpu"})
    assert sel_res.status_code == 200
    assert sel_res.json()["selected_device"] == "cpu"

    bad_sel = client.post("/compute/select", headers=headers, json={"device_id": "nonexistent"})
    assert bad_sel.status_code == 400

    bench = client.post("/compute/benchmark", headers=headers)
    assert bench.status_code == 200
    assert bench.json()["duration_ms"] >= 0
    assert bench.json()["score"] >= 0
