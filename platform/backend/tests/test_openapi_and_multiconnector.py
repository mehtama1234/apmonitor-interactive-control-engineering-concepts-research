"""OpenAPI read-only safety contract & multi-connector runtime dispatch tests."""
from __future__ import annotations

import httpx
import pytest
from fastapi.testclient import TestClient

from app.connectors.opcua_bridge import OpcUaBridgeConnector
from app.main import app
from app.routers import ingest as ingest_router


FORBIDDEN_WRITE_TOKENS = ("actuate", "setpoint-write", "plant-command", "dcs-write", "plc-write", "override-valve")

REQUIRED_OPENAPI_PATHS = {
    "/api/v1/health",
    "/api/v1/ready",
    "/api/v1/metrics",
    "/api/v1/ingest/connectors",
    "/api/v1/ingest/tags",
    "/api/v1/ingest/window",
    "/api/v1/ingest/fleet-triage",
    "/api/v1/ingest/shift-handover",
    "/api/v1/diagnose/lpm",
    "/api/v1/diagnose/excitation",
    "/api/v1/diagnose/rga",
    "/api/v1/diagnose/cross-loop",
    "/api/v1/diagnose/drift",
    "/api/v1/diagnose/economic-dispatch",
    "/api/v1/diagnose/safety-shield",
    "/api/v1/cases",
    "/api/v1/cases/memory/query",
    "/api/v1/cases/audit/export",
}


def test_openapi_enforces_readonly_authority_boundary_and_core_routes():
    schema = app.openapi()
    paths = set(schema.get("paths", {}).keys())
    missing = REQUIRED_OPENAPI_PATHS - paths
    assert not missing, f"Missing required OpenAPI routes: {sorted(missing)}"

    for path in paths:
        lowered = path.lower()
        for forbidden in FORBIDDEN_WRITE_TOKENS:
            assert forbidden not in lowered, f"Forbidden plant-write path exposed in OpenAPI: {path}"


def test_multiconnector_unknown_and_unconfigured_handling(monkeypatch):
    monkeypatch.delenv("CONTROL_OS_PI_WEB_API_URL", raising=False)
    monkeypatch.delenv("CONTROL_OS_OPCUA_BRIDGE_URL", raising=False)
    client = TestClient(app)

    r_unknown = client.get("/api/v1/ingest/tags", params={"connector_id": "modbus_write"})
    assert r_unknown.status_code == 400
    assert "Unknown read-only connector" in r_unknown.json()["detail"]

    r_unconf = client.get("/api/v1/ingest/tags", params={"connector_id": "opcua_bridge"})
    assert r_unconf.status_code == 503
    assert "CONTROL_OS_OPCUA_BRIDGE_URL" in r_unconf.json()["detail"]

    r_pi_unconf = client.post(
        "/api/v1/ingest/window",
        json={"connector_id": "pi_web_api", "tag": "TIC-101"},
    )
    assert r_pi_unconf.status_code == 503


def test_multiconnector_runtime_dispatch_to_opcua_bridge():
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.method == "GET"
        if request.url.path == "/nodes":
            return httpx.Response(200, json={"nodes": [{"tag": "FIC-204"}, {"tag": "TIC-101"}]})
        if request.url.path == "/history":
            return httpx.Response(
                200,
                json={
                    "tag": "FIC-204",
                    "samples": [
                        {"ts": f"2026-12-13T00:0{i}:00Z", "pv": 50.0 + i * 0.2, "sp": 50.0, "op": 40.0 + i * 0.1, "quality": "Good"}
                        for i in range(10)
                    ],
                },
            )
        return httpx.Response(404)

    conn = OpcUaBridgeConnector("https://opcua.plant.local", transport=httpx.MockTransport(handler))
    ingest_router.set_connector_override_for_testing("opcua_bridge", conn)
    try:
        client = TestClient(app)
        tags_resp = client.get("/api/v1/ingest/tags", params={"connector_id": "opcua_bridge"})
        assert tags_resp.status_code == 200
        body = tags_resp.json()
        assert body["connector"] == "opcua_bridge"
        assert body["read_only"] is True
        assert body["tags"] == ["FIC-204", "TIC-101"]

        win_resp = client.post(
            "/api/v1/ingest/window",
            json={"connector_id": "opcua_bridge", "tag": "FIC-204", "max_samples": 100},
        )
        assert win_resp.status_code == 200
        win = win_resp.json()
        assert win["connector"] == "opcua_bridge"
        assert win["asset_tag"] == "FIC-204"
        assert win["sample_count"] == 10
        assert len(win["source_sha256"]) == 64
    finally:
        ingest_router.set_connector_override_for_testing("opcua_bridge", None)


def test_connector_override_rejects_writable_connector():
    class WritableMock:
        name = "bad_writer"
        read_only = False

    with pytest.raises(ValueError, match="read-only"):
        ingest_router.set_connector_override_for_testing("bad_writer", WritableMock())
