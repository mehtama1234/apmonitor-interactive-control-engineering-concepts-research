import math
from itertools import product
import numpy as np


def simc_tune(kp, tau, theta, tau_c, second_lag=0):
    if kp == 0 or min(tau, tau_c) <= 0 or min(theta, second_lag) < 0:
        raise ValueError("Invalid process or tuning constants")
    return {
        "kc": tau / (kp * (theta + tau_c)),
        "ti": min(tau, 4 * (theta + tau_c)),
        "td": second_lag,
    }


def double_ewma_step(level, drift, observation, lambda_1=0.3, lambda_2=0.15):
    innovation = observation - level
    return level + lambda_1 * innovation, drift + lambda_2 * (innovation - drift)


def empc_tariff_plan(prices, soc=0.5, reserve=0.25, max_move=0.1, ramp=0.05):
    """Optimal finite-horizon dispatch on a 5%-capacity grid, lossless hourly storage."""
    grid = 20
    start, floor = round(soc * grid), math.ceil(reserve * grid)
    if (
        abs(start / grid - soc) > 1e-8
        or not 0 <= floor <= start <= grid
        or min(ramp, max_move) < 0
    ):
        raise ValueError("Invalid initial SOC, reserve or rate")
    states = {(start, 0): (0.0, [])}
    for price in prices:
        successors = {}
        for (charge, previous), (cost, path) in states.items():
            for move in range(-int(max_move * grid), int(max_move * grid) + 1):
                after = charge + move
                if floor <= after <= grid and abs(move - previous) <= ramp * grid:
                    key = after, move
                    candidate = cost + price * move / grid
                    if key not in successors or candidate < successors[key][0]:
                        successors[key] = candidate, path + [move / grid]
        states = successors
    return min(states.values(), key=lambda state: state[0])[1]


def stanley_steer(offset, heading, speed, gain=2.2):
    return -heading + math.atan2(-gain * offset, abs(speed) + 1)


def allocate_actuators(B, demand, lower, upper):
    """Enumerate active bound sets for small actuator arrays; minimize squared effort."""
    b, target = np.asarray(B, float), np.asarray(demand, float)
    lo, hi = np.asarray(lower, float), np.asarray(upper, float)
    if (
        b.ndim != 2
        or b.shape[1] != len(lo)
        or lo.shape != hi.shape
        or len(lo) > 8
        or np.any(lo > hi)
    ):
        raise ValueError("Invalid allocation bounds")
    best = None
    for status in product((-1, 0, 1), repeat=len(lo)):
        fixed = np.asarray(status)
        free = fixed == 0
        u = np.where(fixed < 0, lo, np.where(fixed > 0, hi, 0.0))
        if free.any():
            u[free] = np.linalg.lstsq(b[:, free], target - b @ u, rcond=None)[0]
        if (
            np.allclose(b @ u, target)
            and np.all(u >= lo - 1e-9)
            and np.all(u <= hi + 1e-9)
        ):
            if best is None or u @ u < best @ best:
                best = u
    if best is None:
        raise ValueError("Infeasible actuator demand")
    return best.tolist()
