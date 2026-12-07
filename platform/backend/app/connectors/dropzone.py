"""Read-only CSV Drop-Zone and Deterministic Replay Historian Connectors."""
from __future__ import annotations

import csv
import hashlib
import io
import math
import os
from datetime import datetime, timezone
from pathlib import Path

from .base import HistorianWindow

MAX_CONNECTOR_FILE_BYTES = 32 * 1024 * 1024


def _parse_iso_utc(raw: str) -> datetime | None:
    s = raw.strip()
    if not s:
        return None
    if s.endswith(("Z", "z")):
        s = s[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(s)
    except ValueError:
        return None
    if dt.tzinfo is None:
        return None
    return dt.astimezone(timezone.utc)


def _find_col(headers: list[str], candidates: tuple[str, ...]) -> int:
    lower = [h.strip().lower() for h in headers]
    for cand in candidates:
        if cand in lower:
            return lower.index(cand)
    return -1


class CsvDropzoneConnector:
    """Strictly confined read-only CSV drop-zone connector with raw-file SHA-256 pinning."""

    name = "csv_dropzone"
    read_only = True

    def __init__(self, root_dir: str | Path | None = None):
        env_root = os.getenv("CONTROL_OS_HISTORIAN_DROPZONE", "").strip()
        default_root = Path(__file__).resolve().parents[3] / "frontend" / "public" / "examples" / "loop-doctor"
        self.root = Path(root_dir or env_root or default_root).resolve()

    def _resolve_tag_file(self, tag: str) -> Path:
        clean = tag.strip()
        if not clean or "/" in clean or "\\" in clean or ".." in clean:
            raise ValueError("Invalid tag name; path separators and traversal are forbidden")
        filename = clean if clean.lower().endswith(".csv") else f"{clean}.csv"
        candidate = (self.root / filename).resolve()
        if candidate.parent != self.root or not candidate.is_file():
            raise FileNotFoundError(f"Tag export '{clean}' not found in configured read-only dropzone")
        return candidate

    def list_tags(self) -> list[str]:
        if not self.root.is_dir():
            return []
        return sorted(p.stem for p in self.root.glob("*.csv") if p.is_file())

    def fetch_window(
        self,
        tag: str,
        start_utc: str | None = None,
        end_utc: str | None = None,
        max_samples: int = 10_000,
    ) -> HistorianWindow:
        if max_samples < 8 or max_samples > 30_000:
            raise ValueError("max_samples must be between 8 and 30000")
        start_dt = _parse_iso_utc(start_utc) if start_utc else None
        end_dt = _parse_iso_utc(end_utc) if end_utc else None
        if start_utc and start_dt is None:
            raise ValueError("start_utc must be an ISO-8601 timestamp with timezone offset")
        if end_utc and end_dt is None:
            raise ValueError("end_utc must be an ISO-8601 timestamp with timezone offset")
        if start_dt and end_dt and end_dt <= start_dt:
            raise ValueError("end_utc must be strictly after start_utc")

        path = self._resolve_tag_file(tag)
        raw_bytes = path.read_bytes()
        if len(raw_bytes) > MAX_CONNECTOR_FILE_BYTES:
            raise ValueError("Historian export exceeds 32 MB limit")
        digest = hashlib.sha256(raw_bytes).hexdigest()

        text = raw_bytes.decode("utf-8-sig")
        reader = csv.reader(io.StringIO(text))
        rows = [r for r in reader if any(cell.strip() for cell in r)]
        if len(rows) < 2:
            raise ValueError("Historian CSV must contain a header and data rows")

        headers = rows[0]
        i_time = _find_col(headers, ("timestamp", "time", "datetime", "utc"))
        i_pv = _find_col(headers, ("pv", "value", "process_value"))
        i_sp = _find_col(headers, ("sp", "setpoint", "target"))
        i_op = _find_col(headers, ("op", "output", "mv", "command", "u"))
        i_qual = _find_col(headers, ("quality", "qual", "status"))
        i_mode = _find_col(headers, ("mode", "controller_mode"))
        if i_pv < 0 or i_sp < 0:
            raise ValueError("Historian CSV requires pv and sp columns")

        ts_list: list[str] = []
        pv_list: list[float] = []
        sp_list: list[float] = []
        op_list: list[float] = []
        quality_rejected = 0
        manual_count = 0

        for row in rows[1:]:
            if len(pv_list) >= max_samples:
                break
            if i_qual >= 0 and i_qual < len(row):
                q = row[i_qual].strip().lower()
                if q and q not in {"good", "ok", "1", "0", "normal", "valid"}:
                    quality_rejected += 1
                    continue
            ts_raw = row[i_time].strip() if 0 <= i_time < len(row) else ""
            if start_dt or end_dt:
                dt = _parse_iso_utc(ts_raw)
                if dt is None:
                    quality_rejected += 1
                    continue
                if start_dt and dt < start_dt:
                    continue
                if end_dt and dt > end_dt:
                    continue
                ts_label = dt.isoformat().replace("+00:00", "Z")
            else:
                ts_label = ts_raw or str(len(pv_list))

            try:
                pv_v = float(row[i_pv].strip().replace(",", "."))
                sp_v = float(row[i_sp].strip().replace(",", "."))
                op_v = float(row[i_op].strip().replace(",", ".")) if 0 <= i_op < len(row) and row[i_op].strip() else 50.0
            except (ValueError, IndexError):
                quality_rejected += 1
                continue
            if not (math.isfinite(pv_v) and math.isfinite(sp_v) and math.isfinite(op_v)):
                quality_rejected += 1
                continue

            if 0 <= i_mode < len(row) and row[i_mode].strip().upper() in {"MAN", "MANUAL"}:
                manual_count += 1

            ts_list.append(ts_label)
            pv_list.append(pv_v)
            sp_list.append(sp_v)
            op_list.append(op_v)

        if len(pv_list) < 8:
            raise ValueError("Selected historian window contains fewer than 8 valid samples")

        return HistorianWindow(
            connector=self.name,
            asset_tag=path.stem,
            source_name=path.name,
            source_sha256=digest,
            start_utc=ts_list[0] if ts_list else None,
            end_utc=ts_list[-1] if ts_list else None,
            sample_count=len(pv_list),
            quality_rejected=quality_rejected,
            timestamps_utc=ts_list,
            pv=pv_list,
            sp=sp_list,
            op=op_list,
            manual=(manual_count / len(pv_list)) > 0.5,
        )
