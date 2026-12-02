"""Lab 06: 2x2 Multivariable RGA Pairing & Plantwide Recycle Snowball Effect."""
from __future__ import annotations


def _compute_rga_2x2(g11: float, g12: float, g21: float, g22: float) -> float:
    det = g11 * g22 - g12 * g21
    return (g11 * g22) / det


def _run_2x2(swap_pairing: bool, trace=None) -> dict:
    # 2x2 plant where off-diagonal gains dominate -> diagonal RGA is negative!
    # G = [[1.0, 2.0], [2.0, 1.0]] -> det = -3.0, lambda_11 = -1/3 < 0, lambda_12 = +4/3 > 0
    g11, g12, g21, g22 = 1.0, 2.0, 2.0, 1.0
    dt = 0.05
    y1 = y2 = 0.0
    i1 = i2 = 0.0
    sp1, sp2 = 1.0, 0.0
    max_err = 0.0

    for _ in range(400):
        e1 = sp1 - y1
        e2 = sp2 - y2
        if not swap_pairing:
            # Diagonal pairing (negative RGA = -0.333): u1 -> y1, u2 -> y2
            u1 = max(-10.0, min(10.0, 0.8 * e1 + i1))
            u2 = max(-10.0, min(10.0, 0.8 * e2 + i2))
            i1 += dt * 0.6 * e1
            i2 += dt * 0.6 * e2
        else:
            # Off-diagonal pairing (positive RGA = +1.333): u2 -> y1, u1 -> y2
            u2 = max(-10.0, min(10.0, 0.4 * e1 + i1))
            u1 = max(-10.0, min(10.0, 0.4 * e2 + i2))
            i1 += dt * 0.3 * e1
            i2 += dt * 0.3 * e2

        y1 += dt * (-y1 + g11 * u1 + g12 * u2) / 2.0
        y2 += dt * (-y2 + g21 * u1 + g22 * u2) / 2.0
        max_err = max(max_err, abs(sp1 - y1), abs(sp2 - y2))
        if trace is not None:
            trace.append(abs(sp1-y1) + abs(sp2-y2))

    final_err = abs(sp1 - y1) + abs(sp2 - y2)
    return {"final_total_error": round(final_err, 4), "max_error": round(max_err, 4)}


def simulate() -> dict:
    return run_experiment()


def run_experiment(feed_step_pct=15, traces=None) -> dict:
    traces = traces or {}
    lam11 = _compute_rga_2x2(1.0, 2.0, 2.0, 1.0)
    lam12 = 1.0 - lam11
    bad_pair = _run_2x2(swap_pairing=False, trace=traces.get("naive"))
    good_pair = _run_2x2(swap_pairing=True, trace=traces.get("control_os"))

    # Recycle snowball demonstration: single-pass conversion x = 0.2 -> recycle R = F * (1-x)/x = 4*F
    # A 15% fresh-feed increase with fixed fresh feed (uncontrolled recycle) amplifies recycle flow by 4x delta_F
    f0 = 10.0
    conv = 0.2
    r0 = f0 * (1.0 - conv) / conv  # 40.0
    df = f0 * feed_step_pct / 100  # +15% fresh feed
    # If reactor holdup is fixed and conversion drops slightly to 0.17 under higher throughput:
    r_snowball = (f0 + df) * (1.0 - 0.17) / 0.17
    snowball_pct = (r_snowball - r0) / r0 * 100.0

    return {
        "lab_id": "lab06_multivariable_coupling_plantwide_control",
        "topic": "Multivariable RGA Pairing & Plantwide Recycle Snowball (Vol 6)",
        "fundamental_limit": "waiting_or_movement",
        "metrics": {
            "rga_lambda_11_diagonal": round(lam11, 4),
            "rga_lambda_12_offdiag": round(lam12, 4),
            "negative_rga_final_error": bad_pair["final_total_error"],
            "positive_rga_final_error": good_pair["final_total_error"],
            "fresh_feed_step_pct": feed_step_pct,
            "recycle_snowball_surge_pct": round(snowball_pct, 2),
        },
        "takeaway": (
            f"Pairing on negative RGA ({lam11:.2f}) leaves the 2x2 plant divergent (final error "
            f"{bad_pair['final_total_error']}), whereas positive RGA pairing ({lam12:.2f}) converges cleanly "
            f"(error {good_pair['final_total_error']}); meanwhile a +15% feed bump triggers a +{snowball_pct:.1f}% recycle surge."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
