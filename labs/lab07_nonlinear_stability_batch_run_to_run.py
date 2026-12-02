"""Lab 07: Semiconductor Run-to-Run (R2R) EWMA Control Bias-Variance Trade-Off."""
from __future__ import annotations
import math
import random


def _run_ewma(lam: float, n_runs: int = 120, trace=None) -> dict:
    # Discrete wafer chamber: y_k = b * u_k + a_k + eps_k
    # Chamber drifts gradually (0.04 per run) + step shift at run 60 (+1.5) + measurement noise sigma=0.5
    rng = random.Random(42)
    b = 1.0
    target = 10.0
    a_true = 0.0
    a_hat = 0.0
    sq_err = 0.0
    u_moves = 0.0
    u_prev = target / b

    for k in range(n_runs):
        a_true += 0.04
        if k == 60:
            a_true += 1.5  # post-maintenance shift
        u = (target - a_hat) / b
        noise = rng.gauss(0.0, 0.5)
        y = b * u + a_true + noise

        # EWMA intercept update after post-run metrology arrives
        a_hat = lam * (y - b * u) + (1.0 - lam) * a_hat

        sq_err += (y - target) ** 2
        u_moves += abs(u - u_prev)
        u_prev = u
        if trace is not None:
            trace.append(y)

    rmse = math.sqrt(sq_err / n_runs)
    return {"rmse": round(rmse, 4), "avg_recipe_move": round(u_moves / n_runs, 4)}


def simulate() -> dict:
    return run_experiment()


def run_experiment(lambda_1=0.3, traces=None) -> dict:
    traces = traces or {}
    open_loop = _run_ewma(lam=0.0)
    tuned_ewma = _run_ewma(lam=lambda_1, trace=traces.get("control_os"))
    over_adjust = _run_ewma(lam=1.0, trace=traces.get("naive"))

    return {
        "lab_id": "lab07_nonlinear_stability_batch_run_to_run",
        "topic": "Nonlinear Stability & Semiconductor Run-to-Run EWMA Control (Vol 7-8, 14)",
        "fundamental_limit": "information",
        "metrics": {
            "open_loop_lam0_rmse": open_loop["rmse"],
            "tuned_ewma_lam03_rmse": tuned_ewma["rmse"],
            "over_adjust_lam10_rmse": over_adjust["rmse"],
            "tuned_ewma_avg_move": tuned_ewma["avg_recipe_move"],
            "over_adjust_avg_move": over_adjust["avg_recipe_move"],
        },
        "takeaway": (
            f"Under chamber drift plus metrology noise, open-loop drifts badly (RMSE {open_loop['rmse']}), "
            f"100% single-run correction (lambda=1.0) amplifies noise (RMSE {over_adjust['rmse']}, "
            f"avg move {over_adjust['avg_recipe_move']}), while blended EWMA (lambda=0.3) achieves the lowest "
            f"RMSE ({tuned_ewma['rmse']}) with {over_adjust['avg_recipe_move'] / tuned_ewma['avg_recipe_move']:.1f}x calmer recipe moves."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
