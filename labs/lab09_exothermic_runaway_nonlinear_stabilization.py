"""Lab 09: Open-Loop Unstable Exothermic Reactor — Minimum Bandwidth & Pole-Delay Wall."""
from __future__ import annotations
from collections import deque


def _run_unstable(kc: float, delay_s: float, trace=None) -> dict:
    # Linearized + nonlinear exothermic deviation around unstable middle steady state:
    #   dT/dt = p * T + 0.015 * T^2 - b * u(t - theta)
    # p = +0.5/s (unstable pole), b = 1.0, actuator saturation |u| <= 15.0
    dt = 0.02
    p = 0.5
    b = 1.0
    n_delay = max(1, int(round(delay_s / dt)))
    buf = deque([0.0] * n_delay, maxlen=n_delay)

    temp = 1.0  # small +1 C perturbation from unstable operating point
    max_abs_t = abs(temp)
    runaway = False

    for _ in range(1000):  # 20 seconds
        u_cmd = max(-15.0, min(15.0, kc * temp))
        u_del = buf[0]
        buf.append(u_cmd)
        dtemp = p * temp + 0.015 * temp * abs(temp) - b * u_del
        temp += dt * dtemp
        if trace is not None:
            trace.append(temp)
        max_abs_t = max(max_abs_t, abs(temp))
        if abs(temp) > 50.0:
            runaway = True
            break

    return {
        "final_temp_dev": round(temp, 4),
        "max_abs_temp_dev": round(max_abs_t, 4),
        "runaway": runaway,
    }


def simulate() -> dict:
    return run_experiment()


def run_experiment(delay_s=0.1, traces=None) -> dict:
    traces = traces or {}
    too_slow = _run_unstable(kc=0.35, delay_s=0.1, trace=traces.get("naive"))     # below stabilization floor (Kc < p/b = 0.5)
    stabilized = _run_unstable(kc=1.5, delay_s=delay_s, trace=traces.get("control_os"))    # above floor, small delay (p*theta = 0.05)
    delayed_wall = _run_unstable(kc=1.5, delay_s=1.4)  # p*theta = 0.70 with Kc=1.5 -> oscillates/runaway

    return {
        "lab_id": "lab09_exothermic_runaway_nonlinear_stabilization",
        "topic": "Exothermic Runaway & Unstable-Pole Minimum Bandwidth (Vol 7)",
        "fundamental_limit": "feedback_or_delay",
        "metrics": {
            "unstable_pole_p": 0.5,
            "too_slow_kc035_runaway": too_slow["runaway"],
            "too_slow_kc035_peak_dev": too_slow["max_abs_temp_dev"],
            "stabilized_kc15_delay01_runaway": stabilized["runaway"],
            "stabilized_kc15_delay01_final_dev": stabilized["final_temp_dev"],
            "long_delay_kc15_delay14_runaway": delayed_wall["runaway"],
            "long_delay_kc15_delay14_peak_dev": delayed_wall["max_abs_temp_dev"],
        },
        "takeaway": (
            f"Detuning gain below the unstable pole (Kc=0.35 < 0.5) triggers thermal runaway "
            f"(peak {too_slow['max_abs_temp_dev']} C); fast feedback (Kc=1.5, delay=0.1s) stabilizes cleanly "
            f"(final dev {stabilized['final_temp_dev']} C), while adding 1.4s delay breaks stabilization back into runaway."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
