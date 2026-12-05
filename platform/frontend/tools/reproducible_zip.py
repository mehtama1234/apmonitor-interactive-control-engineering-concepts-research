"""Helpers for deterministic ZIP metadata in portable Control OS packages."""

from __future__ import annotations

from datetime import datetime, timezone
import zipfile


def package_created_at(value: str | None) -> datetime:
    """Parse a fixed UTC timestamp or return the current UTC time at whole seconds."""
    if value is None:
        return datetime.now(timezone.utc).replace(microsecond=0)
    try:
        created = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as error:
        raise ValueError("--created-at must be an ISO 8601 UTC timestamp, such as 2026-12-05T10:00:00Z.") from error
    if created.tzinfo is None or created.utcoffset() != timezone.utc.utcoffset(created) or created.microsecond:
        raise ValueError("--created-at must be an exact UTC timestamp without fractional seconds.")
    created = created.astimezone(timezone.utc)
    if not 1980 <= created.year <= 2107:
        raise ValueError("--created-at must be within the ZIP timestamp range (1980–2107).")
    return created


def write_deterministic_zip(archive: zipfile.ZipFile, path: str, data: bytes, created_at: datetime) -> None:
    """Write a regular file with normalized UTC time, mode, compression, and platform."""
    stamp = created_at.astimezone(timezone.utc)
    info = zipfile.ZipInfo(path, (stamp.year, stamp.month, stamp.day, stamp.hour, stamp.minute, stamp.second & ~1))
    info.create_system = 3
    info.external_attr = (0o100644 & 0xFFFF) << 16
    info.compress_type = zipfile.ZIP_DEFLATED
    archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=6)
