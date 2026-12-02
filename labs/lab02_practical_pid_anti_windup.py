"""Lab 02: Practical PID Control & Back-Calculation Anti-Windup Under Saturation."""
from __future__ import annotations


def _run_pid(anti_windup: bool, load=65, trace=None) -> dict:
    # First-order vehicle/thermal plant: tau * dy/dt = -y + Kp*u - d(t)
    # Actuator hard stops: 0 <= u <= 100
    dt = 0.1
    tau = 8.0
    kp_plant = 1.0
    kc = 2.5
    ti = 4.0
    aw_gain = 1.0 / 2.0  # back-calculation tracking gain

    y = 60.0
    sp = 60.0
    integ = 60.0  # bumpless steady state
    max_overshoot = 0.0
    iae = 0.0
    peak_integ = integ

    for k in range(450):
        t = k * dt
        # Heavy hill load from t=2..14s forces u to saturate at 100
        d = load if 2.0 <= t <= 14.0 else 0.0
        err = sp - y
        u_raw = kc * err + integ
        u_act = max(0.0, min(100.0, u_raw))

        # Integral update
        di = (kc / ti) * err
        if anti_windup:
            di += aw_gain * (u_act - u_raw)
        integ += dt * di
        peak_integ = max(peak_integ, integ)

        dy = (-y + kp_plant * u_act - d) / tau
        y += dt * dy
        if trace is not None:
            trace.append(y)

        if t > 14.0:
            max_overshoot = max(max_overshoot, y - sp)
            iae += abs(sp - y) * dt

    return {
        "max_overshoot_after_load": round(max_overshoot, 3),
        "post_load_iae": round(iae, 3),
        "peak_integrator_state": round(peak_integ, 3),
    }


def simulate() -> dict:
    return run_experiment()


def run_experiment(load=65, traces=None) -> dict:
    traces = traces or {}
    naive = _run_pid(anti_windup=False, load=load, trace=traces.get("naive"))
    clamped = _run_pid(anti_windup=True, load=load, trace=traces.get("control_os"))
    reduction = (
        (naive["max_overshoot_after_load"] - clamped["max_overshoot_after_load"])
        / max(naive["max_overshoot_after_load"], 1e-9)
    )
    return {
        "lab_id": "lab02_practical_pid_anti_windup",
        "topic": "Practical PID Control & Anti-Windup (Vol 2)",
        "fundamental_limit": "boundary_constraint",
        "metrics": {
            "naive_pid_overshoot": naive["max_overshoot_after_load"],
            "anti_windup_pid_overshoot": clamped["max_overshoot_after_load"],
            "overshoot_reduction_fraction": round(reduction, 4),
            "naive_post_load_iae": naive["post_load_iae"],
            "anti_windup_post_load_iae": clamped["post_load_iae"],
            "naive_peak_integrator": naive["peak_integrator_state"],
            "anti_windup_peak_integrator": clamped["peak_integrator_state"],
        },
        "takeaway": (
            f"Back-calculation anti-windup cuts post-saturation overshoot from "
            f"{naive['max_overshoot_after_load']:.2f} to {clamped['max_overshoot_after_load']:.2f} "
            f"({reduction * 100:.1f}% reduction) by capping integrator memory at the 100% actuator stop."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
