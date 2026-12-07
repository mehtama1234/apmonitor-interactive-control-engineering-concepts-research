import hashlib
import json
import sys
from pathlib import Path
import httpx
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.connectors.dropzone import CsvDropzoneConnector
from app.connectors.pi_web_api import PIWebApiConnector
from app.main import app
from app.routers.ingest import set_connector_for_testing
from app.vault.auth import issue_actor_token, validate_auth_config, verify_actor_token


def test_pi_web_api_connector_enforces_https_and_pins_sha256():
    with pytest.raises(ValueError, match="HTTPS"):
        PIWebApiConnector("http://pi.plant.example.com/piwebapi")

    recorded_payload = {
        "Items": [
            {"Timestamp": f"2026-12-07T00:00:{i:02d}Z", "Value": 50.0 + i * 0.5, "Setpoint": 50.0, "Output": 45.0, "Good": i != 3}
            for i in range(12)
        ]
    }
    raw_bytes = json.dumps(recorded_payload).encode("utf-8")
    expected_sha = hashlib.sha256(raw_bytes).hexdigest()

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.method == "GET"
        if request.url.path == "/points":
            return httpx.Response(200, json={"Items": [{"Name": "LC-102", "WebId": "P1-LC102"}]})
        if request.url.path == "/streams/P1-LC102/recorded":
            return httpx.Response(200, content=raw_bytes, headers={"Content-Type": "application/json"})
        return httpx.Response(404)

    conn = PIWebApiConnector("https://pi.plant.example.com", transport=httpx.MockTransport(handler))
    assert conn.read_only is True
    assert conn.list_tags() == ["LC-102"]
    win = conn.fetch_window("LC-102")
    assert win.source_sha256 == expected_sha
    assert win.quality_rejected == 1
    assert win.sample_count == 11


def test_auth_key_rotation_production_guard_and_readiness_probe(monkeypatch, tmp_path):
    # Production fail-closed without >=32 char secret
    monkeypatch.setenv("CONTROL_OS_ENV", "production")
    monkeypatch.delenv("CONTROL_OS_VAULT_SECRET", raising=False)
    with pytest.raises(RuntimeError, match="CONTROL_OS_VAULT_SECRET"):
        validate_auth_config()

    # Key rotation: token issued with previous secret still verifies
    old_secret = "old-rotation-secret-at-least-32-chars-long"
    new_secret = "new-primary-secret-at-least-32-chars-long!"
    monkeypatch.setenv("CONTROL_OS_VAULT_SECRET", new_secret)
    monkeypatch.setenv("CONTROL_OS_VAULT_PREVIOUS_SECRET", old_secret)
    assert validate_auth_config()["rotation_key_configured"] is True

    old_token = issue_actor_token("eng-1", "controls_engineer", secret=old_secret)
    actor = verify_actor_token(old_token)
    assert actor.actor_id == "eng-1"

    # /api/v1/ready and /api/v1/ingest/dropzone-triage
    csv_path = tmp_path / "PC-101.csv"
    rows = ["timestamp,pv,sp,op"] + [
        f"2026-12-07T00:00:{i:02d}Z,{62.0 + 0.1 * i:.2f},50.00,{100.0 if i < 10 else 50.0:.2f}"
        for i in range(16)
    ]
    csv_path.write_text("\n".join(rows), encoding="utf-8")
    set_connector_for_testing(CsvDropzoneConnector(tmp_path))

    client = TestClient(app)
    r = client.get("/api/v1/ready")
    assert r.status_code == 200
    assert r.json()["status"] == "ready"
    assert r.json()["authority_boundary"] == "read-only"

    dt = client.post("/api/v1/ingest/dropzone-triage")
    assert dt.status_code == 200
    body = dt.json()
    assert body["read_only"] is True
    assert body["actionable_count"] == 1
    assert len(body["loops"][0]["source_sha256"]) == 64
