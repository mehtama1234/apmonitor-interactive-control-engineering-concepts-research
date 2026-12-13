"""Tests for deterministic SHA-256 Shift-Handover Briefs and Site-Scoped Compliance Audit Export."""
from __future__ import annotations

from pathlib import Path
from fastapi.testclient import TestClient

from app.main import app
from app.routers import cases as cases_router
from app.vault.auth import issue_actor_token
from app.vault.store import PlantCaseVault


def _sample_loops():
    # Saturated loop + healthy loop + manual loop
    return [
        {
            "tag": "PIC-401",
            "pv": [50.0, 52.0, 55.0, 58.0, 61.0, 63.0, 65.0, 66.0, 67.0, 68.0],
            "sp": [50.0] * 10,
            "op": [100.0] * 10,
            "manual": False,
        },
        {
            "tag": "FIC-102",
            "pv": [49.9, 50.1, 50.0, 50.0, 49.95, 50.05, 50.0, 50.0, 49.98, 50.02],
            "sp": [50.0] * 10,
            "op": [45.0, 45.2, 45.1, 45.0, 45.05, 44.95, 45.0, 45.0, 45.02, 44.98],
            "manual": False,
        },
        {
            "tag": "LIC-205",
            "pv": [60.0] * 10,
            "sp": [55.0] * 10,
            "op": [42.0] * 10,
            "manual": True,
        },
    ]


def test_shift_handover_brief_is_deterministic_and_sha256_sealed():
    client = TestClient(app)
    req = {
        "shift_label": "Night-to-Day Handover",
        "unit_name": "Hydrocracker Unit 4",
        "loops": _sample_loops(),
    }
    r1 = client.post("/api/v1/ingest/shift-handover", json=req)
    r2 = client.post("/api/v1/ingest/shift-handover", json=req)
    assert r1.status_code == 200
    assert r2.status_code == 200

    b1 = r1.json()
    b2 = r2.json()
    assert b1["schema"] == "control-os.shift-handover.v1"
    assert b1["brief_sha256"] == b2["brief_sha256"]
    assert len(b1["brief_sha256"]) == 64
    assert "read-only" in b1["authority_boundary"].lower()
    assert b1["summary"]["total_loops"] == 3
    assert b1["summary"]["actionable_count"] >= 1
    assert b1["summary"]["manual_deferred_count"] == 1
    assert b1["priority_queue"][0]["tag"] == "PIC-401"
    assert b1["priority_queue"][0]["fundamental_limit"] == "boundary_constraint"
    assert "Hydrocracker Unit 4" in b1["markdown"]
    assert "PIC-401" in b1["markdown"]


def test_site_compliance_audit_export_enforces_auth_and_site_isolation(tmp_path: Path):
    vault = PlantCaseVault(db_path=tmp_path / "vault.sqlite")
    previous_vault = cases_router._default_vault
    cases_router.set_vault_for_testing(vault)
    try:
        client = TestClient(app)
        # Unauthenticated request must be rejected
        unauth = client.get("/api/v1/cases/audit/export")
        assert unauth.status_code == 401

        auditor_token = issue_actor_token("auditor-1", "read_only_auditor", site_id="site-alpha")
        resp = client.get(
            "/api/v1/cases/audit/export",
            headers={"Authorization": f"Bearer {auditor_token}"},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["schema"] == "control-os.vault-compliance-export.v1"
        assert body["site_id"] == "site-alpha"
        assert body["exported_by"] == "auditor-1"
        assert body["actor_role"] == "read_only_auditor"
        assert body["counts"]["total_cases"] == 0
        assert len(body["export_sha256"]) == 64

        # Second call produces identical deterministic digest when vault state is unchanged
        resp2 = client.get(
            "/api/v1/cases/audit/export",
            headers={"Authorization": f"Bearer {auditor_token}"},
        )
        assert resp2.status_code == 200
        assert resp2.json()["export_sha256"] == body["export_sha256"]
    finally:
        cases_router._default_vault = previous_vault
