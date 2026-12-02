"""Lab 01: Gravity-Drained Tank Nonlinearity & Sample-Support Identification."""
from __future__ import annotations
import math


def simulate() -> dict:
    return run_experiment()


def run_experiment(step_size=0.1, traces=None) -> dict:
    traces = traces or {}
    # Gravity-drained tank: A * dh/dt = q_in - c * sqrt(h)
    A = 2.0
    c = 1.0
    dt = 0.05

    def local_linear_params(h0: float) -> tuple[float, float]:
        kp = 2.0 * math.sqrt(h0) / c
        tau = 2.0 * A * math.sqrt(h0) / c
        return kp, tau

    kp_low, tau_low = local_linear_params(1.0)
    kp_high, tau_high = local_linear_params(4.0)

    # 1) Quiet closed-loop passive log with unmeasured load disturbance d(t)
    # Controller holds h near 1.0 by fighting d(t): q_in = q_ss + Kc*(1.0 - h)
    # Naive OLS of delta_h on delta_q_in gets confounded by d(t).
    h = 1.0
    q_ss = c * math.sqrt(h)
    xs_passive, ys_passive = [], []
    for k in range(400):
        t = k * dt
        d = 0.15 * math.sin(0.3 * t)  # unmeasured outlet leak
        q_in = q_ss + 2.5 * (1.0 - h)
        dh = (q_in - c * math.sqrt(max(h, 1e-6)) - d) / A
        h_next = max(h + dt * dh, 1e-4)
        xs_passive.append(q_in - q_ss)
        ys_passive.append(h_next - 1.0)
        h = h_next
        if traces:
            traces['naive'].append(h - 1.0)

    if traces:
        traces['passive_input'] = xs_passive
        traces['step_input'] = [0.0, step_size]
    num_p = sum(x * y for x, y in zip(xs_passive, ys_passive))
    den_p = sum(x * x for x in xs_passive) + 1e-12
    naive_passive_gain = num_p / den_p

    # 2) Deliberate open-loop step at h0=1.0 and h0=4.0
    def step_id(h0: float, dq: float = step_size) -> float:
        h_curr = h0
        q0 = c * math.sqrt(h0)
        for _ in range(1200):
            dh = ((q0 + dq) - c * math.sqrt(max(h_curr, 1e-6))) / A
            h_curr = max(h_curr + dt * dh, 1e-4)
            if traces and h0 == 1.0:
                traces['control_os'].append(h_curr - h0)
        return (h_curr - h0) / dq

    id_gain_low = step_id(1.0)
    id_gain_high = step_id(4.0)

    return {
        "lab_id": "lab01_process_dynamics_system_identification",
        "topic": "Process Dynamics, Modeling & System Identification (Vol 1)",
        "fundamental_limit": "sample_support",
        "metrics": {
            "true_kp_at_h1": round(kp_low, 4),
            "true_kp_at_h4": round(kp_high, 4),
            "true_tau_at_h1": round(tau_low, 4),
            "true_tau_at_h4": round(tau_high, 4),
            "naive_closed_loop_passive_gain": round(naive_passive_gain, 4),
            "step_identified_kp_at_h1": round(id_gain_low, 4),
            "step_identified_kp_at_h4": round(id_gain_high, 4),
            "gain_shift_ratio_4x_height": round(id_gain_high / id_gain_low, 4),
        },
        "takeaway": (
            "Passive closed-loop logs yield a negative/confounded gain estimate "
            f"({naive_passive_gain:.2f} vs true +{kp_low:.2f}), while planned multi-level "
            f"steps recover both the true local gain and its {id_gain_high / id_gain_low:.2f}x shift across heights."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
