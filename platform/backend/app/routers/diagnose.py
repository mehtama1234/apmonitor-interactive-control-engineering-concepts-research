from fastapi import APIRouter, HTTPException
from ..kernel.layer_a_diagnose import compute_rga, diagnose_lpm, screen_excitation
from ..schemas import (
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
