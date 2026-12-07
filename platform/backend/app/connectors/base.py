"""Read-only HistorianConnector contract (strictly no write or command methods)."""
from __future__ import annotations

from dataclasses import dataclass, asdict
from typing import Any, Protocol


@dataclass(frozen=True)
class HistorianWindow:
    connector: str
    asset_tag: str
    source_name: str
    source_sha256: str
    start_utc: str | None
    end_utc: str | None
    sample_count: int
    quality_rejected: int
    timestamps_utc: list[str]
    pv: list[float]
    sp: list[float]
    op: list[float]
    manual: bool
    authority_boundary: str = "Read-only historian ingest. No plant command or write path exists."

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


class HistorianConnector(Protocol):
    """Strict read-only interface for historian adapters (CSV dropzone, PI Web API, OPC-UA HDA)."""

    name: str
    read_only: bool

    def list_tags(self) -> list[str]: ...

    def fetch_window(
        self,
        tag: str,
        start_utc: str | None = None,
        end_utc: str | None = None,
        max_samples: int = 10_000,
    ) -> HistorianWindow: ...
