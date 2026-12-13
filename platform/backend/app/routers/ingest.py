"""Read-only Historian Ingest API (zero write or plant-command endpoints)."""
from __future__ import annotations

import os
from typing import Any
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

from ..connectors.dropzone import CsvDropzoneConnector
from ..connectors.registry import default_connector_registry
from ..kernel.fleet_triage import build_shift_handover_brief, triage_fleet_batch

router = APIRouter(prefix="/ingest", tags=["ingest"])

_default_connector: CsvDropzoneConnector | None = None
_connector_overrides: dict[str, Any] = {}


def get_connector() -> CsvDropzoneConnector:
    global _default_connector
    if _default_connector is None:
        _default_connector = CsvDropzoneConnector()
    return _default_connector


def set_connector_for_testing(connector: CsvDropzoneConnector) -> None:
    global _default_connector
    _default_connector = connector


def set_connector_override_for_testing(connector_id: str, connector: Any | None) -> None:
    if connector is None:
        _connector_overrides.pop(connector_id, None)
    else:
        if not getattr(connector, "read_only", False):
            raise ValueError("Control OS ingest only permits strictly read-only connectors.")
        _connector_overrides[connector_id] = connector


def resolve_connector(connector_id: str = "csv_dropzone") -> Any:
    cid = (connector_id or "csv_dropzone").strip()
    if cid in _connector_overrides:
        return _connector_overrides[cid]
    if cid == "csv_dropzone":
        return get_connector()
    if cid == "pi_web_api":
        url = os.getenv("CONTROL_OS_PI_WEB_API_URL", "").strip()
        if not url:
            raise HTTPException(
                status_code=503,
                detail="Connector 'pi_web_api' is not configured (set CONTROL_OS_PI_WEB_API_URL).",
            )
        try:
            from ..connectors.pi_web_api import PIWebApiConnector
        except ModuleNotFoundError as exc:
            raise HTTPException(
                status_code=503,
                detail="Connector 'pi_web_api' requires optional dependency 'httpx'.",
            ) from exc
        token = os.getenv("CONTROL_OS_PI_WEB_API_TOKEN", "").strip()
        return PIWebApiConnector(base_url=url, bearer_token=token)
    if cid == "opcua_bridge":
        url = os.getenv("CONTROL_OS_OPCUA_BRIDGE_URL", "").strip()
        if not url:
            raise HTTPException(
                status_code=503,
                detail="Connector 'opcua_bridge' is not configured (set CONTROL_OS_OPCUA_BRIDGE_URL).",
            )
        try:
            from ..connectors.opcua_bridge import OpcUaBridgeConnector
        except ModuleNotFoundError as exc:
            raise HTTPException(
                status_code=503,
                detail="Connector 'opcua_bridge' requires optional dependency 'httpx'.",
            ) from exc
        token = os.getenv("CONTROL_OS_OPCUA_BRIDGE_TOKEN", "").strip()
        return OpcUaBridgeConnector(base_url=url, bearer_token=token)
    raise HTTPException(
        status_code=400,
        detail=f"Unknown read-only connector '{cid}'. Supported: csv_dropzone, pi_web_api, opcua_bridge.",
    )


class IngestWindowRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    connector_id: str = Field(default="csv_dropzone", min_length=1, max_length=64)
    tag: str = Field(min_length=1, max_length=120)
    start_utc: str | None = None
    end_utc: str | None = None
    max_samples: int = Field(default=5000, ge=8, le=30000)


class FleetLoopItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tag: str = Field(min_length=1, max_length=120)
    pv: list[float]
    sp: list[float]
    op: list[float]
    manual: bool = False
    u_min: float = 0.0
    u_max: float = 100.0
    followup_pv: list[float] | None = None
    followup_sp: list[float] | None = None
    followup_op: list[float] | None = None


class FleetTriageBatchRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    loops: list[FleetLoopItem] = Field(min_length=1, max_length=64)


@router.get("/connectors")
def list_connectors():
    conn = get_connector()
    return {
        "authority_boundary": "Strict read-only historian ingest. No plant command or write endpoints exist.",
        "connectors": [
            {
                "name": conn.name,
                "read_only": conn.read_only,
                "available_tags": len(conn.list_tags()),
            }
        ],
        "registered_connectors": default_connector_registry.list_status(),
    }


@router.get("/tags")
def list_tags(connector_id: str = Query(default="csv_dropzone", min_length=1, max_length=64)):
    conn = resolve_connector(connector_id)
    return {"connector": conn.name, "read_only": conn.read_only, "tags": conn.list_tags()}


@router.post("/window")
def fetch_window(request: IngestWindowRequest):
    conn = resolve_connector(request.connector_id)
    try:
        return conn.fetch_window(
            tag=request.tag,
            start_utc=request.start_utc,
            end_utc=request.end_utc,
            max_samples=request.max_samples,
        ).to_dict()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/fleet-triage")
def fleet_triage(request: FleetTriageBatchRequest):
    try:
        payload: list[dict[str, Any]] = [item.model_dump() for item in request.loops]
        return triage_fleet_batch(payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/dropzone-triage")
def dropzone_triage():
    conn = get_connector()
    loops: list[dict[str, Any]] = []
    skipped: list[dict[str, str]] = []
    hashes: dict[str, str] = {}
    for tag in conn.list_tags()[:64]:
        try:
            win = conn.fetch_window(tag, max_samples=5000)
            loops.append({
                "tag": win.asset_tag,
                "pv": win.pv,
                "sp": win.sp,
                "op": win.op,
                "manual": win.manual,
            })
            hashes[win.asset_tag] = win.source_sha256
        except Exception as exc:
            skipped.append({"tag": tag, "reason": str(exc)})
    if not loops:
        raise HTTPException(status_code=422, detail="No compatible single-loop tags available in read-only connector")
    report = triage_fleet_batch(loops)
    for item in report["loops"]:
        item["source_sha256"] = hashes.get(item["tag"])
    report["connector"] = conn.name
    report["read_only"] = conn.read_only
    report["skipped_tags"] = skipped
    return report


class ShiftHandoverRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    shift_label: str = Field(default="Shift Handover", min_length=1, max_length=120)
    unit_name: str = Field(default="Plant Unit", min_length=1, max_length=120)
    loops: list[FleetLoopItem] = Field(min_length=1, max_length=64)


@router.post("/shift-handover")
def shift_handover(request: ShiftHandoverRequest):
    try:
        payload: list[dict[str, Any]] = [item.model_dump() for item in request.loops]
        return build_shift_handover_brief(
            payload,
            shift_label=request.shift_label,
            unit_name=request.unit_name,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
