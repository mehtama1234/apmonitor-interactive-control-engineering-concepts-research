"""Lab 14: PWR Pressurizer Asymmetric Split-Range Control (9x Spray vs. Heater Gain)."""
from __future__ import annotations


def _run_pressurizer(gain_scheduled: bool, spray_gain=9, trace=None) -> dict:
    # Pressurizer pressure deviation P (bar) around 155 bar:
    #   tau * dP/dt = -0.15 * P + 1.0 * u_heater - 9.0 * u_spray + d_insurge(t)
    # u_heater in [0, 1] raises P slowly (gain +1.0); u_spray in [0, 1] drops P 9x faster (gain -9.0)
    # Small valve/measurement lag tau_act = 1.5s makes excessive spray gain oscillate violently!
    dt = 0.05
    p = 0.0
    u_eff = 0.0
    integ = 0.0
    iae = 0.0
    sign_flips = 0
    prev_mode = 0
    max_undershoot = 0.0

    for k in range(1000):  # 50s
        t = k * dt
        # Coolant insurge disturbance from t=2..8s pushes pressure up
        d = 2.4 if 2.0 <= t <= 8.0 else 0.0
        err = 0.0 - p

        # Base controller tuned for slow heater side (Kc = 2.0, Ti = 4.0)
        kc = 2.0
        if gain_scheduled and abs(err) < 0.05:
            u_raw = 0.0
        else:
            u_raw = kc * err + integ
            integ = max(-3.0, min(3.0, integ + dt * (kc / 4.0) * err))

        # Split-range output mapping: u_raw > 0 -> heater (gain 1); u_raw < 0 -> spray (gain 9)
        if gain_scheduled and u_raw < 0.0:
            u_cmd = max(-1.0, u_raw / spray_gain)  # true inverse-gain split-range scaling
        else:
            u_cmd = max(-1.0, min(1.0, u_raw))

        u_target_force = (1.0 * u_cmd) if u_cmd >= 0.0 else (spray_gain * u_cmd)
        mode = 1 if u_cmd > 0.01 else (-1 if u_cmd < -0.01 else 0)
        if mode != 0 and prev_mode != 0 and mode != prev_mode:
            sign_flips += 1
        if mode != 0:
            prev_mode = mode

        # Actuator + thermal lag
        u_eff += dt * (u_target_force - u_eff) / 1.5
        p += dt * (-0.15 * p + u_eff + d) / 2.5
        if trace is not None:
            trace.append(p)

        iae += abs(p) * dt
        max_undershoot = max(max_undershoot, -p)

    return {
        "iae_bar_s": round(iae, 3),
        "max_undershoot_bar": round(max_undershoot, 3),
        "heater_spray_reversals": sign_flips,
    }


def simulate() -> dict:
    return run_experiment()


def run_experiment(spray_gain=9, traces=None) -> dict:
    traces = traces or {}
    sym = _run_pressurizer(gain_scheduled=False, spray_gain=spray_gain, trace=traces.get("naive"))
    sched = _run_pressurizer(gain_scheduled=True, spray_gain=spray_gain, trace=traces.get("control_os"))

    return {
        "lab_id": "lab14_nuclear_fusion_protection_plasma_control",
        "topic": "PWR Pressurizer Asymmetric Split-Range Control (Vol 18)",
        "fundamental_limit": "boundary_constraint",
        "metrics": {
            "spray_to_heater_gain_ratio": spray_gain,
            "symmetric_pid_iae": sym["iae_bar_s"],
            "symmetric_pid_undershoot_bar": sym["max_undershoot_bar"],
            "symmetric_pid_reversals": sym["heater_spray_reversals"],
            "gain_scheduled_iae": sched["iae_bar_s"],
            "gain_scheduled_undershoot_bar": sched["max_undershoot_bar"],
            "gain_scheduled_reversals": sched["heater_spray_reversals"],
        },
        "takeaway": (
            f"With a 9x stronger cold spray, symmetric PID triggers {sym['heater_spray_reversals']} "
            f"heater-spray reversals and {sym['max_undershoot_bar']} bar undershoot (IAE {sym['iae_bar_s']}); "
            f"gain-scheduled split-range control drops reversals to {sched['heater_spray_reversals']} "
            f"and undershoot to {sched['max_undershoot_bar']} bar (IAE {sched['iae_bar_s']})."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
