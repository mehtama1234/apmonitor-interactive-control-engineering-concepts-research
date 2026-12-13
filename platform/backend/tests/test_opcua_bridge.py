"""Unit tests for the read-only OPC-UA HTTP Bridge Historian Connector."""

import json
import httpx
import pytest

from app.connectors.opcua_bridge import OpcUaBridgeConnector


def test_opcua_bridge_requires_https_for_remote_hosts():
    with pytest.raises(ValueError, match="HTTPS"):
        OpcUaBridgeConnector("http://opcua.plant.internal")
    conn = OpcUaBridgeConnector("http://127.0.0.1:8090")
    assert conn.read_only is True
    assert not hasattr(conn, "write_setpoint")


def test_opcua_bridge_list_tags_and_fetch_window_with_sha256():
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/nodes":
            return httpx.Response(
                200,
                json={"nodes": [{"tag": "TIC-201"}, {"tag": "FIC-104"}]},
            )
        if request.url.path == "/history":
            payload = {
                "samples": [
                    {"ts": "2026-12-13T00:00:00Z", "pv": 70.1, "sp": 70.0, "op": 45.0},
                    {"ts": "2026-12-13T00:01:00Z", "pv": "NaN", "sp": 70.0, "op": 45.0},
                    {"ts": "2026-12-13T00:02:00Z", "pv": 70.4, "sp": 70.0, "op": 46.2},
                    {"ts": "2026-12-13T00:03:00Z", "pv": 70.2, "sp": 70.0, "op": 45.8},
                ]
            }
            return httpx.Response(200, content=json.dumps(payload).encode("utf-8"), headers={"content-type": "application/json"})
        return httpx.Response(404)

    transport = httpx.MockTransport(handler)
    conn = OpcUaBridgeConnector("https://opcua.plant.internal", bearer_token="tok", transport=transport)
    assert conn.list_tags() == ["FIC-104", "TIC-201"]

    win = conn.fetch_window("TIC-201")
    assert win.asset_tag == "TIC-201"
    assert win.sample_count == 3
    assert win.quality_rejected == 1  # NaN row rejected cleanly
    assert len(win.pv) == 3
    assert len(win.source_sha256) == 64
    assert win.source_name == "opcua_bridge:TIC-201"
