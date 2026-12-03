"""Lab 10: Ethane Cracking Furnace — Equal-COT vs. TMT-Headroom Constraint Balancing."""
from __future__ import annotations


def simulate() -> dict:
    return run_experiment()


def run_experiment(tmt_ceiling=1050, traces=None) -> dict:
    traces = traces or {}
    # 4 parallel furnace passes with asymmetric coke fouling resistance R_coke:
    # Pass 1 is heavily fouled (R=55 C/(MW/pass)), Passes 2-4 are cleaner (R=25, 28, 30)
    # Outlet gas temp: COT_i = T_in + k_gas * (Q_i / F_i)
    # Tube metal temp: TMT_i = COT_i + R_coke_i * (Q_i / F_i)^0.8 * (F_i / F_ref)^0.3 + 0.6 * R_coke_i
    # Simplified exact thermal balance per pass under uniform radiant heat Q_pass = 1.0 * F_total / 4:
    # Higher feed F_i through a fouled tube cools both COT_i and its metal wall TMT_i!
    t_in = 620.0
    tmt_limit = tmt_ceiling
    r_coke = [68.0, 26.0, 28.0, 30.0]  # Pass 1 heavily fouled

    def eval_passes(total_feed: float, splits: list[float]) -> tuple[list[float], list[float]]:
        # Total firing scales proportionally with target severity * total_feed, split evenly across firebox
        q_each = 225.0 * (total_feed / 100.0)
        cots, tmts = [], []
        for i in range(4):
            fi = total_feed * splits[i]
            cot = t_in + q_each / (fi / 25.0)
            # Wall film + coke delta-T grows with heat flux and coke resistance, shrinks with higher mass velocity fi
            dt_wall = (95.0 + r_coke[i]) * (q_each / 225.0) * ((25.0 / fi) ** 0.5)
            tmt = cot + dt_wall
            cots.append(cot)
            tmts.append(tmt)
        return cots, tmts

    # 1) Equal-COT balancing (equal splits [0.25, 0.25, 0.25, 0.25] since q_each is uniform):
    # Find max total_feed before max(TMT) hits 1050 C
    def max_safe_feed(splits: list[float]) -> tuple[float, list[float]]:
        lo, hi = 50.0, 300.0
        for _ in range(40):
            mid = 0.5 * (lo + hi)
            _, tmts = eval_passes(mid, splits)
            if max(tmts) <= tmt_limit:
                lo = mid
            else:
                hi = mid
        _, tmts = eval_passes(lo, splits)
        return lo, tmts

    equal_cot_splits = [0.25, 0.25, 0.25, 0.25]
    feed_cot, tmts_cot = max_safe_feed(equal_cot_splits)

    # 2) TMT-Headroom balancing: iteratively shift feed toward hotter tubes until all 4 TMTs match!
    splits = [0.25, 0.25, 0.25, 0.25]
    for _ in range(200):
        _, tmts = eval_passes(100.0, splits)
        avg_tmt = sum(tmts) / 4.0
        splits = [max(0.15, splits[i] + 0.0005 * (tmts[i] - avg_tmt)) for i in range(4)]
        s_sum = sum(splits)
        splits = [x / s_sum for x in splits]

    feed_tmt, tmts_tmt = max_safe_feed(splits)
    if traces:
        traces['naive'].extend(tmts_cot)
        traces['control_os'].extend(tmts_tmt)
    throughput_gain_pct = (feed_tmt - feed_cot) / feed_cot * 100.0

    return {
        "lab_id": "lab10_oil_gas_refining_petrochemical_control",
        "topic": "Refining & Petrochemical Active-Constraint Furnace Balancing (Vol 10-13)",
        "fundamental_limit": "boundary_constraint",
        "metrics": {
            "tmt_ceiling_c": tmt_limit,
            "equal_cot_max_feed": round(feed_cot, 2),
            "equal_cot_tmt_spread_c": round(max(tmts_cot) - min(tmts_cot), 2),
            "tmt_balanced_max_feed": round(feed_tmt, 2),
            "tmt_balanced_tmt_spread_c": round(max(tmts_tmt) - min(tmts_tmt), 2),
            "fouled_pass_feed_share": round(splits[0], 4),
            "throughput_gain_pct": round(throughput_gain_pct, 2),
        },
        "takeaway": (
            f"Equalizing outlet temperatures leaves a {max(tmts_cot) - min(tmts_cot):.1f} C tube-metal spread "
            f"and caps furnace feed at {feed_cot:.2f}; balancing TMT headroom shifts {splits[0] * 100:.1f}% feed "
            f"to the fouled pass, collapses spread to {max(tmts_tmt) - min(tmts_tmt):.1f} C, and raises safe throughput by +{throughput_gain_pct:.1f}%."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
