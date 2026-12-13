"""Read-only OPC-UA HTTP Bridge Historian Connector (strictly GET-only, HTTPS-enforced)."""
from __future__ import annotations

import hashlib
import json
import math
from urllib.parse import urlparse
import httpx

from .base import HistorianWindow


def _is_loopback(host: str) -> bool:
    return host.lower() in {"localhost", "127.0.0.1", "::1"}


class OpcUaBridgeConnector:
    """Strict read-only OPC-UA HTTP subscription bridge (zero write/method-call paths)."""

    name = "opcua_bridge"
    read_only = True

    def __init__(
        self,
        base_url: str,
        bearer_token: str = "",
        timeout_s: float = 10.0,
        transport: httpx.BaseTransport | None = None,
    ):
        parsed = urlparse(base_url.strip())
        if parsed.scheme not in {"http", "https"} or not parsed.hostname:
            raise ValueError("OPC-UA bridge base_url must be a valid HTTP(S) URL")
        if parsed.scheme != "https" and not _is_loopback(parsed.hostname):
            raise ValueError("Remote OPC-UA bridge endpoints require HTTPS")
        self.base_url = base_url.rstrip("/")
        self._headers = {"Accept": "application/json"}
        if bearer_token.strip():
            self._headers["Authorization"] = f"Bearer {bearer_token.strip()}"
        self._timeout = timeout_s
        self._transport = transport

    def _client(self) -> httpx.Client:
        return httpx.Client(
            base_url=self.base_url,
            headers=self._headers,
            timeout=self._timeout,
            transport=self._transport,
        )

    def list_tags(self) -> list[str]:
        with self._client() as client:
            resp = client.get("/nodes")
            resp.raise_for_status()
            nodes = resp.json().get("nodes", [])
            return sorted(
                str(n["tag"])
                for n in nodes
                if isinstance(n, dict) and n.get("tag")
            )

    def fetch_window(
        self,
        tag: str,
        start_utc: str | None = None,
        end_utc: str | None = None,
        max_samples: int = 5000,
    ) -> HistorianWindow:
        params: dict[str, str | int] = {"tag": tag, "max_samples": max_samples}
        if start_utc:
            params["start_utc"] = start_utc
        if end_utc:
            params["end_utc"] = end_utc

        with self._client() as client:
            resp = client.get("/history", params=params)
            resp.raise_for_status()
            raw_bytes = resp.content
            payload = resp.json()

        samples = payload.get("samples", [])
        timestamps: list[str] = []
        pv: list[float] = []
        sp: list[float] = []
        op: list[float] = []
        rejected = 0
        for row in samples[:max_samples]:
            if not isinstance(row, dict):
                rejected += 1
                continue
            try:
                v_pv = float(row["pv"])
                v_sp = float(row.get("sp", v_pv))
                v_op = float(row.get("op", 50.0))
            except (KeyError, TypeError, ValueError):
                rejected += 1
                continue
            if not (math.isfinite(v_pv) and math.isfinite(v_sp) and math.isfinite(v_op)):
                rejected += 1
                continue
            timestamps.append(str(row.get("ts", "")))
            pv.append(v_pv)
            sp.append(v_sp)
            op.append(v_op)

        if len(pv) < 2:
            raise ValueError(f"OPC-UA bridge returned fewer than 2 finite samples for tag '{tag}'")

        canonical = json.dumps(
            {"tag": tag, "timestamps": timestamps, "pv": pv, "sp": sp, "op": op},
            separators=(",", ":"),
        ).encode("utf-8")
        digest = hashlib.sha256(raw_bytes or canonical).hexdigest()
        return HistorianWindow(
            connector=self.name,
            asset_tag=tag,
            source_name=f"opcua_bridge:{tag}",
            source_sha256=digest,
            start_utc=timestamps[0] or start_utc,
            end_utc=timestamps[-1] or end_utc,
            sample_count=len(pv),
            quality_rejected=rejected,
            timestamps_utc=timestamps,
            pv=pv,
            sp=sp,
            op=op,
            manual=bool(payload.get("manual", False)),
        )
