"""Lab 13: Grid Battery Co-Optimization — Arbitrage-Only vs. Frequency-Reserve Band."""
from __future__ import annotations


def _sim_grid_day(reserve_soc_min: float, trace=None, channels=None) -> dict:
    # 10 MWh battery, max power 5 MW. Hourly arbitrage over 24h, followed by a sudden
    # 4 MW generator trip at hour 19 (during peak evening discharge) lasting 0.5h (2 MWh needed).
    cap_mwh = 10.0
    soc = 0.50  # 5 MWh start
    prices = [25.0 if h < 7 else (120.0 if 16 <= h < 20 else 45.0) for h in range(24)]
    if channels is not None:
        channels['tariff'] = prices
    revenue = 0.0

    for h in range(24):
        if prices[h] <= 30.0:
            # Charge off-peak up to 95% SOC
            chg = min(3.0, (0.95 - soc) * cap_mwh)
            soc += chg / cap_mwh
            revenue -= chg * prices[h]
        elif prices[h] >= 100.0:
            # Discharge peak down to reserve_soc_min
            avail = max(0.0, (soc - reserve_soc_min) * cap_mwh)
            dis = min(3.0, avail)
            soc -= dis / cap_mwh
            revenue += dis * prices[h]

        if h == 19:
            # Sudden generator trip demands 2.0 MWh emergency injection (4 MW for 0.5h)
            emerg_avail_mwh = soc * cap_mwh
            delivered = min(2.0, emerg_avail_mwh)
            shortfall = 2.0 - delivered
            # Grid frequency nadir drop proportional to unarrested power shortfall
            freq_nadir_hz = 60.0 - (0.12 + 0.45 * shortfall)
            soc -= delivered / cap_mwh
        if trace is not None:
            trace.append(soc)

    return {
        "arbitrage_revenue_usd": round(revenue, 2),
        "emergency_shortfall_mwh": round(shortfall, 3),
        "freq_nadir_hz": round(freq_nadir_hz, 3),
        "under_freq_trip": freq_nadir_hz < 59.5,
    }


def simulate() -> dict:
    return run_experiment()


def run_experiment(reserve_soc_min=0.25, traces=None) -> dict:
    traces = traces or {}
    arb_only = _sim_grid_day(reserve_soc_min=0.0, trace=traces.get("naive"))
    buffered = _sim_grid_day(reserve_soc_min=reserve_soc_min, trace=traces.get("control_os"), channels=traces if traces else None)

    return {
        "lab_id": "lab13_grid_energy_storage_dispatch_control",
        "topic": "Grid Energy Storage — Arbitrage-Only vs. Frequency-Reserve Co-Optimization (Vol 17)",
        "fundamental_limit": "incentive_or_proxy_gap",
        "metrics": {
            "arb_only_revenue_usd": arb_only["arbitrage_revenue_usd"],
            "arb_only_shortfall_mwh": arb_only["emergency_shortfall_mwh"],
            "arb_only_freq_nadir_hz": arb_only["freq_nadir_hz"],
            "arb_only_under_freq_trip": arb_only["under_freq_trip"],
            "buffered_revenue_usd": buffered["arbitrage_revenue_usd"],
            "buffered_shortfall_mwh": buffered["emergency_shortfall_mwh"],
            "buffered_freq_nadir_hz": buffered["freq_nadir_hz"],
            "buffered_under_freq_trip": buffered["under_freq_trip"],
        },
        "takeaway": (
            f"Unconstrained arbitrage drains SOC before hour-19 contingency, causing a "
            f"{arb_only['emergency_shortfall_mwh']} MWh shortfall and under-frequency trip ({arb_only['freq_nadir_hz']} Hz); "
            f"holding a 25% SOC reserve band arrests the contingency cleanly ({buffered['freq_nadir_hz']} Hz, 0 shortfall)."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
