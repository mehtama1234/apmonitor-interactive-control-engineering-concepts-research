import math
import sys
from pathlib import Path
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.kernel.remediation import counterfactual_feedforward_replay
from app.main import app


def test_counterfactual_reduces_iae_and_respects_cbf_shield():
    pt = [50.0 + (4.0 * math.sin(0.18 * (t - 20)) if 20 <= t <= 95 else 0.0) for t in range(120)]
    lc = [60.0 + (0.75 * (pt[t - 3] - 50.0) if t >= 3 else 0.0) for t in range(120)]
    sp = [60.0] * 120
    res = counterfactual_feedforward_replay(pt, lc, sp, lead_samples=3, safety_hi=61.0)
    assert res["iae_reduction_pct"] > 50.0
    assert res["iae_control_os"] < res["iae_naive"]
    assert res["cbf_interventions"] >= 0
    assert len(res["u_nom"]) == 120 and len(res["u_safe"]) == 120


def test_counterfactual_rejects_flat_upstream_sample_support():
    client = TestClient(app)
    resp = client.post("/api/v1/diagnose/counterfactual", json={
        "upstream_pv": [50.0] * 40,
        "downstream_pv": [60.0] * 40,
        "downstream_sp": [60.0] * 40,
        "lead_samples": 2,
    })
    assert resp.status_code == 422


def test_counterfactual_http_endpoint_returns_cbf_and_trajectory():
    client = TestClient(app)
    pt = [50.0 + (4.0 * math.sin(0.18 * (t - 20)) if 20 <= t <= 95 else 0.0) for t in range(120)]
    lc = [60.0 + (0.75 * (pt[t - 3] - 50.0) if t >= 3 else 0.0) for t in range(120)]
    sp = [60.0] * 120
    resp = client.post("/api/v1/diagnose/counterfactual", json={
        "upstream_pv": pt,
        "downstream_pv": lc,
        "downstream_sp": sp,
        "lead_samples": 3,
        "safety_hi": 60.05,
    })
    assert resp.status_code == 200
    body = resp.json()
    assert body["iae_reduction_pct"] > 50.0
    assert body["cbf_interventions"] > 0
    assert max(body["control_os_y"]) <= 60.2
    assert len(body["naive_y"]) == 120 and len(body["control_os_y"]) == 120
