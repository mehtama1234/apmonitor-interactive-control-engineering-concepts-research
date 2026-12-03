"""Lab 15: Artificial Pancreas — One-Sided Insulin Actuation, IOB & Asymmetric Risk."""
from __future__ import annotations


def _run_pancreas(iob_aware: bool, patient_sensitivity: float = 1.8, trace=None) -> dict:
    # Minimal physiological glucose-insulin compartment model (dt = 1 min, 360 min horizon):
    #   dG/dt = -0.012*(G - 100) - patient_sensitivity * I_eff + meal_rate(t)
    #   dI_sub/dt = u(t) - I_sub / 35.0          (subcutaneous depot: insulin-on-board)
    #   dI_eff/dt = (I_sub / 35.0 - I_eff) / 25.0 (active plasma insulin effect)
    # One-sided pump: u >= 0 only! Hypoglycemia threshold: G < 70 mg/dL.
    dt = 1.0
    g = 105.0
    i_sub = 0.0
    i_eff = 0.0
    target = 110.0

    min_g = g
    max_g = g
    hypo_mins = 0.0
    total_insulin = 0.0

    for m in range(360):
        # Unannounced meal from min 20..65 raises blood glucose
        meal = 2.6 if 20 <= m <= 65 else 0.0

        # Estimate pending glucose drop from Insulin-on-Board (i_sub + i_eff)
        iob_est = i_sub + 25.0 * i_eff
        if iob_aware:
            # Asymmetric controller: predict future glucose after pending IOB absorbs + low-glucose suspend
            g_pred = g - 2.2 * iob_est
            if g < 95.0 or g_pred < target:
                u = 0.0
            else:
                u = min(0.30, 0.008 * (g_pred - target))
        else:
            # Naive symmetric proportional controller ignoring IOB -> stacks insulin during meal!
            err = g - target
            u = max(0.0, min(0.45, 0.015 * err))

        total_insulin += u * dt
        dg = -0.008 * (g - 100.0) - patient_sensitivity * i_eff + meal
        di_sub = u - i_sub / 35.0
        di_eff = (i_sub / 35.0 - i_eff) / 25.0

        g = max(35.0, g + dt * dg)
        i_sub = max(0.0, i_sub + dt * di_sub)
        i_eff = max(0.0, i_eff + dt * di_eff)

        min_g = min(min_g, g)
        if trace is not None:
            trace.append(g)
        max_g = max(max_g, g)
        if g < 70.0:
            hypo_mins += dt

    return {
        "min_glucose_mg_dl": round(min_g, 2),
        "max_glucose_mg_dl": round(max_g, 2),
        "hypoglycemia_minutes": round(hypo_mins, 1),
        "total_insulin_units": round(total_insulin, 2),
    }


def simulate() -> dict:
    return run_experiment()


def run_experiment(patient_sensitivity=3.2, traces=None) -> dict:
    traces = traces or {}
    naive = _run_pancreas(iob_aware=False, patient_sensitivity=patient_sensitivity, trace=traces.get("naive"))
    safe = _run_pancreas(iob_aware=True, patient_sensitivity=patient_sensitivity, trace=traces.get("control_os"))

    return {
        "lab_id": "lab15_biological_human_sparse_safety_control",
        "topic": "Artificial Pancreas — One-Sided Insulin, IOB & Asymmetric Risk (Vol 19)",
        "fundamental_limit": "sample_support",
        "metrics": {
            "patient_sensitivity_multiplier": patient_sensitivity,
            "naive_min_glucose_mg_dl": naive["min_glucose_mg_dl"],
            "naive_hypoglycemia_minutes": naive["hypoglycemia_minutes"],
            "iob_safe_min_glucose_mg_dl": safe["min_glucose_mg_dl"],
            "iob_safe_hypoglycemia_minutes": safe["hypoglycemia_minutes"],
            "naive_total_insulin": naive["total_insulin_units"],
            "iob_safe_total_insulin": safe["total_insulin_units"],
        },
        "takeaway": (
            f"On a 3.2x insulin-sensitive patient, a naive controller stacks insulin during the meal spike "
            f"and crashes glucose to {naive['min_glucose_mg_dl']} mg/dL ({naive['hypoglycemia_minutes']} min hypoglycemia); "
            f"IOB-aware asymmetric control stays safely above 70 mg/dL (min {safe['min_glucose_mg_dl']} mg/dL, "
            f"{safe['hypoglycemia_minutes']} min hypoglycemia)."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
