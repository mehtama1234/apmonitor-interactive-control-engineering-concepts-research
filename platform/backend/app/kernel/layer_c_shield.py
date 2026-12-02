def cbf_safety_filter(x, u_nom, h_fn, grad_h, alpha, u_min, u_max):
    """Scalar integrator x_dot = u. Project onto actuator and barrier intervals."""
    slope = grad_h(x)
    margin = alpha * h_fn(x)
    if slope > 0:
        u_min = max(u_min, -margin / slope)
    elif slope < 0:
        u_max = min(u_max, -margin / slope)
    elif margin < 0:
        raise ValueError("Infeasible barrier")
    if u_min > u_max:
        raise ValueError("Infeasible barrier and actuator limits")
    selected = max(u_min, min(u_nom, u_max))
    return selected, selected != u_nom


def external_reset_override(u_prod, u_safe, external_reset, high_select=False):
    selected = (max if high_select else min)(u_prod, u_safe)
    return selected, (selected - u_prod, selected - u_safe) if external_reset else (
        0.0,
        0.0,
    )


def split_range_scale(u_raw, asym_ratio=9.0, deadband=0.05):
    if asym_ratio <= 0 or deadband < 0:
        raise ValueError("Invalid split-range parameters")
    if abs(u_raw) <= deadband:
        return 0.0
    return max(-1.0, min(1.0, u_raw / asym_ratio if u_raw < 0 else u_raw))


def iob_asymmetric_guard(g_curr, iob_est, target):
    """Lab 15 synthetic compartment model, in its simulation units."""
    predicted = g_curr - 2.2 * iob_est
    return 0.0 if g_curr < 95 else max(0.0, min(0.30, 0.008 * (predicted - target)))
