from fastapi import APIRouter, HTTPException
from ..adapters.lab_sandbox_adapter import run
from ..schemas import SandboxRunRequest, SandboxRunResponse

router = APIRouter()


@router.post("/sandbox/{lab_id}/run", response_model=SandboxRunResponse)
def sandbox(lab_id: str, request: SandboxRunRequest):
    try:
        return run(lab_id, request.params)
    except KeyError as error:
        raise HTTPException(404, "Unknown lab") from error
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
