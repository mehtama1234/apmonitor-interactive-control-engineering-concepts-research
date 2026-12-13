"""Pluggable read-only historian connector registry for modular site integrations."""

from __future__ import annotations

from dataclasses import dataclass
import os
from typing import Any, Callable


@dataclass(frozen=True)
class ConnectorDescriptor:
    connector_id: str
    display_name: str
    read_only: bool
    protocol: str
    config_env_vars: tuple[str, ...]
    status_check: Callable[[], dict[str, Any]]


class ConnectorRegistry:
    """Registry of read-only plant historian connectors."""

    def __init__(self) -> None:
        self._connectors: dict[str, ConnectorDescriptor] = {}

    def register(self, descriptor: ConnectorDescriptor) -> None:
        if not descriptor.read_only:
            raise ValueError("Control OS connector registry only accepts strictly read-only connectors.")
        self._connectors[descriptor.connector_id] = descriptor

    def get(self, connector_id: str) -> ConnectorDescriptor | None:
        return self._connectors.get(connector_id)

    def list_status(self) -> list[dict[str, Any]]:
        out = []
        for cid in sorted(self._connectors):
            d = self._connectors[cid]
            status = d.status_check()
            out.append({
                "connector_id": d.connector_id,
                "display_name": d.display_name,
                "read_only": d.read_only,
                "protocol": d.protocol,
                "config_env_vars": list(d.config_env_vars),
                **status,
            })
        return out


def _dropzone_status() -> dict[str, Any]:
    root = os.getenv("CONTROL_OS_DROPZONE_DIR", "").strip()
    return {"configured": bool(root), "mode": "filesystem-csv-readonly"}


def _pi_web_api_status() -> dict[str, Any]:
    url = os.getenv("CONTROL_OS_PI_WEB_API_URL", "").strip()
    return {"configured": bool(url), "mode": "https-rest-get-only"}


def _opcua_bridge_status() -> dict[str, Any]:
    url = os.getenv("CONTROL_OS_OPCUA_BRIDGE_URL", "").strip()
    return {"configured": bool(url), "mode": "readonly-subscription-bridge"}


default_connector_registry = ConnectorRegistry()
default_connector_registry.register(
    ConnectorDescriptor(
        connector_id="csv_dropzone",
        display_name="Read-Only CSV Historian Dropzone",
        read_only=True,
        protocol="filesystem",
        config_env_vars=("CONTROL_OS_DROPZONE_DIR",),
        status_check=_dropzone_status,
    )
)
default_connector_registry.register(
    ConnectorDescriptor(
        connector_id="pi_web_api",
        display_name="AVEVA PI Web API (Read-Only GET)",
        read_only=True,
        protocol="https",
        config_env_vars=("CONTROL_OS_PI_WEB_API_URL", "CONTROL_OS_PI_WEB_API_TOKEN"),
        status_check=_pi_web_api_status,
    )
)
default_connector_registry.register(
    ConnectorDescriptor(
        connector_id="opcua_bridge",
        display_name="OPC-UA Read-Only Telemetry Bridge",
        read_only=True,
        protocol="opcua-http-bridge",
        config_env_vars=("CONTROL_OS_OPCUA_BRIDGE_URL",),
        status_check=_opcua_bridge_status,
    )
)
