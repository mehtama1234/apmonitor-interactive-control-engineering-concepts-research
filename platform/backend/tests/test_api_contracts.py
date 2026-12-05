import json
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.adapters.lab_sandbox_adapter import EXPERIMENTS, ROOT

client = TestClient(app)


def test_simulated_fleet_matches_offline_export():
    records = client.get("/api/v1/diagnose/fleet-demo").json()
    snapshot = ROOT / "platform/frontend/public/demo/fleet.json"
    offline = json.loads(snapshot.read_text())
    assert len(records) == len(offline)
    for record, expected in zip(records, offline):
        assert record["id"] == expected["id"]
        assert record["classification"] == expected["classification"]
        for field in ("output", "pv"):
            # Python and JavaScript libm can differ by a few ulps for sin().
            assert record[field] == pytest.approx(expected[field], rel=1e-14, abs=1e-14)
    assert len({record["id"] for record in records}) == 120
    assert len({record["classification"] for record in records}) == 6


verified = json.loads(
    (ROOT / "data/exports/lab-verification-results.json").read_text(encoding="utf-8")
)["labs"]


@pytest.mark.parametrize("record", verified, ids=[r["lab_id"][:5] for r in verified])
def test_default_and_custom_sandbox(record):
    lab = record["lab_id"]
    r = client.post(f"/api/v1/sandbox/{lab}/run", json={"params": {}})
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["metrics"] == record["metrics"]
    size = len(data["t"])
    assert size > 1
    for field in ("naive_series", "control_os_series", "limit_line"):
        assert len(data[field]) == size
    assert all(
        any(v is not None for v in data[k])
        for k in ("naive_series", "control_os_series")
    )
    cfg = EXPERIMENTS[lab[:5]]
    value = cfg["max"] if cfg["max"] != cfg["default"] else cfg["min"]
    custom = client.post(
        f"/api/v1/sandbox/{lab[:5]}/run", json={"params": {cfg["parameter"]: value}}
    )
    assert custom.status_code == 200
    assert custom.json()["metrics"] != data["metrics"]


def test_catalog():
    assert client.get("/api/v1/health").json() == {"status": "ok"}
    data = client.get("/api/v1/catalog/overview").json()
    assert len(data["papers"]) == 10 and len(data["labs"]) == len(data["cards"]) == 16
    assert all(
        c["revision_data"]["claims_allowed"] is False
        and c["revision_data"]["review_status"] == "draft_awaiting_meaning_review"
        for c in data["cards"]
    )


def test_diagnostics():
    def post(name, data):
        return client.post("/api/v1/diagnose/" + name, json=data)

    assert post("rga", {"G": [[1, 2], [2, 1]]}).json()["pairing"] == [1, 0]
    assert post("rga", {"G": [[1, 1], [1, 1]]}).status_code == 422
    assert (
        post("lpm", {"u": [2] * 10, "y": [1] * 10, "manual": True}).json()[
            "classification"
        ]
        == "manual_mode"
    )
    assert not post("excitation", {"u_series": [1] * 10, "y_series": [1] * 10}).json()[
        "sample_support"
    ]


def test_api_rejects_oversized_body_before_json_validation():
    response = client.post(
        "/api/v1/diagnose/rga",
        content=b" " * (16 * 1024 * 1024 + 1),
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 413
    assert response.json() == {"detail": "Request body exceeds the 16 MiB limit."}


def test_invalid_lab_or_parameter():
    assert client.post("/api/v1/sandbox/other/run", json={}).status_code == 404
    assert (
        client.post(
            "/api/v1/sandbox/lab13/run", json={"params": {"reserve_soc_min": -1}}
        ).status_code
        == 422
    )


@pytest.mark.parametrize("fault", ["generator_trip", "delay_shift", "wet_clean"])
def test_stream(fault):
    with client.websocket_connect("/ws/stream/lab13") as ws:
        assert ws.receive_json()["t"] == 0
        ws.send_json({"action": "inject_fault", "type": fault})
        for _ in range(10):
            tick = ws.receive_json()
            if tick["state"]["fault"] == fault:
                break
        assert tick["state"]["fault"] == fault
        assert tick["clamped"] == (tick["u_nom"] != tick["u_safe"])
        if fault == "wet_clean":
            assert tick["state"]["vm_gate"] == "PHYSICAL_METROLOGY_ONLY"
