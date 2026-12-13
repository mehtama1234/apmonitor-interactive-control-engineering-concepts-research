"""Centralized typed runtime configuration for Control OS backend."""

from __future__ import annotations

from dataclasses import dataclass
import os


def _parse_int(name: str, default: int, minimum: int = 0) -> int:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        val = int(raw)
        return max(val, minimum)
    except ValueError:
        return default


def parse_cors_origins() -> list[str]:
    origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
    single = os.getenv("CONTROL_OS_FRONTEND_ORIGIN", "").strip()
    if single and single not in origins:
        origins.append(single)
    extra = os.getenv("CONTROL_OS_CORS_ORIGINS", "").strip()
    if extra:
        for item in extra.split(","):
            cleaned = item.strip().rstrip("/")
            if cleaned and cleaned not in origins:
                origins.append(cleaned)
    return origins


@dataclass(frozen=True)
class ControlOsSettings:
    env: str
    build_revision: str
    max_http_body_bytes: int
    rate_limit_rpm: int
    cors_origins: tuple[str, ...]
    vault_db_path: str
    siem_audit_enabled: bool

    @property
    def is_production(self) -> bool:
        return self.env.lower() == "production"


def load_settings() -> ControlOsSettings:
    return ControlOsSettings(
        env=os.getenv("CONTROL_OS_ENV", "development").strip() or "development",
        build_revision=os.getenv("CONTROL_OS_BUILD_REVISION", "unreleased").strip() or "unreleased",
        max_http_body_bytes=_parse_int("CONTROL_OS_MAX_BODY_BYTES", 16 * 1024 * 1024, minimum=1024),
        # 0 disables rate limiting (default for local dev/CI); set e.g. 600 in production
        rate_limit_rpm=_parse_int("CONTROL_OS_RATE_LIMIT_RPM", 0, minimum=0),
        cors_origins=tuple(parse_cors_origins()),
        vault_db_path=os.getenv("CONTROL_OS_VAULT_DB", "/tmp/control-os-case-vault.sqlite3").strip()
        or "/tmp/control-os-case-vault.sqlite3",
        siem_audit_enabled=os.getenv("CONTROL_OS_SIEM_AUDIT", "1").strip() not in {"0", "false", "False"},
    )
