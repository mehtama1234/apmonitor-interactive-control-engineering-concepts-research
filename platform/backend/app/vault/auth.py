"""Signed-token Actor Identity & RBAC for the read-only Site Case Vault."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
from dataclasses import dataclass
from fastapi import Header, HTTPException

ALLOWED_ROLES = frozenset({
    "operator",
    "controls_engineer",
    "reliability_lead",
    "read_only_auditor",
})
WRITER_ROLES = frozenset({
    "operator",
    "controls_engineer",
    "reliability_lead",
})


@dataclass(frozen=True)
class ActorIdentity:
    actor_id: str
    role: str
    site_id: str


def _vault_secret() -> bytes:
    secret = os.getenv("CONTROL_OS_VAULT_SECRET", "").strip()
    if not secret:
        if os.getenv("CONTROL_OS_ENV", "").strip().lower() == "production":
            raise RuntimeError("CONTROL_OS_VAULT_SECRET must be set (>= 32 chars) when CONTROL_OS_ENV=production")
        # Local development fallback; production sites must set CONTROL_OS_VAULT_SECRET.
        secret = "control-os-local-dev-vault-secret-not-for-production"
    return secret.encode("utf-8")


def _verification_secrets(explicit_secret: str | None = None) -> list[bytes]:
    if explicit_secret is not None:
        return [explicit_secret.encode("utf-8")]
    keys = [_vault_secret()]
    prev = os.getenv("CONTROL_OS_VAULT_PREVIOUS_SECRET", "").strip()
    if prev:
        keys.append(prev.encode("utf-8"))
    return keys


def validate_auth_config() -> dict[str, object]:
    env = os.getenv("CONTROL_OS_ENV", "development").strip().lower() or "development"
    secret = os.getenv("CONTROL_OS_VAULT_SECRET", "").strip()
    if env == "production" and len(secret) < 32:
        raise RuntimeError("CONTROL_OS_VAULT_SECRET must be at least 32 characters in production mode")
    return {
        "environment": env,
        "secret_configured": bool(secret),
        "rotation_key_configured": bool(os.getenv("CONTROL_OS_VAULT_PREVIOUS_SECRET", "").strip()),
    }


def issue_actor_token(
    actor_id: str,
    role: str,
    site_id: str = "default-site",
    ttl_seconds: int = 3600,
    secret: str | None = None,
) -> str:
    """Issue a compact HMAC-SHA256 signed bearer token (base64url(payload).base64url(sig))."""
    if not actor_id or not actor_id.strip():
        raise ValueError("actor_id is required")
    if role not in ALLOWED_ROLES:
        raise ValueError(f"Unsupported role: {role}")
    payload = {
        "sub": actor_id.strip(),
        "role": role,
        "site": site_id.strip() or "default-site",
        "exp": int(time.time()) + int(ttl_seconds),
    }
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    b64_payload = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    key = secret.encode("utf-8") if secret is not None else _vault_secret()
    sig = hmac.new(key, b64_payload.encode("ascii"), hashlib.sha256).digest()
    b64_sig = base64.urlsafe_b64encode(sig).decode("ascii").rstrip("=")
    return f"{b64_payload}.{b64_sig}"


def verify_actor_token(token: str, secret: str | None = None) -> ActorIdentity:
    parts = token.split(".")
    if len(parts) != 2 or not parts[0] or not parts[1]:
        raise HTTPException(status_code=401, detail="Malformed bearer token")
    b64_payload, b64_sig = parts
    matched = False
    for key in _verification_secrets(secret):
        expected_sig = hmac.new(key, b64_payload.encode("ascii"), hashlib.sha256).digest()
        expected_b64 = base64.urlsafe_b64encode(expected_sig).decode("ascii").rstrip("=")
        if hmac.compare_digest(b64_sig, expected_b64):
            matched = True
            break
    if not matched:
        raise HTTPException(status_code=401, detail="Invalid token signature")

    padded = b64_payload + "=" * (-len(b64_payload) % 4)
    try:
        data = json.loads(base64.urlsafe_b64decode(padded).decode("utf-8"))
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Unreadable token payload") from exc

    sub = data.get("sub")
    role = data.get("role")
    site = data.get("site", "default-site")
    exp = data.get("exp")
    if not isinstance(sub, str) or not sub.strip():
        raise HTTPException(status_code=401, detail="Token missing actor subject")
    if role not in ALLOWED_ROLES:
        raise HTTPException(status_code=401, detail="Token has unsupported role")
    if not isinstance(exp, int) or exp < int(time.time()):
        raise HTTPException(status_code=401, detail="Token expired")
    return ActorIdentity(actor_id=sub.strip(), role=role, site_id=str(site))


def require_actor(authorization: str | None = Header(default=None)) -> ActorIdentity:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer authentication token")
    return verify_actor_token(authorization[7:].strip())


def require_writer(authorization: str | None = Header(default=None)) -> ActorIdentity:
    actor = require_actor(authorization)
    if actor.role not in WRITER_ROLES:
        raise HTTPException(
            status_code=403,
            detail=f"Role '{actor.role}' is read-only and cannot modify Plant Cases",
        )
    return actor
