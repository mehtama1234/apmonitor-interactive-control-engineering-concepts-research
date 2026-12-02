"""Lab 16: Autonomous Vehicle Lane Keeping — Fixed Gain vs. Speed-Normalized Stanley Law."""
from __future__ import annotations
import math


def _run_lane_keep(mode: str, speed_ms: float, trace=None) -> dict:
    # Kinematic bicycle tracking straight lane y = 0 with steering actuator lag (tau_s = 0.20s):
    #   dy/dt = v * sin(psi)
    #   dpsi/dt = (v / L) * tan(delta)
    #   ddelta/dt = (delta_cmd - delta) / tau_s
    dt = 0.01
    L = 2.7
    tau_s = 0.20
    y = 1.5   # 1.5 m initial lane offset
    psi = 0.0
    delta = 0.0

    max_abs_y = abs(y)
    iae = 0.0
    diverged = False

    for _ in range(1200):  # 12 seconds
        if mode == "fixed_gain":
            # Fixed cross-track gain tuned cleanly for low speed (v = 5 m/s)
            delta_cmd = -1.0 * psi - 0.45 * y
        else:
            # Speed-normalized Stanley law: divides cross-track error by speed!
            delta_cmd = -1.0 * psi + math.atan2(-2.2 * y, speed_ms + 1.0)

        delta_cmd = max(-0.45, min(0.45, delta_cmd))
        delta += dt * (delta_cmd - delta) / tau_s
        y += dt * speed_ms * math.sin(psi)
        psi += dt * (speed_ms / L) * math.tan(delta)

        max_abs_y = max(max_abs_y, abs(y))
        if trace is not None:
            trace.append(y)
        iae += abs(y) * dt
        if abs(y) > 10.0:
            diverged = True
            break

    return {
        "final_offset_m": round(abs(y), 4),
        "max_offset_m": round(max_abs_y, 3),
        "iae_m_s": round(iae, 3),
        "diverged": diverged,
    }


def simulate() -> dict:
    return run_experiment()


def run_experiment(speed_ms=25, traces=None) -> dict:
    traces = traces or {}
    fixed_low = _run_lane_keep("fixed_gain", speed_ms=5.0)
    fixed_high = _run_lane_keep("fixed_gain", speed_ms=speed_ms, trace=traces.get("naive"))
    stanley_low = _run_lane_keep("stanley", speed_ms=5.0)
    stanley_high = _run_lane_keep("stanley", speed_ms=speed_ms, trace=traces.get("control_os"))

    return {
        "lab_id": "lab16_motion_robotics_contact_allocation",
        "topic": "Autonomous Vehicle Lane Keeping — Fixed Gain vs. Stanley Law Across Speeds (Vol 20)",
        "fundamental_limit": "waiting_or_movement",
        "metrics": {
            "fixed_5ms_final_offset_m": fixed_low["final_offset_m"],
            "fixed_25ms_diverged": fixed_high["diverged"],
            "fixed_25ms_max_offset_m": fixed_high["max_offset_m"],
            "stanley_5ms_final_offset_m": stanley_low["final_offset_m"],
            "stanley_25ms_diverged": stanley_high["diverged"],
            "stanley_25ms_final_offset_m": stanley_high["final_offset_m"],
            "stanley_25ms_iae_m_s": stanley_high["iae_m_s"],
        },
        "takeaway": (
            f"A fixed steering gain that tracks smoothly at 5 m/s (final offset {fixed_low['final_offset_m']} m) "
            f"diverges violently at 25 m/s (diverged={fixed_high['diverged']}, max offset {fixed_high['max_offset_m']} m); "
            f"speed-normalized Stanley control converges calmly at both 5 m/s ({stanley_low['final_offset_m']} m) "
            f"and 25 m/s ({stanley_high['final_offset_m']} m)."
        ),
    }


if __name__ == "__main__":
    import json
    print(json.dumps(simulate(), indent=2))
