import math
import sys
from pathlib import Path
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.main import app


def test_fleet_triage_batch_ranks_offenders_separates_manual_and_checks_drift():
    client = TestClient(app)
    n = 32
    sat_op = [100.0 if i < 16 else 50.0 for i in range(n)]
    sat_pv = [62.0 + 1.5 * math.sin(0.3 * i) for i in range(n)]
    sp = [50.0] * n

    # Follow-up shifted by +9 -> non-comparable drift
    followup_pv = [71.0 + 3.0 * math.sin(0.3 * i) for i in range(n)]

    manual_op = [40.0 + math.sin(0.4 * i) for i in range(n)]
    manual_pv = [52.0 + math.sin(0.4 * i) for i in range(n)]

    healthy_op = [45.0 + 3.0 * math.sin(0.5 * i) + (2.0 if i % 5 == 0 else 0.0) for i in range(n)]
    healthy_pv = [50.0 + 0.05 * i for i in range(n)]

    resp = client.post(
        "/api/v1/ingest/fleet-triage",
        json={
            "loops": [
                {"tag": "FC-301", "pv": healthy_pv, "sp": sp, "op": healthy_op},
                {"tag": "TC-201", "pv": manual_pv, "sp": sp, "op": manual_op, "manual": True},
                {
                    "tag": "PC-101",
                    "pv": sat_pv,
                    "sp": sp,
                    "op": sat_op,
                    "followup_pv": followup_pv,
                    "followup_sp": sp,
                },
            ]
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["total_loops"] == 3
    assert body["actionable_count"] == 1
    assert body["manual_deferred_count"] == 1
    assert body["healthy_count"] == 1
    assert body["non_comparable_followup_count"] == 1
    assert body["loops"][0]["tag"] == "PC-101"
    assert body["loops"][0]["lpm"] == "saturated"
    assert body["loops"][0]["drift_comparability"]["comparable"] is False
