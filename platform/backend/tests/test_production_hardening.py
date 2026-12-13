"""Tests for Control OS production hardening: observability, security headers, rate limiting, and connector registry."""

from fastapi.testclient import TestClient
import pytest

from app.connectors.registry import ConnectorDescriptor, ConnectorRegistry
from app.core.config import load_settings
from app.core.security import rate_limiter
from app.main import app


client = TestClient(app)


def test_request_id_and_security_headers():
    res = client.get("/api/v1/health", headers={"X-Request-ID": "trace-abc-123"})
    assert res.status_code == 200
    assert res.headers["X-Request-ID"] == "trace-abc-123"
    assert res.headers["X-Content-Type-Options"] == "nosniff"
    assert res.headers["X-Frame-Options"] == "DENY"
    assert res.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert res.headers["Cache-Control"] == "no-store"


def test_prometheus_metrics_endpoint():
    client.get("/api/v1/health")
    res = client.get("/api/v1/metrics")
    assert res.status_code == 200
    assert "text/plain" in res.headers["content-type"]
    assert "control_os_info{" in res.text
    assert "control_os_http_requests_total{" in res.text
    assert "control_os_uptime_seconds " in res.text


def test_rate_limiting_enforced_when_configured(monkeypatch):
    rate_limiter.reset()
    monkeypatch.setenv("CONTROL_OS_RATE_LIMIT_RPM", "2")
    try:
        r1 = client.get("/api/v1/ingest/connectors")
        r2 = client.get("/api/v1/ingest/connectors")
        r3 = client.get("/api/v1/ingest/connectors")
        assert r1.status_code == 200
        assert r2.status_code == 200
        assert r3.status_code == 429
        assert r3.headers.get("Retry-After") == "60"
    finally:
        rate_limiter.reset()


def test_connector_registry_endpoint_and_readonly_invariant():
    res = client.get("/api/v1/ingest/connectors")
    assert res.status_code == 200
    body = res.json()
    assert "read-only" in body["authority_boundary"].lower()
    ids = {c["connector_id"] for c in body["registered_connectors"]}
    assert {"csv_dropzone", "pi_web_api", "opcua_bridge"}.issubset(ids)
    assert all(c["read_only"] is True for c in body["registered_connectors"])

    reg = ConnectorRegistry()
    with pytest.raises(ValueError, match="strictly read-only"):
        reg.register(
            ConnectorDescriptor(
                connector_id="illegal_writer",
                display_name="Writer",
                read_only=False,
                protocol="opcua",
                config_env_vars=(),
                status_check=lambda: {"configured": False},
            )
        )


def test_settings_multi_origin_cors_parsing(monkeypatch):
    monkeypatch.setenv("CONTROL_OS_CORS_ORIGINS", "https://plant-a.example.com/, https://plant-b.example.com")
    s = load_settings()
    assert "https://plant-a.example.com" in s.cors_origins
    assert "https://plant-b.example.com" in s.cors_origins
