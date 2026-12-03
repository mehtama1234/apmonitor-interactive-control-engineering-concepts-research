"""Layer A Regime-Drift & Excitation (sample_support) Guardian."""
import math
import numpy as np


def audit_regime_drift(
    baseline_pv,
    baseline_sp,
    current_pv,
    current_sp,
    baseline_op=None,
    current_op=None,
):
    b_pv = np.asarray(baseline_pv, float)
    b_sp = np.asarray(baseline_sp, float)
    c_pv = np.asarray(current_pv, float)
    c_sp = np.asarray(current_sp, float)

    if (
        b_pv.ndim != 1
        or c_pv.ndim != 1
        or b_pv.shape != b_sp.shape
        or c_pv.shape != c_sp.shape
        or len(b_pv) < 16
        or len(c_pv) < 16
        or not np.isfinite(b_pv).all()
        or not np.isfinite(b_sp).all()
        or not np.isfinite(c_pv).all()
        or not np.isfinite(c_sp).all()
    ):
        raise ValueError("Supply at least 16 finite aligned samples for baseline and current PV/SP windows")

    b_err = b_pv - b_sp
    c_err = c_pv - c_sp

    mae_base = float(np.mean(np.abs(b_err)))
    mae_curr = float(np.mean(np.abs(c_err)))
    std_base = float(np.std(b_pv))
    std_curr = float(np.std(c_pv))

    if std_base <= 1e-8:
        raise ValueError("Baseline PV has zero variation (sample_support); cannot calibrate regime envelope")

    mean_shift = float(np.mean(c_pv) - np.mean(b_pv))
    err_shift = float(np.mean(c_err) - np.mean(b_err))
    std_ratio = std_curr / std_base

    z_mean = abs(mean_shift) / max(std_base, 1e-6)
    z_err = abs(err_shift) / max(float(np.std(b_err)), std_base * 0.25, 1e-6)
    z_scale = abs(math.log(max(std_ratio, 1e-3))) * 2.0

    z_op = 0.0
    if baseline_op is not None and current_op is not None:
        b_op = np.asarray(baseline_op, float)
        c_op = np.asarray(current_op, float)
        if b_op.shape != b_pv.shape or c_op.shape != c_pv.shape or not np.isfinite(b_op).all() or not np.isfinite(c_op).all():
            raise ValueError("Optional baseline_op and current_op must match PV lengths and be finite")
        op_std_base = max(float(np.std(b_op)), 0.5)
        z_op = abs(float(np.mean(c_op) - np.mean(b_op))) / op_std_base

    mahalanobis = float(math.sqrt(z_mean ** 2 + z_err ** 2 + z_scale ** 2 + z_op ** 2))

    if std_curr <= 1e-6 or std_ratio < 0.35:
        regime_status = "low_excitation_unidentifiable"
        vm_gate = "HOLD — insufficient current excitation (sample_support)"
        comparable = False
        explanation = (
            f"Current PV spread ({std_curr:.3f}) collapsed to {std_ratio:.2f}x of baseline ({std_base:.3f}). "
            "Do not re-tune or credit model gains until excitation returns."
        )
    elif mahalanobis >= 3.0 or std_ratio > 2.0:
        regime_status = "regime_drift_hold_adaptation"
        vm_gate = "HOLD — regime drift detected (D >= 3.0)"
        comparable = False
        explanation = (
            f"Mahalanobis distance {mahalanobis:.2f} exceeds 3.0 threshold (mean shift {mean_shift:+.2f}, "
            f"spread {std_ratio:.2f}x baseline). Gate adaptation and mark before/after comparison non-comparable."
        )
    else:
        regime_status = "healthy_comparable"
        vm_gate = "OPEN — within baseline operating envelope"
        comparable = True
        explanation = (
            f"Current window remains within baseline envelope (D={mahalanobis:.2f} < 3.0, "
            f"MAE {mae_base:.3f} -> {mae_curr:.3f}); comparison and VM adaptation are comparable."
        )

    return {
        "mahalanobis_distance": round(mahalanobis, 3),
        "threshold": 3.0,
        "regime_status": regime_status,
        "vm_gate": vm_gate,
        "comparable": comparable,
        "mae_baseline": round(mae_base, 4),
        "mae_current": round(mae_curr, 4),
        "std_baseline": round(std_base, 4),
        "std_current": round(std_curr, 4),
        "std_ratio": round(std_ratio, 3),
        "mean_shift": round(mean_shift, 4),
        "plain_explanation": explanation,
    }
