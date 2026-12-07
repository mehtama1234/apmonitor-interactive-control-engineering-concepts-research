import hashlib
import sys
from pathlib import Path
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.connectors.dropzone import CsvDropzoneConnector
from app.main import app
from app.routers.ingest import set_connector_for_testing


def test_read_only_csv_dropzone_connector_pins_sha256_and_filters_quality(tmp_path):
    csv_path = tmp_path / "LC-102.csv"
    rows = ["timestamp,pv,sp,op,quality,mode"]
    for i in range(15):
        q = "BAD" if i == 5 else "GOOD"
        rows.append(f"2026-12-07T00:00:{i:02d}Z,{50 + i * 0.2:.2f},50.00,{45 + i * 0.1:.2f},{q},AUTO")
    raw = "\n".join(rows).encode("utf-8")
    csv_path.write_bytes(raw)
    expected_sha = hashlib.sha256(raw).hexdigest()

    set_connector_for_testing(CsvDropzoneConnector(tmp_path))
    client = TestClient(app)

    meta = client.get("/api/v1/ingest/connectors").json()
    assert meta["connectors"][0]["read_only"] is True
    assert client.get("/api/v1/ingest/tags").json()["tags"] == ["LC-102"]

    win = client.post(
        "/api/v1/ingest/window",
        json={
            "tag": "LC-102",
            "start_utc": "2026-12-07T00:00:02Z",
            "end_utc": "2026-12-07T00:00:12Z",
        },
    )
    assert win.status_code == 200
    body = win.json()
    assert body["source_sha256"] == expected_sha
    assert body["quality_rejected"] == 1
    assert body["sample_count"] == 10
    assert body["manual"] is False

    # Path traversal is rejected fail-closed (422)
    bad = client.post("/api/v1/ingest/window", json={"tag": "../secret"})
    assert bad.status_code == 422
