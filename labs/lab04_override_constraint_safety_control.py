"""Lab 04: Override Selector Control & External Reset Feedback for Safety Limits."""
from __future__ import annotations


def _run_override(external_reset: bool, restriction_magnitude=0.55, trace=None, safety_limit=80.0, channels=None) -> dict:
    # Shared valve u (0..100) drives throughput y1 while pressure y2 must stay <= 80.0 (safety limit)
    # Normal loop wants y1_sp = 62 (safe while t < 15s: y2 ~ 62 << 76); at t=15s a restriction spikes y2
    dt = 0.1
    y1 = 62.0
    y2 = 62.0
    i_prod = 62.0
    i_safe = 62.0

    max_pressure = 0.0
    violation_time = 0.0
    handoff_delay = None

    for k in range(400):
        t = k * dt
        restrict = restriction_magnitude if t >= 15.0 else 0.0

        e_prod = 62.0 - y1
        e_safe = safety_limit - 4.0 - y2  # positive (+14) while safe for 15s -> winds up i_safe if no external reset!

        u_prod = 1.2 * e_prod + i_prod
        u_safe = 2.5 * e_safe + i_safe

        # Low-select gate enforces safety
        u_sel = max(0.0, min(100.0, min(u_prod, u_safe)))

        if t >= 15.0 and handoff_delay is None and u_safe < u_prod:
            handoff_delay = round(t - 15.0, 2)

        if channels is not None:
            channels.setdefault("u_nom", []).append(u_prod)
            channels.setdefault("u_safe", []).append(u_sel)
            channels.setdefault("integrator", []).append(i_safe)

        # Integral updates: with external reset feedback, idle loop tracks u_sel
        if external_reset:
            i_prod += dt * ((1.2 / 6.0) * e_prod + 1.5 * (u_sel - u_prod))
            i_safe += dt * ((2.5 / 4.0) * e_safe + 1.5 * (u_sel - u_safe))
        else:
            i_prod += dt * (1.2 / 6.0) * e_prod
            i_safe += dt * (2.5 / 4.0) * e_safe

        y1 += dt * (-y1 + u_sel) / 5.0
        y2 += dt * (-y2 + (1.0 + restrict) * u_sel) / 3.5

        max_pressure = max(max_pressure, y2)
        if trace is not None:
            trace.append(y2)
        if y2 > safety_limit:
            violation_time += dt

    return {
        "max_pressure": round(max_pressure, 3),
        "violation_seconds": round(violation_time, 2),
        "handoff_delay_s": handoff_delay if handoff_delay is not None else -1.0,
    }


def simulate() -> dict:
    return run_experiment()


def run_experiment(restriction_magnitude=0.55, traces=None, safety_limit=80.0, external_reset=True) -> dict:
    traces = traces or {}
    no_reset = _run_override(external_reset=False, restriction_magnitude=restriction_magnitude, trace=traces.get("naive"), safety_limit=safety_limit)
    with_reset = _run_override(external_reset=external_reset, restriction_magnitude=restriction_magnitude, trace=traces.get("control_os"), safety_limit=safety_limit, channels=traces if traces else None)
    return {
        "lab_id": "lab04_override_constraint_safety_control",
        "topic": "Override, Split-Range & Safety Constraint Control (Vol 4)",
        "fundamental_limit": "boundary_constraint",
        "metrics": {
            "safety_limit": safety_limit,
            "no_reset_max_pressure": no_reset["max_pressure"],
            "with_reset_max_pressure": with_reset["max_pressure"],
            "no_reset_violation_seconds": no_reset["violation_seconds"],
            "with_reset_violation_seconds": with_reset["violation_seconds"],
            "no_reset_handoff_delay_s": no_reset["handoff_delay_s"],
            "with_reset_handoff_delay_s": with_reset["handoff_delay_s"],
        },
        "takeaway": (
            f"Without external reset feedback, idle override windup delays takeover by "
            f"{no_reset['handoff_delay_s']}s and breaches the 80.0 safety limit (peak {no_reset['max_pressure']}); "
            f"with external reset tracking, handoff takes {with_reset['handoff_delay_s']}s with "
            f"{with_reset['violation_seconds']}s violation (peak {with_reset['max_pressure']})."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
