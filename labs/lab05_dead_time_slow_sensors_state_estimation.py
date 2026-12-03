"""Lab 05: Dead Time, Smith Predictor Speedup & Delay-Mismatch Fragility."""
from __future__ import annotations
from collections import deque


def _run_dead_time(mode: str, true_delay_s: float = 10.0, model_delay_s: float = 10.0, trace=None) -> dict:
    # Delay-dominated FOPDT plant: tau * dy/dt = -y + Kp * u(t - theta)
    dt = 0.2
    tau = 4.0
    kp = 1.0
    n_true = int(round(true_delay_s / dt))
    n_model = int(round(model_delay_s / dt))

    buf_true = deque([0.0] * (n_true + 1), maxlen=n_true + 1)
    buf_model = deque([0.0] * (n_model + 1), maxlen=n_model + 1)

    y = 0.0
    y_m_nodelay = 0.0
    integ = 0.0
    sp = 1.0

    # SIMC conservative PI for delay-dominated plant vs aggressive PI inside Smith Predictor
    if mode == "simc_pi":
        kc = tau / (kp * (true_delay_s + true_delay_s))  # tau_c = theta -> Kc = tau/(2*theta)
        ti = tau
    else:
        # Smith Predictor sees delay-free model -> much faster tuning (tau_c = 1.5s)
        kc = tau / (kp * 1.5)
        ti = tau

    iae = 0.0
    max_y = 0.0
    for _ in range(350):  # 70 seconds
        y_m_delayed = buf_model[0]
        if mode == "simc_pi":
            y_fb = y
        else:
            # Smith Predictor feedback = delay-free model + (actual - delayed_model)
            y_fb = y_m_nodelay + (y - y_m_delayed)

        err = sp - y_fb
        u = max(-2.0, min(4.0, kc * err + integ))
        integ += dt * (kc / ti) * err

        # True plant with true_delay_s
        u_delayed_true = buf_true[0]
        buf_true.append(u)
        y += dt * (-y + kp * u_delayed_true) / tau

        # Internal model (delay-free + modeled delay)
        y_m_nodelay += dt * (-y_m_nodelay + kp * u) / tau
        buf_model.append(y_m_nodelay)

        iae += abs(sp - y) * dt
        max_y = max(max_y, y)
        if trace is not None:
            trace.append(y)

    return {"iae": round(iae, 3), "peak_overshoot": round(max(0.0, max_y - sp), 4)}


def simulate() -> dict:
    return run_experiment()


def run_experiment(delay_s=10, traces=None) -> dict:
    traces = traces or {}
    simc = _run_dead_time("simc_pi", true_delay_s=delay_s, model_delay_s=10.0, trace=traces.get("naive"))
    smith_exact = _run_dead_time("smith", true_delay_s=delay_s, model_delay_s=10.0, trace=traces.get("control_os"))
    smith_mismatch = _run_dead_time("smith", true_delay_s=13.5, model_delay_s=10.0)

    return {
        "lab_id": "lab05_dead_time_slow_sensors_state_estimation",
        "topic": "Dead Time, Smith Predictor & Delay-Mismatch Fragility (Vol 5)",
        "fundamental_limit": "feedback_or_delay",
        "metrics": {
            "simc_pi_iae": simc["iae"],
            "simc_pi_overshoot": simc["peak_overshoot"],
            "smith_exact_iae": smith_exact["iae"],
            "smith_exact_overshoot": smith_exact["peak_overshoot"],
            "smith_35pct_mismatch_iae": smith_mismatch["iae"],
            "smith_35pct_mismatch_overshoot": smith_mismatch["peak_overshoot"],
        },
        "takeaway": (
            f"With an exact delay model, the Smith Predictor cuts IAE from {simc['iae']} (SIMC PI) "
            f"to {smith_exact['iae']}; however, a +35% unmodeled delay shift spikes Smith Predictor "
            f"overshoot to {smith_mismatch['peak_overshoot']} and IAE to {smith_mismatch['iae']}."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
