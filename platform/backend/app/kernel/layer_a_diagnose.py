from itertools import permutations
import numpy as np


def screen_excitation(u_series, y_series):
    u, y = np.asarray(u_series, float), np.asarray(y_series, float)
    if u.ndim != 1 or u.shape != y.shape or len(u) < 8 or not np.isfinite([u, y]).all():
        raise ValueError(
            "Supply at least eight aligned finite input and output samples"
        )
    windows = np.lib.stride_tricks.sliding_window_view(u - u.mean(), 3)
    singular = np.linalg.svd(windows, compute_uv=False)
    rank = int(np.sum(singular > max(1e-8, singular[0] * 0.01)))
    # Strong instantaneous feedback is a warning, not proof of causal direction.
    corr = np.corrcoef(u, y)[0, 1] if min(u.std(), y.std()) > 1e-10 else 0
    supported = rank == 3 and abs(corr) < 0.995
    return {
        "sample_support": bool(supported),
        "rank": rank,
        "correlation": float(corr),
        "classification": "persistently_exciting"
        if supported
        else "possible_closed_loop_confounding",
    }


def diagnose_lpm(loop_data):
    u, y = np.asarray(loop_data["u"], float), np.asarray(loop_data["y"], float)
    if u.shape != y.shape or u.ndim != 1 or len(u) < 8 or not np.isfinite([u, y]).all():
        raise ValueError("Supply at least eight paired loop samples")
    lo, hi = loop_data.get("u_min", 0), loop_data.get("u_max", 100)
    if hi <= lo:
        raise ValueError("u_max must exceed u_min")
    if loop_data.get("manual"):
        return "manual_mode"
    if np.mean((u <= lo) | (u >= hi)) > 0.35:
        return "saturated"
    if np.ptp(u) and np.ptp(y) and np.mean(np.abs(np.diff(y)) < 1e-8) > 0.5:
        return "valve_stiction"
    d = loop_data.get("disturbance")
    if d is not None:
        if len(d) != len(y):
            raise ValueError("Disturbance length must match y")
        if np.std(d) and np.std(y) and abs(np.corrcoef(d, y)[0, 1]) > 0.8:
            return "disturbance_coupled"
    if np.count_nonzero(np.diff(np.signbit(y - y.mean()))) >= 6:
        return "oscillating_tuning"
    return "healthy"


def compute_rga(G, conversion=None, next_conversion=None, feed_step_pct=0.0):
    g = np.asarray(G, float)
    if (
        g.ndim != 2
        or not 1 <= len(g) <= 7
        or g.shape[0] != g.shape[1]
        or not np.isfinite(g).all()
    ):
        raise ValueError("Expected a finite square matrix of order 1 through 7")
    if np.linalg.cond(g) > 1e10:
        raise ValueError("Gain matrix is singular or ill-conditioned")
    rga = g * np.linalg.inv(g).T

    def score(pair):
        entries = rga[np.arange(len(g)), pair]
        return (np.count_nonzero(entries <= 0), np.sum(abs(entries - 1)))

    pairing = min(permutations(range(len(g))), key=score)
    snowball = "requires recycle flow and conversion data"
    if conversion is not None or next_conversion is not None:
        if not (
            conversion
            and next_conversion
            and 0 < conversion < 1
            and 0 < next_conversion <= 1
            and feed_step_pct > -100
        ):
            raise ValueError(
                "Supply two physical single-pass conversions and a valid feed step"
            )
        recycle_ratio = (
            (1 + feed_step_pct / 100) * (1 - next_conversion) / next_conversion
        ) / ((1 - conversion) / conversion)
        rise = 100 * (recycle_ratio - 1)
        snowball = f"{'Amplified' if rise > feed_step_pct else 'Unamplified'} recycle change: {rise:.2f}%"
    return {
        "rga": rga.tolist(),
        "pairing": list(pairing),
        "negative_pairs": np.argwhere(rga < 0).tolist(),
        "recycle_snowball_risk": snowball,
    }


def screen_pole_delay(pole, delay_s):
    if delay_s < 0:
        raise ValueError("Delay must be nonnegative")
    return {
        "unstable": pole > 0,
        "bandwidth_floor": max(0, pole),
        "pole_delay_product": pole * delay_s,
        "delay_wall": pole * delay_s >= 1,
    }
