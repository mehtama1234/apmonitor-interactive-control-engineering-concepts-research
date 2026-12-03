"""Lab 03: Feedforward + Fast Inner Cascade vs. Single-Loop Feedback."""
from __future__ import annotations


def _run_tank(use_cascade: bool, use_ff: bool, demand=0.7, trace=None) -> dict:
    # Tank level h (slow outer plant, tau_h=12s) fed by valve flow q (fast inner lag, tau_q=1.2s)
    # Two upsets:
    #   1) Supply pressure drop dp(t) hits valve flow at t=5s
    #   2) Measured outlet demand step d_out(t) hits tank at t=25s
    dt = 0.05
    A = 12.0
    tau_v = 1.2

    h = 5.0
    sp_h = 5.0
    q = 2.0
    integ_outer = 2.0
    integ_inner = 2.0
    peak_err = 0.0
    iae = 0.0

    for k in range(1000):
        t = k * dt
        dp = -0.8 if t >= 5.0 else 0.0
        d_out = demand if t >= 25.0 else 0.0

        err_h = sp_h - h
        # Outer PI computes desired inlet flow (or direct valve command)
        u_outer = 1.5 * err_h + integ_outer
        if use_ff:
            u_outer += 0.9 * d_out  # 90% accurate feedforward model
        integ_outer += dt * (1.5 / 10.0) * err_h

        if use_cascade:
            # Fast inner flow loop rejects supply pressure swing dp before level moves
            err_q = u_outer - q
            u_valve = 4.0 * err_q + integ_inner
            integ_inner += dt * (4.0 / 0.8) * err_q
        else:
            u_valve = u_outer

        # Valve & tank dynamics
        dq = (u_valve + dp - q) / tau_v
        q += dt * dq
        dh = (q - (2.0 + d_out)) / A
        h += dt * dh
        if trace is not None:
            trace.append(h)

        peak_err = max(peak_err, abs(sp_h - h))
        iae += abs(sp_h - h) * dt

    return {"peak_level_error": round(peak_err, 4), "iae": round(iae, 4)}


def simulate() -> dict:
    return run_experiment()


def run_experiment(demand=0.7, traces=None) -> dict:
    traces = traces or {}
    fb_only = _run_tank(use_cascade=False, use_ff=False, demand=demand, trace=traces.get("naive"))
    ff_cascade = _run_tank(use_cascade=True, use_ff=True, demand=demand, trace=traces.get("control_os"))
    iae_reduction = (fb_only["iae"] - ff_cascade["iae"]) / max(fb_only["iae"], 1e-9)
    return {
        "lab_id": "lab03_feedforward_cascade_disturbance_structure",
        "topic": "Feedforward, Cascade & Ratio Disturbance Structures (Vol 3)",
        "fundamental_limit": "feedback_or_delay",
        "metrics": {
            "feedback_only_peak_error": fb_only["peak_level_error"],
            "ff_cascade_peak_error": ff_cascade["peak_level_error"],
            "feedback_only_iae": fb_only["iae"],
            "ff_cascade_iae": ff_cascade["iae"],
            "iae_reduction_fraction": round(iae_reduction, 4),
        },
        "takeaway": (
            f"Matching structure to disturbance entry (fast inner flow cascade + measured demand feedforward) "
            f"cuts level IAE by {iae_reduction * 100:.1f}% ({fb_only['iae']:.3f} -> {ff_cascade['iae']:.3f}) "
            f"compared to single-loop feedback."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
