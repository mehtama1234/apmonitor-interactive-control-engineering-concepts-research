import math
from fastapi import APIRouter, HTTPException
from ..kernel.layer_a_diagnose import (
    analyze_cross_loop_lead_lag,
    compute_rga,
    diagnose_lpm,
    screen_excitation,
)
from ..kernel.drift_audit import audit_regime_drift
from ..kernel.economic_dispatch import plan_economic_dispatch
from ..kernel.remediation import counterfactual_feedforward_replay
from ..kernel.safety_audit import audit_safety_shield
from ..schemas import (
    CounterfactualReplayRequest,
    CrossLoopDiagnosisRequest,
    DriftAuditRequest,
    EconomicDispatchRequest,
    SafetyShieldAuditRequest,
    RGADiagnosisRequest,
    RGADiagnosisResponse,
    ExcitationRequest,
    LPMDiagnosisRequest,
    LPMDiagnosisResponse,
)

router = APIRouter(prefix="/diagnose")


def checked(function, *args):
    try:
        return function(*args)
    except ValueError as error:
        raise HTTPException(422, str(error)) from error


@router.post("/rga", response_model=RGADiagnosisResponse)
def rga(request: RGADiagnosisRequest):
    return checked(
        compute_rga,
        request.G,
        request.conversion,
        request.next_conversion,
        request.feed_step_pct,
    )


@router.post("/lpm", response_model=LPMDiagnosisResponse)
def lpm(request: LPMDiagnosisRequest):
    return {"classification": checked(diagnose_lpm, request.model_dump())}


@router.post("/excitation")
def excitation(request: ExcitationRequest):
    return checked(screen_excitation, request.u_series, request.y_series)


@router.post("/cross-loop")
def cross_loop(request: CrossLoopDiagnosisRequest):
    payload = {k: v.model_dump() for k, v in request.loops.items()}
    return checked(analyze_cross_loop_lead_lag, payload, request.max_lag)


@router.post("/counterfactual")
def counterfactual(request: CounterfactualReplayRequest):
    return checked(
        counterfactual_feedforward_replay,
        request.upstream_pv,
        request.downstream_pv,
        request.downstream_sp,
        request.lead_samples,
        request.safety_hi,
        request.u_min,
        request.u_max,
    )


@router.post("/drift")
def drift(request: DriftAuditRequest):
    return checked(
        audit_regime_drift,
        request.baseline_pv,
        request.baseline_sp,
        request.current_pv,
        request.current_sp,
        request.baseline_op,
        request.current_op,
    )


@router.post("/economic-dispatch")
def economic_dispatch(request: EconomicDispatchRequest):
    return checked(
        plan_economic_dispatch,
        request.prices,
        request.soc,
        request.reserve,
        request.max_move,
        request.ramp,
        request.contingency_hour,
        request.contingency_draw,
    )


@router.post("/safety-shield")
def safety_shield(request: SafetyShieldAuditRequest):
    return checked(
        audit_safety_shield,
        request.pv,
        request.sp,
        request.safety_hi,
        request.tau,
        request.alpha,
        request.u_min,
        request.u_max,
    )


@router.get("/fleet-demo")
def fleet_demo():
    """Deterministic demonstration windows. Classify every window through Layer A."""
    records = []
    for index in range(120):
        phase = index * 0.37
        wave = [math.sin(i + phase) for i in range(32)]
        output = [50 + 4 * value for value in wave]
        pv = [50 + value for value in wave]
        pattern = index % 6
        if pattern == 0:
            pv = [50.0] * len(wave)
        elif pattern == 2:
            output = [100.0] * len(wave)
        elif pattern == 3:
            pv = [50 + i // 8 for i in range(len(wave))]
        inputs = {"u": output, "y": pv, "manual": pattern == 1}
        if pattern == 5:
            inputs["disturbance"] = wave
        records.append({
            "id": f"SIM-{index + 1:03}",
            "classification": diagnose_lpm(inputs),
            "output": output,
            "pv": pv,
        })
    return records
