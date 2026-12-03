import math
import sys
from pathlib import Path
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.kernel.layer_a_diagnose import analyze_cross_loop_lead_lag
from app.main import app


def test_cross_loop_upstream_vs_zero_lag_ambiguity():
    pt = [50.0 + (4.0 * math.sin(0.18 * (t - 20)) if 20 <= t <= 95 else 0.0) for t in range(120)]
    lc_pv = [60.0 + (0.75 * (pt[t - 3] - 50.0) if t >= 3 else 0.0) for t in range(120)]
    res = analyze_cross_loop_lead_lag({
        "PT-101": {"pv": pt, "sp": [50.0] * 120},
        "LC-102": {"pv": lc_pv, "sp": [60.0] * 120},
    })
    assert res["loop_count"] == 2
    assert any(
        l["source"] == "PT-101" and l["target"] == "LC-102"
        and l["relation"] == "upstream_source" and l["lead_samples"] == 3
        for l in res["links"]
    )

    # Zero-lag common cycle must abstain from naming upstream direction
    w = [math.sin(2 * math.pi * t / 30) for t in range(120)]
    amb = analyze_cross_loop_lead_lag({
        "A1": {"pv": [50 + x for x in w], "sp": [50.0] * 120},
        "B1": {"pv": [80 - 2 * x for x in w], "sp": [80.0] * 120},
    })
    assert any(l["relation"] == "ambiguous_common_cycle" and l["lead_samples"] == 0 for l in amb["links"])


def test_cross_loop_api_endpoint():
    client = TestClient(app)
    pt = [50.0 + (4.0 * math.sin(0.18 * (t - 20)) if 20 <= t <= 95 else 0.0) for t in range(80)]
    lc = [60.0 + (0.75 * (pt[t - 2] - 50.0) if t >= 2 else 0.0) for t in range(80)]
    resp = client.post("/api/v1/diagnose/cross-loop", json={
        "loops": {
            "PT-101": {"pv": pt, "sp": [50.0] * 80},
            "LC-102": {"pv": lc, "sp": [60.0] * 80},
        },
        "max_lag": 8,
    })
    assert resp.status_code == 200
    body = resp.json()
    assert any(l["source"] == "PT-101" and l["lead_samples"] == 2 for l in body["links"])
