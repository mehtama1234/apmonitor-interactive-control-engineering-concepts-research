"""Site-scoped Durable Plant Case Vault, Revision Lineage, Audit Log, and Memory API."""
from __future__ import annotations

import hashlib
import json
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


@router.get("/audit/export")
def export_site_compliance_audit(actor: ActorIdentity = Depends(require_actor)):
    """Export a tamper-evident, site-scoped compliance summary of vaulted cases."""
    vault = get_vault()
    listing = vault.list_cases(actor)
    cases = listing.get("cases", []) if isinstance(listing, dict) else []
    active_cases = [c for c in cases if c.get("status") != "withdrawn"]
    withdrawn_cases = [c for c in cases if c.get("status") == "withdrawn"]
    total_revisions = sum(int(c.get("revision_count", 1) or 1) for c in cases)
    canonical = {
        "schema": "control-os.vault-compliance-export.v1",
        "site_id": actor.site_id,
        "exported_by": actor.actor_id,
        "actor_role": actor.role,
        "authority_boundary": "Strict read-only governance export. Case records are append-only and site-isolated.",
        "counts": {
            "total_cases": len(cases),
            "active_cases": len(active_cases),
            "withdrawn_cases": len(withdrawn_cases),
            "total_revisions": total_revisions,
        },
        "cases": [
            {
                "case_id": c.get("case_id"),
                "status": c.get("status", "active"),
                "revision_count": int(c.get("revision_count", 1) or 1),
                "head_sha256": c.get("head_sha256") or c.get("latest_sha256"),
                "updated_at": c.get("updated_at"),
            }
            for c in sorted(cases, key=lambda item: str(item.get("case_id", "")))
        ],
    }
    digest = hashlib.sha256(
        json.dumps(canonical, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    return {**canonical, "export_sha256": digest}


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
