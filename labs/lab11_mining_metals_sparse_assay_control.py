"""Lab 11: Blast Furnace Mid-Ranging Control (Fast Coal vs. 5-Hour Delayed Coke)."""
from __future__ import annotations
from collections import deque


def _run_furnace(use_mid_ranging: bool, ore_chill=14, trace=None) -> dict:
    # Hearth temp deviation y (C):
    #   tau * dy/dt = -y + 1.0 * u_coal(t - 1h) + 1.0 * u_coke(t - 5h) - d_ore(t)
    # u_coal is fast (delay 1h) but narrow range [-10, +10]
    # u_coke is slow (delay 5h) but wide range [-40, +40]
    # Sustained ore-grade chill d_ore = +14.0 at t >= 2h, followed by second chill +4.0 at t >= 22h
    dt = 0.25  # hours
    tau = 2.0
    buf_coal = deque([0.0] * 4, maxlen=4)    # 1h delay
    buf_coke = deque([0.0] * 20, maxlen=20)  # 5h delay

    y = 0.0
    i_coal = 0.0
    i_coke = 0.0
    sat_hours = 0.0
    iae_second_upset = 0.0

    for k in range(160):  # 40 hours
        t = k * dt
        d_ore = 0.0
        if t >= 2.0:
            d_ore += ore_chill
        if t >= 22.0:
            d_ore += 4.0

        # Fast hearth PI drives coal injection (clamped [-10, +10])
        err_y = 0.0 - y
        u_coal_raw = 1.2 * err_y + i_coal
        u_coal = max(-10.0, min(10.0, u_coal_raw))
        i_coal += dt * (0.4 * err_y + 1.0 * (u_coal - u_coal_raw))

        # Slow mid-ranging controller drives u_coal back toward 0.0 via slow coke burden
        if use_mid_ranging:
            err_mid = u_coal - 0.0  # positive when coal is working too hard -> raise coke
            u_coke = max(-40.0, min(40.0, 0.25 * err_mid + i_coke))
            i_coke += dt * 0.14 * err_mid
        else:
            u_coke = 0.0

        c_del = buf_coal[0]
        k_del = buf_coke[0]
        buf_coal.append(u_coal)
        buf_coke.append(u_coke)

        y += dt * (-y + c_del + k_del - d_ore) / tau
        if trace is not None:
            trace.append(y)

        if abs(u_coal) >= 9.99:
            sat_hours += dt
        if t >= 22.0:
            iae_second_upset += abs(y) * dt

    return {
        "final_hearth_error_c": round(abs(y), 3),
        "final_coal_pos": round(u_coal, 3),
        "final_coke_pos": round(u_coke, 3),
        "coal_saturated_hours": round(sat_hours, 2),
        "second_upset_iae": round(iae_second_upset, 2),
    }


def simulate() -> dict:
    return run_experiment()


def run_experiment(ore_chill=14, traces=None) -> dict:
    traces = traces or {}
    coal_only = _run_furnace(use_mid_ranging=False, ore_chill=ore_chill, trace=traces.get("naive"))
    mid_ranged = _run_furnace(use_mid_ranging=True, ore_chill=ore_chill, trace=traces.get("control_os"))

    return {
        "lab_id": "lab11_mining_metals_sparse_assay_control",
        "topic": "Mining & Blast Furnace Mid-Ranging Under Multi-Hour Delay (Vol 15-16)",
        "fundamental_limit": "sample_support",
        "metrics": {
            "coal_only_saturated_hours": coal_only["coal_saturated_hours"],
            "coal_only_final_error_c": coal_only["final_hearth_error_c"],
            "coal_only_second_upset_iae": coal_only["second_upset_iae"],
            "mid_ranged_saturated_hours": mid_ranged["coal_saturated_hours"],
            "mid_ranged_final_error_c": mid_ranged["final_hearth_error_c"],
            "mid_ranged_final_coal_pos": mid_ranged["final_coal_pos"],
            "mid_ranged_final_coke_pos": mid_ranged["final_coke_pos"],
            "mid_ranged_second_upset_iae": mid_ranged["second_upset_iae"],
        },
        "takeaway": (
            f"Without mid-ranging, fast coal injection pins at its +10 stop for {coal_only['coal_saturated_hours']}h "
            f"and leaves {coal_only['final_hearth_error_c']} C hearth error; slow coke mid-ranging restores coal near "
            f"center ({mid_ranged['final_coal_pos']}), cutting second-upset IAE from {coal_only['second_upset_iae']} to {mid_ranged['second_upset_iae']}."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
