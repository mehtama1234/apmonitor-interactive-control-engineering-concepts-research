"""Security headers and sliding-window rate-limiting middleware."""

from __future__ import annotations

from collections import defaultdict, deque
import os
import threading
import time
from fastapi.responses import JSONResponse


class SlidingWindowRateLimiter:
    """Per-client sliding-window request limiter (60-second window)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, client_key: str, limit_rpm: int, now: float | None = None) -> tuple[bool, int]:
        if limit_rpm <= 0:
            return True, limit_rpm
        ts = time.monotonic() if now is None else now
        cutoff = ts - 60.0
        with self._lock:
            bucket = self._hits[client_key]
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= limit_rpm:
                return False, 0
            bucket.append(ts)
            return True, max(limit_rpm - len(bucket), 0)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


rate_limiter = SlidingWindowRateLimiter()


class SecurityAndRateLimitMiddleware:
    """Applies baseline HTTP security headers and optional per-IP rate limiting."""

    def __init__(self, app, limiter: SlidingWindowRateLimiter = rate_limiter) -> None:
        self.app = app
        self.limiter = limiter

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path = scope.get("path", "")
        raw_rpm = os.getenv("CONTROL_OS_RATE_LIMIT_RPM", "0").strip()
        try:
            limit_rpm = max(int(raw_rpm), 0) if raw_rpm else 0
        except ValueError:
            limit_rpm = 0

        if limit_rpm > 0 and path not in {"/api/v1/health", "/api/v1/ready", "/api/v1/metrics"}:
            client = scope.get("client")
            client_ip = client[0] if client else "unknown"
            allowed, _remaining = self.limiter.allow(client_ip, limit_rpm)
            if not allowed:
                response = JSONResponse(
                    status_code=429,
                    content={"detail": f"Rate limit exceeded ({limit_rpm} requests/minute)."},
                    headers={"Retry-After": "60"},
                )
                await response(scope, receive, send)
                return

        async def send_with_headers(message):
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                existing = {k.lower() for k, _ in headers}
                additions = [
                    (b"x-content-type-options", b"nosniff"),
                    (b"x-frame-options", b"DENY"),
                    (b"referrer-policy", b"strict-origin-when-cross-origin"),
                ]
                if path.startswith("/api/"):
                    additions.append((b"cache-control", b"no-store"))
                for key, val in additions:
                    if key not in existing:
                        headers.append((key, val))
                message = {**message, "headers": headers}
            await send(message)

        await self.app(scope, receive, send_with_headers)
