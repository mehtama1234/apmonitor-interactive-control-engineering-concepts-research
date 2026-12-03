"""Counterfactual remediation: Layer A disturbance -> Layer B FF/SIMC -> Layer C CBF-QP replay."""
import numpy as np
from .layer_c_shield import cbf_safety_filter


def counterfactual_feedforward_replay(
    upstream_pv,
    downstream_pv,
    downstream_sp,
    lead_samples=2,
    safety_hi=None,
    u_min=0.0,
    u_max=100.0,
):
    u_pv = np.asarray(upstream_pv, float)
    y_pv = np.asarray(downstream_pv, float)
    sp = np.asarray(downstream_sp, float)
    if (
        u_pv.ndim != 1
        or u_pv.shape != y_pv.shape
        or u_pv.shape != sp.shape
        or len(u_pv) < 24
        or not np.isfinite([u_pv, y_pv, sp]).all()
    ):
        raise ValueError("Supply at least 24 aligned finite samples for upstream_pv, downstream_pv, and downstream_sp")
    if lead_samples < 1 or lead_samples >= len(u_pv) // 2:
        raise ValueError("lead_samples must be >= 1 and less than half the window")
    if float(np.std(u_pv)) <= 1e-8:
        raise ValueError("Upstream signal has insufficient variation (sample_support) for feedforward synthesis")

    # Estimate disturbance sensitivity d_err / d_up at the identified lead
    du = u_pv - float(u_pv[0])
    err = y_pv - sp
    x_lag = du[:-lead_samples]
    y_lead = err[lead_samples:]
    denom = float(np.dot(x_lag, x_lag))
    if denom <= 1e-10:
        raise ValueError("Upstream excursion has zero energy")
    raw_gain = float(np.dot(x_lag, y_lead) / denom)
    # Bound estimated disturbance gain to physical range [-5.0, +5.0]
    dist_gain = max(-5.0, min(5.0, raw_gain))

    # Reconstruct disturbance trajectory hitting downstream plant (tau = 4.0 samples, Kp = 1.0)
    tau = 4.0
    n = len(u_pv)
    d_true = np.array([dist_gain * (du[k - lead_samples] if k >= lead_samples else 0.0) for k in range(n)])

    def run_sim(use_ff: bool):
        y = float(sp[0])
        integ = 0.0
        u_prev = 50.0
        ys = []
        u_noms = []
        u_safes = []
        cbf_hits = 0
        kc = 0.85
        ti = 4.0
        for k in range(n):
            e = float(sp[k]) - y
            ff = -dist_gain * (float(du[k - lead_samples]) if k >= lead_samples else 0.0) if use_ff else 0.0
            u_nom = 50.0 + kc * e + integ + ff
            u_cmd = max(u_min, min(u_max, u_nom))
            intervened = False
            if use_ff and safety_hi is not None:
                # Layer C CBF-QP shield enforcing y <= safety_hi with alpha=0.5/step on u_dev = u - 50
                u_dev_safe, intervened = cbf_safety_filter(
                    y,
                    u_cmd - 50.0,
                    lambda z: float(safety_hi) - z,
                    lambda _: -1.0 / tau,
                    0.5,
                    u_min - 50.0,
                    u_max - 50.0,
                )
                u_safe = 50.0 + u_dev_safe
            else:
                u_safe = u_cmd
            if intervened:
                cbf_hits += 1
            # Anti-windup tracking on clamped/shielded output
            integ += (kc / ti) * e + 0.5 * (u_safe - u_nom)
            # Plant update: tau * dy = -(y - sp[k]) + (u_safe - 50) + d_true[k]
            y = y + (-(y - float(sp[k])) + (u_safe - 50.0) + float(d_true[k])) / tau
            u_prev = u_safe
            ys.append(round(y, 4))
            u_noms.append(round(u_nom, 4))
            u_safes.append(round(u_safe, 4))
        iae = float(np.sum(np.abs(np.asarray(ys) - sp)))
        peak = float(np.max(np.abs(np.asarray(ys) - sp)))
        return ys, u_noms, u_safes, cbf_hits, iae, peak

    y_naive, _, _, _, iae_naive, peak_naive = run_sim(use_ff=False)
    y_os, u_nom_os, u_safe_os, cbf_hits, iae_os, peak_os = run_sim(use_ff=True)
    red_pct = 100.0 * (iae_naive - iae_os) / max(iae_naive, 1e-9)

    return {
        "estimated_disturbance_gain": round(dist_gain, 4),
        "lead_samples": lead_samples,
        "iae_naive": round(iae_naive, 3),
        "iae_control_os": round(iae_os, 3),
        "iae_reduction_pct": round(red_pct, 2),
        "peak_error_naive": round(peak_naive, 3),
        "peak_error_control_os": round(peak_os, 3),
        "cbf_interventions": cbf_hits,
        "naive_y": y_naive,
        "control_os_y": y_os,
        "u_nom": u_nom_os,
        "u_safe": u_safe_os,
        "plain_explanation": (
            f"Feedforward from upstream (gain {dist_gain:.2f}, lead {lead_samples} samples) "
            f"with anti-windup and Layer C safety shielding cuts tracking IAE by {red_pct:.1f}% "
            f"({iae_naive:.2f} -> {iae_os:.2f}) with {cbf_hits} CBF shield interventions."
        ),
    }
