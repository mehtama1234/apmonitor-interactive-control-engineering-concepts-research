"""Site-scoped Durable Plant Case Vault, Revision Lineage, Audit Log, and Memory API."""
from __future__ import annotations

from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

from ..vault.auth import ActorIdentity, require_actor, require_writer
from ..vault.store import PlantCaseVault

router = APIRouter(prefix="/cases", tags=["cases"])

_default_vault: PlantCaseVault | None = None


def get_vault() -> PlantCaseVault:
    global _default_vault
    if _default_vault is None:
        _default_vault = PlantCaseVault()
    return _default_vault


def set_vault_for_testing(vault: PlantCaseVault) -> None:
    global _default_vault
    _default_vault = vault


class CaseCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    bundle: dict[str, Any]
    reason: str = Field(default="Initial case submission", max_length=400)


class CaseRevisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    bundle: dict[str, Any]
    parent_sha256: str = Field(min_length=64, max_length=64)
    reason: str = Field(min_length=3, max_length=400)


@router.get("")
def list_cases(actor: ActorIdentity = Depends(require_actor)):
    return get_vault().list_cases(actor)


@router.post("", status_code=201)
def create_case(request: CaseCreateRequest, actor: ActorIdentity = Depends(require_writer)):
    try:
        return get_vault().create_case(request.bundle, actor, request.reason)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except FileExistsError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.get("/memory/query")
def query_memory(
    tag: str = Query(default="", max_length=120),
    text: str = Query(default="", max_length=240),
    signature: str = Query(default="", max_length=120),
    exclude_simulated_only: bool = Query(default=True),
    actor: ActorIdentity = Depends(require_actor),
):
    return get_vault().query_memory(
        actor,
        tag=tag,
        text=text,
        signature=signature,
        exclude_simulated_only=exclude_simulated_only,
    )


@router.get("/{case_id}")
def get_case(case_id: str, actor: ActorIdentity = Depends(require_actor)):
    try:
        return get_vault().get_case(case_id, actor)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/{case_id}/revisions", status_code=201)
def append_revision(
    case_id: str,
    request: CaseRevisionRequest,
    actor: ActorIdentity = Depends(require_writer),
):
    try:
        return get_vault().append_revision(
            case_id,
            request.bundle,
            request.parent_sha256,
            actor,
            request.reason,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


class CaseWithdrawRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: str = Field(min_length=3, max_length=400)


@router.post("/{case_id}/withdraw")
def withdraw_case(
    case_id: str,
    request: CaseWithdrawRequest,
    actor: ActorIdentity = Depends(require_writer),
):
    try:
        return get_vault().withdraw_case(case_id, actor, request.reason)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/{case_id}/audit-log")
def get_audit_log(case_id: str, actor: ActorIdentity = Depends(require_actor)):
    return get_vault().get_audit_log(case_id, actor)
