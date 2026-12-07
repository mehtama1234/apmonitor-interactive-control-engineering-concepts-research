"""Transactional SQLite Plant Case Vault with canonical SHA-256 verification and append-only audit log."""
from __future__ import annotations

import hashlib
import json
import math
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .auth import ActorIdentity

PLANT_CASE_SCHEMA = "control-os.plant-case.v1"


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def canonical_json(value: Any) -> str:
    """Match platform/frontend/src/lib/plantCase.ts canonical() serialization."""
    if value is None or isinstance(value, (str, bool)):
        return json.dumps(value, ensure_ascii=False)
    if isinstance(value, (int, float)):
        if not math.isfinite(value):
            raise ValueError("Plant Case bundle contains a non-finite number")
        return json.dumps(value)
    if isinstance(value, list):
        return "[" + ",".join(canonical_json(item) for item in value) + "]"
    if isinstance(value, dict):
        items = sorted(k for k, v in value.items() if v is not None)
        return "{" + ",".join(f"{json.dumps(k, ensure_ascii=False)}:{canonical_json(value[k])}" for k in items) + "}"
    raise ValueError("Plant Case bundle contains a value not representable as JSON")


def compute_bundle_sha256(bundle: dict[str, Any]) -> str:
    unsigned = {k: v for k, v in bundle.items() if k != "bundleSha256"}
    return hashlib.sha256(canonical_json(unsigned).encode("utf-8")).hexdigest()


def verify_bundle_integrity(bundle: dict[str, Any]) -> None:
    if not isinstance(bundle, dict):
        raise ValueError("Plant Case bundle must be a JSON object")
    if bundle.get("schema") != PLANT_CASE_SCHEMA:
        raise ValueError(f"Unsupported bundle schema; expected {PLANT_CASE_SCHEMA}")
    case_id = bundle.get("caseId")
    if not isinstance(case_id, str) or not case_id.strip():
        raise ValueError("Plant Case bundle requires a non-empty caseId")
    declared = bundle.get("bundleSha256")
    if not isinstance(declared, str) or len(declared) != 64:
        raise ValueError("Plant Case bundle requires a 64-character hex bundleSha256")
    computed = compute_bundle_sha256(bundle)
    if computed != declared.lower():
        raise ValueError("Plant Case bundle failed canonical SHA-256 verification")
    review = (bundle.get("record") or {}).get("review")
    if isinstance(review, dict) and review.get("shadow"):
        raise ValueError("Sealed shadow-evaluation records belong to their study protocol and cannot enter the operational vault")


def _extract_case_summary(bundle: dict[str, Any]) -> dict[str, Any]:
    review = (bundle.get("record") or {}).get("review") or {}
    baseline = review.get("baseline") or {}
    advice = review.get("advice") or {}
    action = review.get("action") or {}
    checks = review.get("checks") if isinstance(review.get("checks"), list) else []
    latest_check = checks[-1] if checks and isinstance(checks[-1], dict) else {}
    latest_outcome = latest_check.get("outcome") if isinstance(latest_check.get("outcome"), dict) else {}
    check_drift = ((latest_check.get("driftAudit") or {}).get("result") or {}) if isinstance(latest_check, dict) else {}

    workspaces = bundle.get("workspaces") or {}
    ws_tags: set[str] = set()
    evidence_classes: set[str] = set()
    drift_comparable: bool | str = "not_run"

    for ws_name in ("crossLoop", "drift", "safety", "economic"):
        ws = workspaces.get(ws_name) or {}
        if ws.get("status") == "not_run":
            continue
        res = ws.get("result") or {}
        history = res.get("history") if isinstance(res.get("history"), list) else []
        events = history if history else ([res] if isinstance(res, dict) and res else [])
        for ev in events:
            if not isinstance(ev, dict):
                continue
            for key in ("evidenceClass", "inputEvidenceClass"):
                val = ev.get(key)
                if isinstance(val, str) and val.strip():
                    evidence_classes.add(val.strip())
            payload = ev.get("result") if isinstance(ev.get("result"), dict) else ev
            if ws_name == "crossLoop":
                if isinstance(payload.get("lpm"), str):
                    ws_tags.add(f"lpm:{payload['lpm']}")
                exc = payload.get("excitation")
                if isinstance(exc, dict) and isinstance(exc.get("classification"), str):
                    ws_tags.add(f"excitation:{exc['classification']}")
                for link in payload.get("links") or []:
                    if isinstance(link, dict) and isinstance(link.get("relation"), str):
                        ws_tags.add(f"crossLoop:{link['relation']}")
            elif ws_name == "drift":
                if isinstance(payload.get("regimeStatus"), str):
                    ws_tags.add(f"drift:{payload['regimeStatus']}")
                if isinstance(payload.get("comparable"), bool):
                    drift_comparable = payload["comparable"]
            elif ws_name == "safety":
                if isinstance(payload.get("cbfInterventions"), (int, float)) and payload["cbfInterventions"] > 0:
                    ws_tags.add("safety:cbf_interventions")
            elif ws_name == "economic":
                if payload.get("unshieldedTrip") is True and payload.get("shieldedTrip") is False:
                    ws_tags.add("economic:trip_prevented")

    if isinstance(check_drift.get("comparable"), bool):
        drift_comparable = check_drift["comparable"]

    raw_status = str(latest_outcome.get("status") or "").strip()
    if raw_status == "Improved":
        outcome = "Inconclusive" if drift_comparable is False else "Improved"
    elif raw_status in {"Not improved", "Worse", "No improvement"}:
        outcome = "Not improved"
    elif raw_status == "Inconclusive":
        outcome = "Inconclusive"
    elif raw_status == "Pending":
        outcome = "Pending"
    else:
        outcome = "No follow-up"

    sources = bundle.get("sources") or []
    if not evidence_classes:
        evidence_classes.add("historical" if sources else "simulated")
    simulated_only = all(c == "simulated" for c in evidence_classes)

    return {
        "tag": str(review.get("tag") or baseline.get("tag") or "untagged").strip(),
        "unit": str(review.get("unit") or baseline.get("unit") or "unspecified").strip(),
        "first_check": str(advice.get("check") or advice.get("action") or advice.get("summary") or "unspecified").strip(),
        "action_summary": str(action.get("summary") or action.get("action") or "no action recorded").strip(),
        "owner": str(action.get("owner") or "unassigned").strip(),
        "outcome_status": outcome,
        "drift_comparable": drift_comparable,
        "evidence_classes": sorted(evidence_classes),
        "simulated_only": simulated_only,
        "workspace_tags": sorted(ws_tags),
    }


class PlantCaseVault:
    def __init__(self, db_path: str | Path | None = None):
        if db_path is None:
            env_path = os.getenv("CONTROL_OS_VAULT_DB", "").strip()
            db_path = env_path or "/tmp/control-os-case-vault.sqlite3"
        self.db_path = str(db_path)
        if self.db_path != ":memory:":
            Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(self.db_path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        if self.db_path != ":memory:":
            self._conn.execute("PRAGMA journal_mode=WAL;")
            self._conn.execute("PRAGMA synchronous=NORMAL;")
        self._conn.execute("PRAGMA foreign_keys=ON;")
        self._init_schema()

    def health_check(self) -> dict[str, Any]:
        row = self._conn.execute("SELECT COUNT(*) AS cnt FROM cases").fetchone()
        return {"ok": True, "storage": "sqlite", "cases": int(row["cnt"])}

    def _init_schema(self) -> None:
        with self._conn:
            self._conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS cases (
                    site_id TEXT NOT NULL,
                    case_id TEXT NOT NULL,
                    latest_sha256 TEXT NOT NULL,
                    revision_count INTEGER NOT NULL,
                    tag TEXT NOT NULL,
                    unit TEXT NOT NULL,
                    outcome_status TEXT NOT NULL,
                    drift_comparable TEXT NOT NULL,
                    simulated_only INTEGER NOT NULL,
                    withdrawn INTEGER NOT NULL DEFAULT 0,
                    workspace_tags_json TEXT NOT NULL,
                    evidence_classes_json TEXT NOT NULL,
                    first_check TEXT NOT NULL,
                    action_summary TEXT NOT NULL,
                    owner TEXT NOT NULL,
                    bundle_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (site_id, case_id)
                );

                CREATE TABLE IF NOT EXISTS case_revisions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    site_id TEXT NOT NULL,
                    case_id TEXT NOT NULL,
                    revision_number INTEGER NOT NULL,
                    parent_sha256 TEXT,
                    bundle_sha256 TEXT NOT NULL,
                    actor_id TEXT NOT NULL,
                    actor_role TEXT NOT NULL,
                    reason TEXT NOT NULL,
                    recorded_at TEXT NOT NULL,
                    bundle_json TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS audit_log (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    site_id TEXT NOT NULL,
                    case_id TEXT,
                    event_type TEXT NOT NULL,
                    actor_id TEXT NOT NULL,
                    actor_role TEXT NOT NULL,
                    detail_json TEXT NOT NULL,
                    recorded_at TEXT NOT NULL
                );
                """
            )

    def _log(self, site_id: str, case_id: str | None, event_type: str, actor: ActorIdentity, detail: dict[str, Any]) -> None:
        recorded_at = utc_now()
        self._conn.execute(
            "INSERT INTO audit_log (site_id, case_id, event_type, actor_id, actor_role, detail_json, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (site_id, case_id, event_type, actor.actor_id, actor.role, json.dumps(detail), recorded_at),
        )
        import logging
        logging.getLogger("control_os.audit").info(
            json.dumps({
                "schema": "control-os.audit-event.v1",
                "recorded_at": recorded_at,
                "site_id": site_id,
                "case_id": case_id,
                "event_type": event_type,
                "actor_id": actor.actor_id,
                "actor_role": actor.role,
                "detail": detail,
            }, sort_keys=True)
        )

    def create_case(self, bundle: dict[str, Any], actor: ActorIdentity, reason: str = "Initial case submission") -> dict[str, Any]:
        verify_bundle_integrity(bundle)
        case_id = bundle["caseId"].strip()
        bundle_sha = bundle["bundleSha256"].lower()
        summary = _extract_case_summary(bundle)
        now = utc_now()

        existing = self._conn.execute(
            "SELECT latest_sha256 FROM cases WHERE site_id = ? AND case_id = ?",
            (actor.site_id, case_id),
        ).fetchone()
        if existing is not None:
            with self._conn:
                self._log(actor.site_id, case_id, "create_conflict", actor, {"existing_sha256": existing["latest_sha256"]})
            raise FileExistsError(f"Case {case_id} already exists; append a revision instead")

        with self._conn:
            bundle_json = json.dumps(bundle)
            self._conn.execute(
                """
                INSERT INTO cases (
                    site_id, case_id, latest_sha256, revision_count, tag, unit, outcome_status,
                    drift_comparable, simulated_only, workspace_tags_json, evidence_classes_json,
                    first_check, action_summary, owner, bundle_json, created_at, updated_at
                ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    actor.site_id, case_id, bundle_sha, summary["tag"], summary["unit"],
                    summary["outcome_status"], str(summary["drift_comparable"]),
                    1 if summary["simulated_only"] else 0,
                    json.dumps(summary["workspace_tags"]), json.dumps(summary["evidence_classes"]),
                    summary["first_check"], summary["action_summary"], summary["owner"],
                    bundle_json, now, now,
                ),
            )
            self._conn.execute(
                """
                INSERT INTO case_revisions (
                    site_id, case_id, revision_number, parent_sha256, bundle_sha256,
                    actor_id, actor_role, reason, recorded_at, bundle_json
                ) VALUES (?, ?, 1, NULL, ?, ?, ?, ?, ?, ?)
                """,
                (actor.site_id, case_id, bundle_sha, actor.actor_id, actor.role, reason.strip() or "Initial case submission", now, bundle_json),
            )
            self._log(actor.site_id, case_id, "case_created", actor, {"bundle_sha256": bundle_sha, "reason": reason})

        return {
            "case_id": case_id,
            "site_id": actor.site_id,
            "revision_number": 1,
            "bundle_sha256": bundle_sha,
            "recorded_at": now,
            "actor_id": actor.actor_id,
            "actor_role": actor.role,
        }

    def append_revision(
        self,
        case_id: str,
        bundle: dict[str, Any],
        parent_sha256: str,
        actor: ActorIdentity,
        reason: str,
    ) -> dict[str, Any]:
        verify_bundle_integrity(bundle)
        if bundle["caseId"].strip() != case_id:
            raise ValueError("Bundle caseId does not match URL case_id")
        if not reason or not reason.strip():
            raise ValueError("Revision reason is required")
        bundle_sha = bundle["bundleSha256"].lower()
        summary = _extract_case_summary(bundle)
        now = utc_now()

        row = self._conn.execute(
            "SELECT latest_sha256, revision_count FROM cases WHERE site_id = ? AND case_id = ?",
            (actor.site_id, case_id),
        ).fetchone()
        if row is None:
            raise KeyError(f"Case {case_id} not found")
        if row["latest_sha256"].lower() != parent_sha256.strip().lower():
            with self._conn:
                self._log(
                    actor.site_id,
                    case_id,
                    "revision_conflict",
                    actor,
                    {"expected_parent": row["latest_sha256"], "supplied_parent": parent_sha256},
                )
            raise PermissionError(
                f"Optimistic concurrency conflict: latest revision is {row['latest_sha256']}, not {parent_sha256}"
            )

        with self._conn:
            next_rev = int(row["revision_count"]) + 1
            bundle_json = json.dumps(bundle)
            self._conn.execute(
                """
                UPDATE cases SET
                    latest_sha256 = ?, revision_count = ?, tag = ?, unit = ?, outcome_status = ?,
                    drift_comparable = ?, simulated_only = ?, workspace_tags_json = ?,
                    evidence_classes_json = ?, first_check = ?, action_summary = ?, owner = ?,
                    bundle_json = ?, updated_at = ?
                WHERE site_id = ? AND case_id = ?
                """,
                (
                    bundle_sha, next_rev, summary["tag"], summary["unit"], summary["outcome_status"],
                    str(summary["drift_comparable"]), 1 if summary["simulated_only"] else 0,
                    json.dumps(summary["workspace_tags"]), json.dumps(summary["evidence_classes"]),
                    summary["first_check"], summary["action_summary"], summary["owner"],
                    bundle_json, now, actor.site_id, case_id,
                ),
            )
            self._conn.execute(
                """
                INSERT INTO case_revisions (
                    site_id, case_id, revision_number, parent_sha256, bundle_sha256,
                    actor_id, actor_role, reason, recorded_at, bundle_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (actor.site_id, case_id, next_rev, parent_sha256.lower(), bundle_sha, actor.actor_id, actor.role, reason.strip(), now, bundle_json),
            )
            self._log(
                actor.site_id,
                case_id,
                "revision_appended",
                actor,
                {"revision_number": next_rev, "parent_sha256": parent_sha256.lower(), "bundle_sha256": bundle_sha, "reason": reason.strip()},
            )

        return {
            "case_id": case_id,
            "site_id": actor.site_id,
            "revision_number": next_rev,
            "parent_sha256": parent_sha256.lower(),
            "bundle_sha256": bundle_sha,
            "recorded_at": now,
            "actor_id": actor.actor_id,
            "actor_role": actor.role,
        }

    def withdraw_case(self, case_id: str, actor: ActorIdentity, reason: str) -> dict[str, Any]:
        if not reason or not reason.strip():
            raise ValueError("Withdrawal reason is required")
        row = self._conn.execute(
            "SELECT withdrawn, latest_sha256 FROM cases WHERE site_id = ? AND case_id = ?",
            (actor.site_id, case_id),
        ).fetchone()
        if row is None:
            raise KeyError(f"Case {case_id} not found")
        now = utc_now()
        with self._conn:
            self._conn.execute(
                "UPDATE cases SET withdrawn = 1, updated_at = ? WHERE site_id = ? AND case_id = ?",
                (now, actor.site_id, case_id),
            )
            self._log(
                actor.site_id,
                case_id,
                "case_withdrawn",
                actor,
                {"latest_sha256": row["latest_sha256"], "reason": reason.strip()},
            )
        return {
            "case_id": case_id,
            "site_id": actor.site_id,
            "withdrawn": True,
            "recorded_at": now,
            "actor_id": actor.actor_id,
            "actor_role": actor.role,
        }

    def list_cases(self, actor: ActorIdentity) -> dict[str, Any]:
        rows = self._conn.execute(
            """
            SELECT case_id, latest_sha256, revision_count, tag, unit, outcome_status,
                   drift_comparable, simulated_only, withdrawn, workspace_tags_json, evidence_classes_json,
                   first_check, action_summary, owner, created_at, updated_at
            FROM cases WHERE site_id = ? ORDER BY updated_at DESC, case_id ASC
            """,
            (actor.site_id,),
        ).fetchall()
        items = [
            {
                "case_id": r["case_id"],
                "latest_sha256": r["latest_sha256"],
                "revision_count": r["revision_count"],
                "tag": r["tag"],
                "unit": r["unit"],
                "outcome_status": r["outcome_status"],
                "drift_comparable": True if r["drift_comparable"] == "True" else (False if r["drift_comparable"] == "False" else "not_run"),
                "simulated_only": bool(r["simulated_only"]),
                "withdrawn": bool(r["withdrawn"]),
                "workspace_tags": json.loads(r["workspace_tags_json"]),
                "evidence_classes": json.loads(r["evidence_classes_json"]),
                "first_check": r["first_check"],
                "action_summary": r["action_summary"],
                "owner": r["owner"],
                "created_at": r["created_at"],
                "updated_at": r["updated_at"],
            }
            for r in rows
        ]
        return {
            "site_id": actor.site_id,
            "total_cases": len(items),
            "withdrawn_cases": sum(1 for item in items if item["withdrawn"]),
            "cases": items,
        }

    def get_case(self, case_id: str, actor: ActorIdentity) -> dict[str, Any]:
        row = self._conn.execute(
            "SELECT * FROM cases WHERE site_id = ? AND case_id = ?",
            (actor.site_id, case_id),
        ).fetchone()
        if row is None:
            raise KeyError(f"Case {case_id} not found")
        revs = self._conn.execute(
            """
            SELECT revision_number, parent_sha256, bundle_sha256, actor_id, actor_role, reason, recorded_at
            FROM case_revisions WHERE site_id = ? AND case_id = ? ORDER BY revision_number ASC
            """,
            (actor.site_id, case_id),
        ).fetchall()
        return {
            "site_id": actor.site_id,
            "case_id": case_id,
            "latest_sha256": row["latest_sha256"],
            "revision_count": row["revision_count"],
            "bundle": json.loads(row["bundle_json"]),
            "revisions": [dict(r) for r in revs],
        }

    def get_audit_log(self, case_id: str, actor: ActorIdentity) -> dict[str, Any]:
        rows = self._conn.execute(
            """
            SELECT id, event_type, actor_id, actor_role, detail_json, recorded_at
            FROM audit_log WHERE site_id = ? AND case_id = ? ORDER BY id ASC
            """,
            (actor.site_id, case_id),
        ).fetchall()
        return {
            "site_id": actor.site_id,
            "case_id": case_id,
            "events": [
                {
                    "id": r["id"],
                    "event_type": r["event_type"],
                    "actor_id": r["actor_id"],
                    "actor_role": r["actor_role"],
                    "detail": json.loads(r["detail_json"]),
                    "recorded_at": r["recorded_at"],
                }
                for r in rows
            ],
        }

    def query_memory(
        self,
        actor: ActorIdentity,
        tag: str = "",
        text: str = "",
        signature: str = "",
        exclude_simulated_only: bool = True,
    ) -> dict[str, Any]:
        listing = self.list_cases(actor)["cases"]
        active_listing = [item for item in listing if not item.get("withdrawn")]
        withdrawn_excluded = len(listing) - len(active_listing)
        tag_needle = tag.strip().lower()
        tokens = [t for t in text.strip().lower().replace(",", " ").split() if len(t) >= 2]
        sig = signature.strip()
        has_filters = bool(tag_needle or tokens or sig)

        matches = []
        for item in active_listing:
            if exclude_simulated_only and item["simulated_only"]:
                continue
            score = 0
            matched_on = []
            if tag_needle:
                if item["tag"].lower() == tag_needle:
                    score += 4
                    matched_on.append(f"exact tag ({item['tag']})")
                elif tag_needle in item["tag"].lower():
                    score += 2
                    matched_on.append(f"partial tag ({item['tag']})")
            if sig and sig in item["workspace_tags"]:
                score += 3
                matched_on.append(f"signature ({sig})")
            if tokens:
                hay = " ".join([item["tag"], item["unit"], item["first_check"], item["action_summary"], *item["workspace_tags"]]).lower()
                hits = [tok for tok in tokens if tok in hay]
                if hits:
                    score += len(hits)
                    matched_on.append(f"terms ({', '.join(hits)})")
            if not has_filters or score > 0:
                matches.append({"entry": item, "score": score if has_filters else 1, "matched_on": matched_on or ["all indexed cases"]})

        matches.sort(key=lambda m: (-m["score"], m["entry"]["case_id"]))
        supporting = [m for m in matches if m["entry"]["outcome_status"] == "Improved" and m["entry"]["drift_comparable"] is not False]
        counterexamples = [
            m for m in matches
            if m["entry"]["outcome_status"] in {"Not improved", "Inconclusive"} or m["entry"]["drift_comparable"] is False
        ]
        unresolved = [m for m in matches if m["entry"]["outcome_status"] in {"Pending", "No follow-up"}]
        non_sim = [m for m in matches if not m["entry"]["simulated_only"]]

        abstain = False
        reason = None
        if not matches:
            abstain = True
            reason = "No reviewed Plant Cases match this query."
        elif not non_sim:
            abstain = True
            reason = "All matching cases are simulated-only; do not treat synthetic replays as plant operating precedent."
        elif len(non_sim) < 2:
            abstain = True
            reason = f"Low sample support ({len(non_sim)} non-simulated case); abstain until at least 2 comparable reviewed cases exist."
        elif not supporting or len(counterexamples) >= len(supporting):
            abstain = True
            reason = f"Conflicting or inconclusive precedent ({len(supporting)} comparable improved vs. {len(counterexamples)} counterexample/non-comparable cases)."

        with self._conn:
            self._log(
                actor.site_id,
                None,
                "memory_queried",
                actor,
                {"tag": tag, "signature": signature, "candidates": len(matches), "abstain": abstain},
            )

        return {
            "site_id": actor.site_id,
            "total_indexed": len(active_listing),
            "withdrawn_excluded": withdrawn_excluded,
            "total_candidates": len(matches),
            "supporting_cases": supporting,
            "counterexamples": counterexamples,
            "unresolved_cases": unresolved,
            "abstain": abstain,
            "abstention_reason": reason,
            "authority_boundary": "Site-scoped read-only reliability memory. Retrieved cases and counterexamples inform human review only.",
        }
