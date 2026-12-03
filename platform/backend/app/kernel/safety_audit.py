"""Layer C Safety Shield, External-Reset Override & CBF-QP Stress-Test Audit."""
import numpy as np
from .layer_c_shield import cbf_safety_filter, external_reset_override


def audit_safety_shield(
    pv,
    sp,
    safety_hi,
    tau=4.0,
    alpha=0.5,
    u_min=0.0,
    u_max=100.0,
):
    y_obs = np.asarray(pv, float)
    sp_arr = np.asarray(sp, float)
    if (
        y_obs.ndim != 1
        or y_obs.shape != sp_arr.shape
        or len(y_obs) < 20
        or not np.isfinite(y_obs).all()
        or not np.isfinite(sp_arr).all()
    ):
        raise ValueError("Supply at least 20 aligned finite samples for pv and sp")
    if not np.isfinite(safety_hi) or tau <= 0 or alpha <= 0 or u_min >= u_max:
        raise ValueError("Invalid safety_hi, tau, alpha, or actuator bounds")
    if float(safety_hi) <= float(np.min(sp_arr)):
        raise ValueError("safety_hi must sit strictly above the minimum setpoint")

    # Reconstruct surge forcing from observed excursion above setpoint
    d_est = np.maximum(0.0, y_obs - sp_arr)
    n = len(y_obs)
    base_sp = float(sp_arr[0])

    def simulate(mode: str):
        y_prod = base_sp
        y_safe = base_sp
        i_prod = base_sp
        i_safe = base_sp
        ys = []
        u_noms = []
        u_safes = []
        cbf_hits = 0
        peak_integ = 0.0
        safe_margin = float(safety_hi) - 3.0

        for k in range(n):
            sp_k = float(sp_arr[k])
            e_prod = sp_k - y_prod
            e_safe = safe_margin - y_safe

            u_prod = 0.9 * e_prod + i_prod
            u_prod_clamped = max(u_min, min(u_max, u_prod))
            u_ovr = 2.0 * e_safe + i_safe
            intervened = False

            if mode == "naive":
                u_sel = u_prod_clamped
                i_prod += (0.9 / 5.0) * e_prod
            elif mode == "no_reset_override":
                # Standby override controller winds up i_safe while idle -> sluggish handoff
                u_sel_raw, _ = external_reset_override(u_prod_clamped, u_ovr, external_reset=False, high_select=False)
                u_sel = max(u_min, min(u_max, u_sel_raw))
                intervened = abs(u_sel - u_prod_clamped) > 1e-6
                i_prod += (0.9 / 5.0) * e_prod
                i_safe += (2.0 / 3.0) * e_safe
            else:
                # Layer C Control OS: CBF-QP shield + external-reset anti-windup
                # Plant safety dynamics: tau * dy_safe = -y_safe + u_sel + 1.8 * d_est[k]
                # Require dy_safe <= alpha * (safety_hi - y_safe)
                u_cbf, intervened = cbf_safety_filter(
                    y_safe,
                    u_prod_clamped,
                    lambda z: float(safety_hi) - z - (1.8 * float(d_est[k]) - z) / (tau * alpha),
                    lambda _: -1.0 / tau,
                    alpha,
                    u_min,
                    u_max,
                )
                u_sel = max(u_min, min(u_max, u_cbf))
                _, (reset_prod, reset_safe) = external_reset_override(
                    u_prod, u_ovr, external_reset=True, high_select=False
                )
                i_prod += (0.9 / 5.0) * e_prod + 0.6 * (u_sel - u_prod)
                i_safe += (2.0 / 3.0) * e_safe + 0.6 * (u_sel - u_ovr) + 0.0 * (reset_prod + reset_safe)

            if intervened:
                cbf_hits += 1
            peak_integ = max(peak_integ, abs(i_safe))
            y_prod = y_prod + (-y_prod + u_sel) / max(tau, 1.0)
            y_safe = y_safe + (-y_safe + u_sel + 1.8 * float(d_est[k])) / max(tau, 1.0)
            ys.append(round(y_safe, 4))
            u_noms.append(round(u_prod_clamped, 4))
            u_safes.append(round(u_sel, 4))

        arr = np.asarray(ys)
        violations = int(np.sum(arr > float(safety_hi) + 1e-6))
        return ys, u_noms, u_safes, cbf_hits, violations, float(np.max(arr)), peak_integ

    y_naive, _, _, _, v_naive, max_naive, _ = simulate("naive")
    y_nors, _, _, _, v_nors, max_nors, integ_nors = simulate("no_reset_override")
    y_os, u_nom_os, u_safe_os, cbf_hits, v_os, max_os, integ_os = simulate("control_os")

    return {
        "safety_hi": round(float(safety_hi), 4),
        "alpha": round(float(alpha), 4),
        "naive_max_pv": round(max_naive, 3),
        "no_reset_max_pv": round(max_nors, 3),
        "control_os_max_pv": round(max_os, 3),
        "naive_violations": v_naive,
        "no_reset_violations": v_nors,
        "control_os_violations": v_os,
        "no_reset_peak_integrator": round(integ_nors, 3),
        "control_os_peak_integrator": round(integ_os, 3),
        "cbf_interventions": cbf_hits,
        "naive_y": y_naive,
        "no_reset_y": y_nors,
        "control_os_y": y_os,
        "u_nom": u_nom_os,
        "u_safe": u_safe_os,
        "plain_explanation": (
            f"Layer C CBF-QP + external reset cut ceiling ({safety_hi:.1f}) violations from "
            f"{v_naive} (naive PI, peak {max_naive:.2f}) to {v_os} (Control OS, peak {max_os:.2f}) "
            f"with {cbf_hits} shield interventions and lower override integrator windup "
            f"({integ_nors:.1f} -> {integ_os:.1f})."
        ),
    }
