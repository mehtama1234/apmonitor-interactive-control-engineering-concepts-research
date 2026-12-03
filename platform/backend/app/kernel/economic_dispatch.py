"""Layer B + Layer C Economic Dispatch & Contingency Reserve Trade-Off Planner."""
import math
from .layer_b_optimize import empc_tariff_plan


def plan_economic_dispatch(
    prices,
    soc=0.5,
    reserve=0.25,
    max_move=0.1,
    ramp=0.05,
    contingency_hour=None,
    contingency_draw=0.20,
):
    if not prices or len(prices) < 4 or len(prices) > 72:
        raise ValueError("Supply between 4 and 72 finite hourly tariff prices")
    p = [float(x) for x in prices]
    if not all(math.isfinite(x) for x in p):
        raise ValueError("All tariff prices must be finite")
    if not (0.0 <= reserve <= soc <= 1.0):
        raise ValueError("Require 0.0 <= reserve <= soc <= 1.0")
    if contingency_draw < 0.0 or contingency_draw > 1.0:
        raise ValueError("contingency_draw must be in [0.0, 1.0]")

    unshielded_moves = empc_tariff_plan(p, soc=soc, reserve=0.0, max_move=max_move, ramp=ramp)
    shielded_moves = empc_tariff_plan(p, soc=soc, reserve=reserve, max_move=max_move, ramp=ramp)

    def rollout(moves):
        s = float(soc)
        soc_traj = []
        cost = 0.0
        for price, mv in zip(p, moves):
            s = round(s + mv, 6)
            soc_traj.append(round(s, 4))
            cost += price * mv
        return soc_traj, cost

    soc_unshielded, cost_unshielded = rollout(unshielded_moves)
    soc_shielded, cost_shielded = rollout(shielded_moves)

    if contingency_hour is None:
        # Stress-test at the lowest unshielded SOC hour (worst-case exposure)
        hit_hour = min(range(len(soc_unshielded)), key=lambda i: soc_unshielded[i])
    else:
        hit_hour = int(contingency_hour)
        if hit_hour < 0 or hit_hour >= len(p):
            raise ValueError("contingency_hour out of tariff horizon")

    shortfall_unshielded = max(0.0, contingency_draw - soc_unshielded[hit_hour])
    shortfall_shielded = max(0.0, contingency_draw - soc_shielded[hit_hour])
    trip_unshielded = shortfall_unshielded > 1e-6
    trip_shielded = shortfall_shielded > 1e-6
    insurance_cost = cost_shielded - cost_unshielded

    return {
        "horizon_hours": len(p),
        "prices": [round(x, 4) for x in p],
        "reserve_floor": round(reserve, 4),
        "contingency_hour": hit_hour,
        "contingency_draw": round(contingency_draw, 4),
        "unshielded_cost": round(cost_unshielded, 4),
        "shielded_cost": round(cost_shielded, 4),
        "reserve_insurance_cost": round(insurance_cost, 4),
        "unshielded_min_soc": round(min(soc_unshielded), 4),
        "shielded_min_soc": round(min(soc_shielded), 4),
        "unshielded_shortfall": round(shortfall_unshielded, 4),
        "shielded_shortfall": round(shortfall_shielded, 4),
        "unshielded_trip": trip_unshielded,
        "shielded_trip": trip_shielded,
        "soc_unshielded": soc_unshielded,
        "soc_shielded": soc_shielded,
        "moves_unshielded": [round(m, 4) for m in unshielded_moves],
        "moves_shielded": [round(m, 4) for m in shielded_moves],
        "plain_explanation": (
            f"Holding a {reserve*100:.0f}% Layer C reserve costs {insurance_cost:+.2f} in tariff "
            f"opportunity cost ({cost_unshielded:.2f} -> {cost_shielded:.2f}) and "
            f"{'prevents' if trip_unshielded and not trip_shielded else 'reduces'} a "
            f"{contingency_draw*100:.0f}% contingency shortfall at hour {hit_hour} "
            f"(shortfall {shortfall_unshielded*100:.1f}% -> {shortfall_shielded*100:.1f}%)."
        ),
    }
