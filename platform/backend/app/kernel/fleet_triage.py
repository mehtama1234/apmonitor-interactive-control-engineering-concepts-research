"""Automated Read-Only Fleet-to-Case Batch Triage & Comparability Watch."""
from __future__ import annotations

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
