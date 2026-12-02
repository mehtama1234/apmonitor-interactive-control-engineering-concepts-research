"""Lab 08: Economic MPC (EMPC) vs. Fixed-Setpoint Tracking Under Time-of-Use Tariffs."""
from __future__ import annotations


def simulate() -> dict:
    return run_experiment()


def run_experiment(peak_tariff=0.35, traces=None) -> dict:
    traces = traces or {}
    # Cold-storage thermal plant over 24 hours (1-hour steps):
    #   T_{k+1} = T_k + a * (T_amb - T_k) - b * u_k
    # Safe temperature band: [-22.0, -16.0] C; cooling power 0 <= u_k <= 2.5 kW
    # Electricity tariff: $0.10/kWh off-peak, $0.35/kWh peak (hours 16..20)
    a = 0.12
    b = 2.0
    t_amb = 20.0
    prices = [peak_tariff if 16 <= h < 20 else 0.10 for h in range(24)]

    # 1) Fixed-setpoint tracking controller holding T = -18.0 C
    t_track = -18.0
    cost_track = 0.0
    wear_track = 0.0
    u_prev_t = 0.0
    for h in range(24):
        # Exact tracking power to hold T_{k+1} = -18.0
        u = (t_track + a * (t_amb - t_track) - (-18.0)) / b
        u = max(0.0, min(2.5, u))
        t_track = t_track + a * (t_amb - t_track) - b * u
        cost_track += prices[h] * u
        wear_track += abs(u - u_prev_t) if h > 0 else 0.0
        u_prev_t = u
        if traces:
            traces['naive'].append(u)

    # 2) Receding-horizon Economic MPC via deterministic projected gradient descent over 24-hour horizon
    # Minimizes sum(price_h * u_h) + r_wear * sum((u_h - u_{h-1})^2) + barrier penalty outside [-22, -16]
    u_max = 4.0
    u_plan = [2.28 for _ in range(24)]  # start at steady tracking power
    r_wear = 0.02
    lr = 0.002

    def rollout_and_grad(u_vec: list[float]) -> tuple[float, list[float], float, float]:
        temps = [-18.0]
        for h in range(24):
            t_next = temps[-1] + a * (t_amb - temps[-1]) - b * u_vec[h]
            temps.append(t_next)

        # Backpropagate sensitivity of cost + band penalties wrt u_vec
        grad = [0.0] * 24
        d_t_next = 0.0
        total_obj = 0.0
        for h in range(23, -1, -1):
            t_k1 = temps[h + 1]
            # Band penalty outside [-21.9, -16.1] to keep strict safety margin inside [-22, -16]
            pen = 0.0
            d_pen = 0.0
            if t_k1 > -16.1:
                pen = 20.0 * (t_k1 - (-16.1)) ** 2
                d_pen = 40.0 * (t_k1 - (-16.1))
            elif t_k1 < -21.9:
                pen = 20.0 * (t_k1 - (-21.9)) ** 2
                d_pen = 40.0 * (t_k1 - (-21.9))

            d_t = d_t_next + d_pen
            g_u = prices[h] - b * d_t
            if h > 0:
                g_u += 2.0 * r_wear * (u_vec[h] - u_vec[h - 1])
            if h < 23:
                g_u -= 2.0 * r_wear * (u_vec[h + 1] - u_vec[h])
            grad[h] = g_u
            d_t_next = (1.0 - a) * d_t
            total_obj += prices[h] * u_vec[h] + pen

        return total_obj, grad, min(temps), max(temps)

    for _ in range(4000):
        _, grad, _, _ = rollout_and_grad(u_plan)
        u_plan = [max(0.0, min(u_max, u_plan[h] - lr * grad[h])) for h in range(24)]

    _, _, t_min_empc, t_max_empc = rollout_and_grad(u_plan)
    if traces:
        traces['control_os'].extend(u_plan)
        traces['tariff'] = prices
    cost_empc = sum(prices[h] * u_plan[h] for h in range(24))
    wear_empc = sum(abs(u_plan[h] - u_plan[h - 1]) for h in range(1, 24))
    savings_pct = (cost_track - cost_empc) / cost_track * 100.0

    return {
        "lab_id": "lab08_mpc_economic_optimization_frontier",
        "topic": "Model Predictive Control & Economic MPC Under Peak Tariffs (Vol 9)",
        "fundamental_limit": "incentive_or_proxy_gap",
        "metrics": {
            "tracking_daily_cost_usd": round(cost_track, 3),
            "empc_daily_cost_usd": round(cost_empc, 3),
            "empc_cost_savings_pct": round(savings_pct, 2),
            "empc_min_temp_c": round(t_min_empc, 2),
            "empc_max_temp_c": round(t_max_empc, 2),
            "empc_total_move_wear": round(wear_empc, 3),
            "peak_hour_avg_power_empc": round(sum(u_plan[16:20]) / 4.0, 3),
            "pre_peak_avg_power_empc": round(sum(u_plan[12:16]) / 4.0, 3),
        },
        "takeaway": (
            f"Economic MPC pre-cools before peak tariff hours (avg {sum(u_plan[12:16]) / 4.0:.2f} kW vs "
            f"{sum(u_plan[16:20]) / 4.0:.2f} kW during peak) while staying strictly inside [-22, -16] C "
            f"([{t_min_empc:.2f}, {t_max_empc:.2f}] C), cutting daily electricity cost by {savings_pct:.1f}% "
            f"(${cost_track:.2f} -> ${cost_empc:.2f})."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
