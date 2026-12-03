from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field, FiniteFloat


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class TickFrame(BaseModel):
    t: float
    state: dict[str, float | str]
    u_nom: float
    u_safe: float
    clamped: bool
    cbf_intervened: bool
    os_mode: Literal[
        "OPTIMIZE", "DEGRADED_REGULATORY", "SAFE_HOLD", "HARDWARE_INTERLOCK"
    ]
    active_limit: str | None


class SandboxRunRequest(Request):
    params: dict[str, FiniteFloat] = Field(default_factory=dict)


class SandboxRunResponse(BaseModel):
    lab_id: str
    topic: str
    fundamental_limit: str
    metrics: dict[str, bool | int | float]
    t: list[float]
    naive_series: list[float | None]
    control_os_series: list[float | None]
    limit_line: list[float | None]
    series: dict[str, list[float | None]]
    channels: dict[str, list[float]]
    plain_explanation: str
    experiment: dict[str, Any]
    os_mode: str = "OPTIMIZE"


class RGADiagnosisRequest(Request):
    G: list[list[FiniteFloat]]
    conversion: FiniteFloat | None = None
    next_conversion: FiniteFloat | None = None
    feed_step_pct: FiniteFloat = 0.0


class RGADiagnosisResponse(BaseModel):
    rga: list[list[float]]
    pairing: list[int]
    negative_pairs: list[list[int]]
    recycle_snowball_risk: str


class ExcitationRequest(Request):
    u_series: list[FiniteFloat]
    y_series: list[FiniteFloat]


class LPMDiagnosisRequest(Request):
    u: list[FiniteFloat]
    y: list[FiniteFloat]
    manual: bool = False
    u_min: FiniteFloat = 0
    u_max: FiniteFloat = 100
    disturbance: list[FiniteFloat] | None = None


class LPMDiagnosisResponse(BaseModel):
    classification: str


class CatalogOverviewResponse(BaseModel):
    cards: list[dict[str, Any]]
    papers: list[dict[str, str]]
    labs: list[dict[str, Any]]


class CrossLoopSeries(Request):
    pv: list[FiniteFloat]
    sp: list[FiniteFloat]


class CrossLoopDiagnosisRequest(Request):
    loops: dict[str, CrossLoopSeries]
    max_lag: int = Field(default=12, ge=1, le=60)


class CounterfactualReplayRequest(Request):
    upstream_pv: list[FiniteFloat]
    downstream_pv: list[FiniteFloat]
    downstream_sp: list[FiniteFloat]
    lead_samples: int = Field(default=2, ge=1, le=60)
    safety_hi: FiniteFloat | None = None
    u_min: FiniteFloat = 0.0
    u_max: FiniteFloat = 100.0


class DriftAuditRequest(Request):
    baseline_pv: list[FiniteFloat]
    baseline_sp: list[FiniteFloat]
    current_pv: list[FiniteFloat]
    current_sp: list[FiniteFloat]
    baseline_op: list[FiniteFloat] | None = None
    current_op: list[FiniteFloat] | None = None


class EconomicDispatchRequest(Request):
    prices: list[FiniteFloat]
    soc: FiniteFloat = 0.5
    reserve: FiniteFloat = 0.25
    max_move: FiniteFloat = 0.1
    ramp: FiniteFloat = 0.05
    contingency_hour: int | None = None
    contingency_draw: FiniteFloat = 0.20


class SafetyShieldAuditRequest(Request):
    pv: list[FiniteFloat]
    sp: list[FiniteFloat]
    safety_hi: FiniteFloat
    tau: FiniteFloat = 4.0
    alpha: FiniteFloat = 0.5
    u_min: FiniteFloat = 0.0
    u_max: FiniteFloat = 100.0
