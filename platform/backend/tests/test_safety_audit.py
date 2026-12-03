import math
import sys
from pathlib import Path
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.main import app


def test_safety_shield_cuts_violations_and_prevents_override_windup():
    # 60-sample pressure surge crossing 80.0 ceiling
    sp = [70.0] * 60
    pv = [
        70.0 + (26.0 * math.sin(math.pi * (t - 10) / 28.0) if 10 <= t <= 38 else 0.0)
        for t in range(60)
    ]
    client = TestClient(app)
    resp = client.post("/api/v1/diagnose/safety-shield", json={
        "pv": pv,
        "sp": sp,
        "safety_hi": 80.0,
        "tau": 4.0,
        "alpha": 0.5,
    })
    assert resp.status_code == 200
    body = resp.json()
    assert body["naive_violations"] > 0
    assert body["control_os_violations"] < body["naive_violations"]
    assert body["control_os_max_pv"] < body["naive_max_pv"]
    assert body["cbf_interventions"] > 0
    assert body["control_os_peak_integrator"] < body["no_reset_peak_integrator"]
    assert any(abs(a - b) > 1e-3 for a, b in zip(body["u_nom"], body["u_safe"]))


def test_safety_shield_rejects_ceiling_below_setpoint():
    client = TestClient(app)
    resp = client.post("/api/v1/diagnose/safety-shield", json={
        "pv": [70.0] * 30,
        "sp": [70.0] * 30,
        "safety_hi": 65.0,
    })
    assert resp.status_code == 422
