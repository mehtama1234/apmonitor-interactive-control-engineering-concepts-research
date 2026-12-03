import math
import sys
from pathlib import Path
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.kernel.drift_audit import audit_regime_drift
from app.main import app


def test_drift_audit_detects_regime_shift_and_gates_vm():
    b_pv = [50.0 + 1.2 * math.sin(0.3 * t) for t in range(40)]
    b_sp = [50.0] * 40
    # Shifted load (+8.0) and doubled spread -> should trigger Mahalanobis >= 3.0
    c_pv = [58.0 + 2.5 * math.sin(0.3 * t) for t in range(40)]
    c_sp = [50.0] * 40

    client = TestClient(app)
    resp = client.post("/api/v1/diagnose/drift", json={
        "baseline_pv": b_pv,
        "baseline_sp": b_sp,
        "current_pv": c_pv,
        "current_sp": c_sp,
    })
    assert resp.status_code == 200
    body = resp.json()
    assert body["mahalanobis_distance"] >= 3.0
    assert body["regime_status"] == "regime_drift_hold_adaptation"
    assert body["comparable"] is False
    assert "HOLD" in body["vm_gate"]


def test_drift_audit_flags_low_excitation_sample_support():
    b_pv = [50.0 + 1.5 * math.sin(0.3 * t) for t in range(32)]
    b_sp = [50.0] * 32
    c_pv = [50.0] * 32
    c_sp = [50.0] * 32
    res = audit_regime_drift(b_pv, b_sp, c_pv, c_sp)
    assert res["regime_status"] == "low_excitation_unidentifiable"
    assert res["comparable"] is False


def test_drift_audit_rejects_short_or_flat_baseline():
    client = TestClient(app)
    resp = client.post("/api/v1/diagnose/drift", json={
        "baseline_pv": [50.0] * 8,
        "baseline_sp": [50.0] * 8,
        "current_pv": [50.0] * 8,
        "current_sp": [50.0] * 8,
    })
    assert resp.status_code == 422
