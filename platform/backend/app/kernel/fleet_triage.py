"""Automated Read-Only Fleet-to-Case Batch Triage & Shift-Handover Briefings."""
from __future__ import annotations

import hashlib
import json
from typing import Any
import numpy as np

from .drift_audit import audit_regime_drift
from .layer_a_diagnose import diagnose_lpm, screen_excitation

SEVERITY_RANK = {
    "saturated": 4,
    "valve_stiction": 3,
    "disturbance_coupled": 3,
    "oscillating_tuning": 2,
    "manual_mode": 1,
    "healthy": 0,
}

LIMIT_BY_LPM = {
    "saturated": "boundary_constraint",
    "valve_stiction": "boundary_constraint",
    "disturbance_coupled": "waiting_or_movement",
    "oscillating_tuning": "feedback_or_delay",
    "manual_mode": "incentive_or_proxy_gap",
    "healthy": "information",
}


def triage_fleet_batch(loops: list[dict[str, Any]]) -> dict[str, Any]:
    """Run LPM, excitation (sample_support), and optional follow-up drift comparability across a unit roster."""
    if not isinstance(loops, list) or not loops or len(loops) > 64:
        raise ValueError("Supply between 1 and 64 loops for batch triage")

    results = []
    seen_tags: set[str] = set()
    for item in loops:
        tag = str(item.get("tag", "")).strip()
        if not tag or tag in seen_tags:
            raise ValueError(f"Each loop requires a unique non-empty tag (conflict: '{tag}')")
        seen_tags.add(tag)

        pv = np.asarray(item["pv"], float)
        sp = np.asarray(item["sp"], float)
        op = np.asarray(item["op"], float)
        if pv.shape != sp.shape or pv.shape != op.shape or len(pv) < 8:
            raise ValueError(f"Loop {tag} requires at least 8 aligned pv, sp, op samples")

        manual = bool(item.get("manual", False))
        u_min = float(item.get("u_min", 0.0))
        u_max = float(item.get("u_max", 100.0))

        lpm = diagnose_lpm({"u": op, "y": pv, "manual": manual, "u_min": u_min, "u_max": u_max})
        excitation = screen_excitation(op, pv)
        mae = float(np.mean(np.abs(pv - sp)))

        drift = None
        if item.get("followup_pv") is not None and item.get("followup_sp") is not None:
            drift = audit_regime_drift(
                pv,
                sp,
                item["followup_pv"],
                item["followup_sp"],
                op if item.get("followup_op") is not None else None,
                item.get("followup_op"),
            )

        # Separate non-actionable (manual / low-excitation / healthy) from actionable offenders
        if manual:
            triage_bucket = "manual_deferred"
            first_check = "Confirm operator intent before evaluating automatic loop performance."
        elif lpm == "healthy":
            triage_bucket = "healthy"
            first_check = "No fault flagged; keep in routine monitoring."
        elif not excitation["sample_support"] and lpm == "oscillating_tuning":
            triage_bucket = "low_excitation_hold"
            first_check = "High closed-loop correlation or low excitation; do not retune without a planned step test."
        else:
            triage_bucket = "actionable_offender"
            first_check = {
                "saturated": "Verify actuator capacity, upstream constraint, or split-range headroom.",
                "valve_stiction": "Inspect measured valve travel vs. controller output for stick-slip deadband.",
                "disturbance_coupled": "Trace upstream disturbance timing before tuning this loop.",
                "oscillating_tuning": "Verify excitation and mode history, then review controller gain/reset.",
            }.get(lpm, "Review bounded historian window.")

        priority_score = round(SEVERITY_RANK.get(lpm, 0) * 10.0 + mae, 3)
        results.append({
            "tag": tag,
            "lpm": lpm,
            "fundamental_limit": LIMIT_BY_LPM.get(lpm, "information"),
            "excitation": excitation,
            "tracking_mae": round(mae, 4),
            "triage_bucket": triage_bucket,
            "priority_score": priority_score,
            "first_check": first_check,
            "drift_comparability": drift,
        })

    results.sort(key=lambda r: (-r["priority_score"], r["tag"]))
    return {
        "total_loops": len(results),
        "actionable_count": sum(1 for r in results if r["triage_bucket"] == "actionable_offender"),
        "manual_deferred_count": sum(1 for r in results if r["triage_bucket"] == "manual_deferred"),
        "low_excitation_hold_count": sum(1 for r in results if r["triage_bucket"] == "low_excitation_hold"),
        "healthy_count": sum(1 for r in results if r["triage_bucket"] == "healthy"),
        "non_comparable_followup_count": sum(
            1 for r in results if r["drift_comparability"] is not None and not r["drift_comparability"]["comparable"]
        ),
        "authority_boundary": "Read-only fleet triage. Draft recommendations require human engineering review.",
        "loops": results,
    }


def build_shift_handover_brief(
    loops: list[dict[str, Any]],
    shift_label: str = "Shift Handover",
    unit_name: str = "Plant Unit",
) -> dict[str, Any]:
    """Synthesize a deterministic, SHA-256 sealed shift-handover briefing from read-only fleet triage."""
    triage = triage_fleet_batch(loops)
    actionable = [r for r in triage["loops"] if r["triage_bucket"] == "actionable_offender"]
    holds = [r for r in triage["loops"] if r["triage_bucket"] == "low_excitation_hold"]
    manual_loops = [r for r in triage["loops"] if r["triage_bucket"] == "manual_deferred"]

    priority_queue = [
        {
            "rank": idx + 1,
            "tag": item["tag"],
            "diagnosis": item["lpm"],
            "fundamental_limit": item["fundamental_limit"],
            "priority_score": item["priority_score"],
            "tracking_mae": item["tracking_mae"],
            "first_check": item["first_check"],
        }
        for idx, item in enumerate(actionable)
    ]

    lines = [
        f"# Control OS Shift-Handover Brief — {unit_name.strip() or 'Plant Unit'} ({shift_label.strip() or 'Shift Handover'})",
        "",
        f"- **Authority Boundary:** Read-only decision support. Zero plant setpoints or actuator commands issued.",
        f"- **Fleet Summary:** {triage['total_loops']} loops scanned · {triage['actionable_count']} actionable · {triage['low_excitation_hold_count']} low-excitation hold · {triage['manual_deferred_count']} manual · {triage['healthy_count']} healthy",
        "",
        "## Priority Verification Queue",
    ]
    if priority_queue:
        for entry in priority_queue:
            lines.append(
                f"{entry['rank']}. **{entry['tag']}** (`{entry['diagnosis']}` · limit `{entry['fundamental_limit']}` · MAE `{entry['tracking_mae']}`) — {entry['first_check']}"
            )
    else:
        lines.append("- No actionable loop offenders flagged in this shift window.")

    if holds:
        lines.extend(["", "## Low-Excitation Holds (Do Not Retune Without Step Test)"])
        for item in holds:
            lines.append(f"- **{item['tag']}**: {item['first_check']}")

    if manual_loops:
        lines.extend(["", "## Manual-Mode Loops (Confirm Operator Intent)"])
        for item in manual_loops:
            lines.append(f"- **{item['tag']}**: {item['first_check']}")

    markdown = "\n".join(lines) + "\n"
    canonical_body = {
        "schema": "control-os.shift-handover.v1",
        "shift_label": shift_label.strip() or "Shift Handover",
        "unit_name": unit_name.strip() or "Plant Unit",
        "authority_boundary": "Strict read-only shift handover brief. Human operator remains sole decision authority.",
        "summary": {
            "total_loops": triage["total_loops"],
            "actionable_count": triage["actionable_count"],
            "low_excitation_hold_count": triage["low_excitation_hold_count"],
            "manual_deferred_count": triage["manual_deferred_count"],
            "healthy_count": triage["healthy_count"],
            "non_comparable_followup_count": triage["non_comparable_followup_count"],
        },
        "priority_queue": priority_queue,
        "markdown": markdown,
    }
    digest = hashlib.sha256(
        json.dumps(canonical_body, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    return {**canonical_body, "brief_sha256": digest}
