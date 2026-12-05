from typing import Annotated, Any, Literal
from pydantic import BaseModel, ConfigDict, Field, FiniteFloat, model_validator
from .analysis_limits import MAX_CROSS_LOOP_COUNT, MAX_DIAGNOSIS_SAMPLES, assert_cross_loop_work


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


def _require_aligned(**series: list[float]) -> int:
    lengths = {name: len(values) for name, values in series.items()}
    if len(set(lengths.values())) > 1:
        detail = ", ".join(f"{name}={length}" for name, length in lengths.items())
        raise ValueError(f"Input series must be aligned ({detail})")
    return next(iter(lengths.values()), 0)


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
    G: list[Annotated[list[FiniteFloat], Field(max_length=7)]] = Field(max_length=7)
    conversion: FiniteFloat | None = None
    next_conversion: FiniteFloat | None = None
    feed_step_pct: FiniteFloat = 0.0

    @model_validator(mode="after")
    def validate_gain_matrix_and_conversion_pair(self):
        order = len(self.G)
        if not 1 <= order <= 7 or any(len(row) != order for row in self.G):
            raise ValueError("G must be a square matrix of order 1 through 7")
        if (self.conversion is None) != (self.next_conversion is None):
            raise ValueError("conversion and next_conversion must be supplied together")
        if self.conversion is not None and not (
            0 < self.conversion < 1
            and 0 < self.next_conversion <= 1
            and self.feed_step_pct > -100
        ):
            raise ValueError("Supply physical conversions and a feed step greater than -100%")
        return self


class RGADiagnosisResponse(BaseModel):
    rga: list[list[float]]
    pairing: list[int]
    negative_pairs: list[list[int]]
    recycle_snowball_risk: str


class ExcitationRequest(Request):
    u_series: list[FiniteFloat] = Field(min_length=8, max_length=MAX_DIAGNOSIS_SAMPLES)
    y_series: list[FiniteFloat] = Field(min_length=8, max_length=MAX_DIAGNOSIS_SAMPLES)

    @model_validator(mode="after")
    def validate_aligned_series(self):
        _require_aligned(u_series=self.u_series, y_series=self.y_series)
        return self


class LPMDiagnosisRequest(Request):
    u: list[FiniteFloat] = Field(min_length=8, max_length=MAX_DIAGNOSIS_SAMPLES)
    y: list[FiniteFloat] = Field(min_length=8, max_length=MAX_DIAGNOSIS_SAMPLES)
    manual: bool = False
    u_min: FiniteFloat = 0
    u_max: FiniteFloat = 100
    disturbance: list[FiniteFloat] | None = Field(default=None, max_length=MAX_DIAGNOSIS_SAMPLES)

    @model_validator(mode="after")
    def validate_process_context(self):
        _require_aligned(u=self.u, y=self.y)
        if self.disturbance is not None:
            _require_aligned(y=self.y, disturbance=self.disturbance)
        if self.u_max <= self.u_min:
            raise ValueError("u_max must exceed u_min")
        return self


class LPMDiagnosisResponse(BaseModel):
    classification: str


class CatalogOverviewResponse(BaseModel):
    cards: list[dict[str, Any]]
    papers: list[dict[str, str]]
    labs: list[dict[str, Any]]


class CrossLoopSeries(Request):
    pv: list[FiniteFloat] = Field(min_length=24, max_length=MAX_DIAGNOSIS_SAMPLES)
    sp: list[FiniteFloat] = Field(min_length=24, max_length=MAX_DIAGNOSIS_SAMPLES)

    @model_validator(mode="after")
    def validate_aligned_series(self):
        _require_aligned(pv=self.pv, sp=self.sp)
        return self


class CrossLoopDiagnosisRequest(Request):
    loops: dict[Annotated[str, Field(min_length=1, max_length=128)], CrossLoopSeries] = Field(
        min_length=2, max_length=MAX_CROSS_LOOP_COUNT
    )
    max_lag: int = Field(default=12, ge=1, le=60)

    @model_validator(mode="after")
    def enforce_compute_budget(self):
        samples = max((len(loop.pv) for loop in self.loops.values()), default=0)
        if any(len(loop.pv) != samples for loop in self.loops.values()):
            raise ValueError("All loops must use the same aligned sample window")
        assert_cross_loop_work(len(self.loops), samples, self.max_lag)
        return self


class CounterfactualReplayRequest(Request):
    upstream_pv: list[FiniteFloat] = Field(min_length=24, max_length=MAX_DIAGNOSIS_SAMPLES)
    downstream_pv: list[FiniteFloat] = Field(min_length=24, max_length=MAX_DIAGNOSIS_SAMPLES)
    downstream_sp: list[FiniteFloat] = Field(min_length=24, max_length=MAX_DIAGNOSIS_SAMPLES)
    lead_samples: int = Field(default=2, ge=1, le=60)
    safety_hi: FiniteFloat | None = None
    u_min: FiniteFloat = 0.0
    u_max: FiniteFloat = 100.0

    @model_validator(mode="after")
    def validate_replay_window(self):
        length = _require_aligned(
            upstream_pv=self.upstream_pv,
            downstream_pv=self.downstream_pv,
            downstream_sp=self.downstream_sp,
        )
        if self.lead_samples >= length // 2:
            raise ValueError("lead_samples must be less than half the aligned window")
        if self.u_max <= self.u_min:
            raise ValueError("u_max must exceed u_min")
        return self


class DriftAuditRequest(Request):
    baseline_pv: list[FiniteFloat] = Field(min_length=16, max_length=MAX_DIAGNOSIS_SAMPLES)
    baseline_sp: list[FiniteFloat] = Field(min_length=16, max_length=MAX_DIAGNOSIS_SAMPLES)
    current_pv: list[FiniteFloat] = Field(min_length=16, max_length=MAX_DIAGNOSIS_SAMPLES)
    current_sp: list[FiniteFloat] = Field(min_length=16, max_length=MAX_DIAGNOSIS_SAMPLES)
    baseline_op: list[FiniteFloat] | None = Field(default=None, max_length=MAX_DIAGNOSIS_SAMPLES)
    current_op: list[FiniteFloat] | None = Field(default=None, max_length=MAX_DIAGNOSIS_SAMPLES)

    @model_validator(mode="after")
    def validate_regime_windows(self):
        _require_aligned(baseline_pv=self.baseline_pv, baseline_sp=self.baseline_sp)
        _require_aligned(current_pv=self.current_pv, current_sp=self.current_sp)
        if self.baseline_op is not None:
            _require_aligned(baseline_pv=self.baseline_pv, baseline_op=self.baseline_op)
        if self.current_op is not None:
            _require_aligned(current_pv=self.current_pv, current_op=self.current_op)
        return self


class EconomicDispatchRequest(Request):
    prices: list[FiniteFloat] = Field(min_length=4, max_length=72)
    soc: FiniteFloat = 0.5
    reserve: FiniteFloat = 0.25
    max_move: FiniteFloat = 0.1
    ramp: FiniteFloat = 0.05
    contingency_hour: int | None = None
    contingency_draw: FiniteFloat = 0.20

    @model_validator(mode="after")
    def validate_contingency_window(self):
        if self.contingency_hour is not None and not 0 <= self.contingency_hour < len(self.prices):
            raise ValueError("contingency_hour must identify an hour in the price horizon")
        return self


class SafetyShieldAuditRequest(Request):
    pv: list[FiniteFloat] = Field(min_length=20, max_length=MAX_DIAGNOSIS_SAMPLES)
    sp: list[FiniteFloat] = Field(min_length=20, max_length=MAX_DIAGNOSIS_SAMPLES)
    safety_hi: FiniteFloat
    tau: FiniteFloat = 4.0
    alpha: FiniteFloat = 0.5
    u_min: FiniteFloat = 0.0
    u_max: FiniteFloat = 100.0

    @model_validator(mode="after")
    def validate_safety_window(self):
        _require_aligned(pv=self.pv, sp=self.sp)
        if self.tau <= 0 or self.alpha <= 0 or self.u_max <= self.u_min:
            raise ValueError("tau, alpha and actuator bounds must be positive and ordered")
        if self.safety_hi <= min(self.sp):
            raise ValueError("safety_hi must sit strictly above the minimum setpoint")
        return self
