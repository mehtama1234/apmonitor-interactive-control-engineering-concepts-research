"""Read-only OSIsoft PI Web API Historian Connector (strictly GET-only, HTTPS-enforced)."""
from __future__ import annotations

import hashlib
import json
import math
from urllib.parse import urlparse
import httpx

from .base import HistorianWindow


def _is_loopback(host: str) -> bool:
    return host.lower() in {"localhost", "127.0.0.1", "::1"}


class PIWebApiConnector:
    """Strict read-only PI Web API connector (zero POST/PUT/PATCH/DELETE methods)."""

    name = "pi_web_api"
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
            raise ValueError("PI Web API base_url must be a valid HTTP(S) URL")
        if parsed.scheme != "https" and not _is_loopback(parsed.hostname):
            raise ValueError("Remote PI Web API endpoints require HTTPS")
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
            resp = client.get("/points")
            resp.raise_for_status()
            items = resp.json().get("Items", [])
            return sorted(str(item["Name"]) for item in items if isinstance(item, dict) and item.get("Name"))

    def fetch_window(
        self,
        tag: str,
        start_utc: str | None = None,
        end_utc: str | None = None,
        max_samples: int = 10_000,
    ) -> HistorianWindow:
        clean = tag.strip()
        if not clean:
            raise ValueError("PI tag name is required")
        with self._client() as client:
            pt_resp = client.get("/points", params={"nameFilter": clean})
            pt_resp.raise_for_status()
            items = pt_resp.json().get("Items", [])
            match = next((it for it in items if isinstance(it, dict) and it.get("Name") == clean), None)
            if match is None or not match.get("WebId"):
                raise FileNotFoundError(f"PI tag '{clean}' not found")
            web_id = str(match["WebId"])

            params: dict[str, object] = {"maxCount": max_samples}
            if start_utc:
                params["startTime"] = start_utc
            if end_utc:
                params["endTime"] = end_utc
            rec_resp = client.get(f"/streams/{web_id}/recorded", params=params)
            rec_resp.raise_for_status()
            raw_bytes = rec_resp.content
            digest = hashlib.sha256(raw_bytes).hexdigest()
            records = json.loads(raw_bytes.decode("utf-8")).get("Items", [])

        ts_list: list[str] = []
        pv_list: list[float] = []
        sp_list: list[float] = []
        op_list: list[float] = []
        rejected = 0

        for item in records:
            if not isinstance(item, dict):
                rejected += 1
                continue
            if item.get("Good") is False:
                rejected += 1
                continue
            val = item.get("Value")
            ts = str(item.get("Timestamp") or "").strip()
            if not isinstance(val, (int, float)) or not math.isfinite(float(val)) or not ts:
                rejected += 1
                continue
            ts_list.append(ts)
            pv_list.append(float(val))
            sp_list.append(float(item.get("Setpoint", val)))
            op_list.append(float(item.get("Output", 50.0)))

        if len(pv_list) < 8:
            raise ValueError("PI Web API window returned fewer than 8 good samples")

        return HistorianWindow(
            connector=self.name,
            asset_tag=clean,
            source_name=f"pi:{clean}",
            source_sha256=digest,
            start_utc=ts_list[0],
            end_utc=ts_list[-1],
            sample_count=len(pv_list),
            quality_rejected=rejected,
            timestamps_utc=ts_list,
            pv=pv_list,
            sp=sp_list,
            op=op_list,
            manual=False,
        )
