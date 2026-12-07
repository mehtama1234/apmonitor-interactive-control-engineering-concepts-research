import sys
from pathlib import Path
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.main import app
from app.routers.cases import set_vault_for_testing
from app.vault.auth import issue_actor_token
from app.vault.store import PlantCaseVault, compute_bundle_sha256


def _signed_bundle(
    case_id: str,
    tag: str = "LC-102",
    outcome: str = "Improved",
    drift_comparable: bool = True,
    shadow: bool = False,
    action_summary: str = "Serviced control valve positioner",
):
    body = {
        "schema": "control-os.plant-case.v1",
        "caseId": case_id,
        "createdAt": "2026-12-07T12:00:00Z",
        "sources": [{"id": "baseline", "name": f"{tag}.csv", "sha256": "a" * 64}],
        "record": {
            "review": {
                "id": case_id,
                "tag": tag,
                "unit": "Unit-1",
                **({"shadow": {"independent": {"firstCheck": "check valve"}}} if shadow else {}),
                "advice": {"check": "Inspect measured valve travel"},
                "action": {"summary": action_summary, "owner": "Maintenance"},
                "checks": [
                    {
                        "outcome": {"status": outcome},
                        "driftAudit": {"result": {"comparable": drift_comparable}},
                    }
                ],
            }
        },
        "workspaces": {
            "crossLoop": {
                "status": "completed",
                "result": {
                    "history": [
                        {
                            "evidenceClass": "historical",
                            "inputEvidenceClass": "historical",
                            "result": {"lpm": "valve_stiction"},
                        }
                    ]
                },
            },
            "drift": {"status": "not_run"},
            "safety": {"status": "not_run"},
            "economic": {"status": "not_run"},
        },
    }
    body["bundleSha256"] = compute_bundle_sha256(body)
    return body


def test_case_vault_rbac_integrity_concurrency_audit_and_memory():
    set_vault_for_testing(PlantCaseVault(":memory:"))
    client = TestClient(app)

    eng_token = issue_actor_token("eng-1", "controls_engineer", site_id="site-alpha")
    auditor_token = issue_actor_token("aud-1", "read_only_auditor", site_id="site-alpha")
    other_site_token = issue_actor_token("eng-2", "controls_engineer", site_id="site-beta")

    eng_headers = {"Authorization": f"Bearer {eng_token}"}
    aud_headers = {"Authorization": f"Bearer {auditor_token}"}
    beta_headers = {"Authorization": f"Bearer {other_site_token}"}

    b1 = _signed_bundle("case-1", tag="LC-102", outcome="Improved")

    # 1. Unauthenticated rejected (401)
    assert client.post("/api/v1/cases", json={"bundle": b1}).status_code == 401
    # 2. Read-only auditor cannot write (403)
    assert client.post("/api/v1/cases", json={"bundle": b1}, headers=aud_headers).status_code == 403
    # 3. Tampered digest rejected (422)
    tampered = {**b1, "bundleSha256": "0" * 64}
    assert client.post("/api/v1/cases", json={"bundle": tampered}, headers=eng_headers).status_code == 422
    # 4. Sealed shadow case rejected (422)
    shadow_case = _signed_bundle("case-shadow", shadow=True)
    assert client.post("/api/v1/cases", json={"bundle": shadow_case}, headers=eng_headers).status_code == 422

    # 5. Valid create succeeds (201)
    created = client.post("/api/v1/cases", json={"bundle": b1, "reason": "Initial shift review"}, headers=eng_headers)
    assert created.status_code == 201
    rev1_sha = created.json()["bundle_sha256"]

    # 6. Site isolation: site-beta sees 0 cases
    assert client.get("/api/v1/cases", headers=beta_headers).json()["total_cases"] == 0
    assert client.get("/api/v1/cases", headers=aud_headers).json()["total_cases"] == 1

    # 7. Optimistic concurrency: stale parent_sha256 returns 409
    b1_rev2 = _signed_bundle("case-1", tag="LC-102", outcome="Improved", action_summary="Replaced valve stem + verified")
    stale = client.post(
        "/api/v1/cases/case-1/revisions",
        json={"bundle": b1_rev2, "parent_sha256": "f" * 64, "reason": "Stale edit"},
        headers=eng_headers,
    )
    assert stale.status_code == 409

    # 8. Valid revision append succeeds (201) and audit log captures all events
    updated = client.post(
        "/api/v1/cases/case-1/revisions",
        json={"bundle": b1_rev2, "parent_sha256": rev1_sha, "reason": "Added post-maintenance follow-up"},
        headers=eng_headers,
    )
    assert updated.status_code == 201
    assert updated.json()["revision_number"] == 2

    audit = client.get("/api/v1/cases/case-1/audit-log", headers=aud_headers).json()
    event_types = [e["event_type"] for e in audit["events"]]
    assert event_types == ["case_created", "revision_conflict", "revision_appended"]

    # 9. Site-scoped Reliability Memory: single case abstains -> add 2nd improved + 1 non-comparable counterexample
    mem1 = client.get("/api/v1/cases/memory/query?tag=LC-102", headers=aud_headers).json()
    assert mem1["abstain"] is True

    b2 = _signed_bundle("case-2", tag="LC-102", outcome="Improved")
    b3 = _signed_bundle("case-3", tag="LC-102", outcome="Improved", drift_comparable=False, action_summary="Retuned during load shift")
    assert client.post("/api/v1/cases", json={"bundle": b2}, headers=eng_headers).status_code == 201
    assert client.post("/api/v1/cases", json={"bundle": b3}, headers=eng_headers).status_code == 201

    mem2 = client.get("/api/v1/cases/memory/query?tag=LC-102&signature=lpm:valve_stiction", headers=aud_headers).json()
    assert mem2["abstain"] is False
    assert len(mem2["supporting_cases"]) == 2
    assert len(mem2["counterexamples"]) == 1
    assert mem2["counterexamples"][0]["entry"]["case_id"] == "case-3"

    # 10. Auditable withdrawal removes case from memory precedent while preserving audit trail
    wd = client.post(
        "/api/v1/cases/case-2/withdraw",
        json={"reason": "Sensor calibration fault discovered during post-audit"},
        headers=eng_headers,
    )
    assert wd.status_code == 200
    assert wd.json()["withdrawn"] is True
    mem3 = client.get("/api/v1/cases/memory/query?tag=LC-102&signature=lpm:valve_stiction", headers=aud_headers).json()
    assert mem3["withdrawn_excluded"] == 1
    assert mem3["abstain"] is True
    assert client.get("/api/v1/cases/case-2/audit-log", headers=aud_headers).json()["events"][-1]["event_type"] == "case_withdrawn"
