"""Accelerated storage twin with a delayed SOC sensor and wafer confidence channel."""

import math
from collections import deque
from .layer_b_optimize import empc_tariff_plan
from .layer_c_shield import cbf_safety_filter
from ..schemas import TickFrame


class Runtime:
    dt = 0.1

    def __init__(self, scenario):
        self.scenario = scenario
        self.soc = 0.50
        self.tick = 0
        self.fault = None
        self.fault_tick = 0
        self.history = deque([self.soc] * 28, maxlen=28)
        self.schedule = []
        self.tariff = [25 if h < 7 else 120 if 16 <= h < 20 else 45 for h in range(24)]

    def inject(self, fault):
        self.fault = fault
        self.fault_tick = self.tick
        self.schedule.clear()

    def step(self):
        t = self.tick * self.dt
        hour = (self.tick // 10 + 14) % 24
        age = self.tick - self.fault_tick
        trip = self.fault == "generator_trip" and age < 5
        delayed = self.fault == "delay_shift"
        measured = self.history[-28 if delayed else -21]
        # The teaching VM has a scalar standardized residual (unit covariance).
        residual = 0.2 * math.sin(t) + (4.5 if self.fault == "wet_clean" else 0.0)
        distance = abs(residual)
        if self.tick % 10 == 0 or not self.schedule:
            # Nominal arbitrage policy. The execution layer protects the physical reserve.
            horizon = [self.tariff[(hour + h) % 24] for h in range(8)]
            rounded = min(1.0, max(0.0, round(measured * 20) / 20))
            self.schedule = empc_tariff_plan(
                horizon, rounded, reserve=0, max_move=0.30, ramp=0.15
            )
        nominal = self.schedule[0]
        mode = "OPTIMIZE"
        limit = None
        requested = nominal
        if trip:
            requested = -0.4  # 4 MW from a 10 MWh battery for half a simulated hour
            limit = "boundary_constraint"
        elif delayed or distance > 3:
            mode = "DEGRADED_REGULATORY"
            requested = 0.5 * (0.5 - self.soc)
            limit = "feedback_or_delay" if delayed else "sample_support"
        floor = 0.0 if trip else 0.25
        if not trip and self.soc < floor:
            mode, limit = "SAFE_HOLD", "boundary_constraint"
            requested = 0.2
            floor = min(floor, self.soc + self.dt * requested)
        # Discrete integrator and zero-order hold: alpha=1/dt enforces the next-sample bound.
        safe, below = cbf_safety_filter(
            self.soc,
            requested,
            lambda z: z - floor,
            lambda _: 1,
            1 / self.dt,
            -0.5,
            0.5,
        )
        safe, above = cbf_safety_filter(
            self.soc, safe, lambda z: 1 - z, lambda _: -1, 1 / self.dt, -0.5, 0.5
        )
        if below or above:
            limit = "boundary_constraint"
        result = TickFrame(
            t=round(t, 1),
            state={
                "scenario": self.scenario,
                "soc": self.soc,
                "fault": self.fault or "none",
                "tariff": self.tariff[hour],
                "hour": hour,
                "reserve_floor": floor,
                "delay_factor": 1.35 if delayed else 1.0,
                "mahalanobis": distance,
                "vm_gate": "PHYSICAL_METROLOGY_ONLY" if distance > 3 else "VM_ENABLED",
            },
            u_nom=nominal,
            u_safe=safe,
            clamped=safe != nominal,
            cbf_intervened=below or above,
            os_mode=mode,
            active_limit=limit,
        )
        self.soc += self.dt * safe
        self.history.append(self.soc)
        self.tick += 1
        return result
