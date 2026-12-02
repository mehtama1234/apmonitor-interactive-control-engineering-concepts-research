"""Lab 12: Semiconductor Run-to-Run Control — Single-EWMA Ramp Lag vs. Double-EWMA."""
from __future__ import annotations
import math
import random


def _run_r2r(double_ewma: bool, lam1: float = 0.3, lam2: float = 0.15, n_wafers: int = 150, trace=None, channels=None) -> dict:
    # Wafer chamber with persistent linear pad/wall wear (+0.08 nm/wafer) + noise (sigma=0.25 nm)
    rng = random.Random(101)
    b = 1.0
    target = 50.0
    drift_per_wafer = 0.08

    a_true = 0.0
    a_hat = 0.0
    d_hat = 0.0
    errs = []

    for k in range(n_wafers):
        a_true += drift_per_wafer
        pred_offset = a_hat + (d_hat if double_ewma else 0.0)
        u = (target - pred_offset) / b
        y = b * u + a_true + rng.gauss(0.0, 0.25)

        obs_offset = y - b * u
        a_next = lam1 * obs_offset + (1.0 - lam1) * a_hat
        if double_ewma:
            d_next = lam2 * (obs_offset - a_hat) + (1.0 - lam2) * d_hat
        else:
            d_next = 0.0
        if channels is not None:
            channels.setdefault("chamber_state", []).append(a_true)
            channels.setdefault("metrology", []).append(obs_offset)
            channels.setdefault("predicted_offset", []).append(pred_offset)
        a_hat, d_hat = a_next, d_next
        if trace is not None:
            trace.append(y - target)

        if k >= 30:  # steady-state evaluation after warm-up
            errs.append(y - target)

    mean_bias = sum(errs) / len(errs)
    rmse = math.sqrt(sum(e * e for e in errs) / len(errs))
    return {"steady_mean_bias": round(mean_bias, 4), "steady_rmse": round(rmse, 4)}


def simulate() -> dict:
    return run_experiment()


def run_experiment(lambda_1=0.3, traces=None) -> dict:
    traces = traces or {}
    single = _run_r2r(double_ewma=False, lam1=lambda_1, trace=traces.get("naive"))
    double = _run_r2r(double_ewma=True, lam1=lambda_1, lam2=0.15, trace=traces.get("control_os"), channels=traces if traces else None)
    theoretical_single_lag = 0.08 / lambda_1  # delta / lambda = 0.2667

    return {
        "lab_id": "lab12_semiconductor_virtual_metrology_r2r",
        "topic": "Semiconductor R2R — Single-EWMA Lag vs. Double-EWMA Slope Tracking (Vol 14)",
        "fundamental_limit": "information",
        "metrics": {
            "theoretical_single_ewma_lag": round(theoretical_single_lag, 4),
            "single_ewma_mean_bias": single["steady_mean_bias"],
            "single_ewma_rmse": single["steady_rmse"],
            "double_ewma_mean_bias": double["steady_mean_bias"],
            "double_ewma_rmse": double["steady_rmse"],
        },
        "takeaway": (
            f"Under +0.08/wafer linear chamber drift, single-EWMA retains a permanent mean bias of "
            f"+{single['steady_mean_bias']} (theory +{theoretical_single_lag:.3f}) and RMSE {single['steady_rmse']}, "
            f"whereas Double-EWMA cuts mean bias to {double['steady_mean_bias']} and lowers RMSE to {double['steady_rmse']}."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
