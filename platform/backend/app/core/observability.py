"""Lightweight stdlib observability: request correlation IDs & Prometheus metrics."""

from __future__ import annotations

from collections import defaultdict
import threading
import time
import uuid


class MetricsRegistry:
    """Thread-safe in-memory HTTP request and latency telemetry."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._requests_total: dict[tuple[str, str, int], int] = defaultdict(int)
        self._latency_sum_ms: dict[str, float] = defaultdict(float)
        self._latency_count: dict[str, int] = defaultdict(int)
        self._started_at = time.time()

    def observe(self, method: str, path: str, status_code: int, duration_ms: float) -> None:
        normalized = self._normalize_path(path)
        with self._lock:
            self._requests_total[(method, normalized, status_code)] += 1
            self._latency_sum_ms[normalized] += duration_ms
            self._latency_count[normalized] += 1

    @staticmethod
    def _normalize_path(path: str) -> str:
        # Collapse dynamic case IDs to keep metric cardinality bounded
        parts = path.split("/")
        if len(parts) >= 5 and parts[1] == "api" and parts[2] == "v1" and parts[3] == "cases":
            parts[4] = "{case_id}"
            return "/".join(parts)
        return path

    def render_prometheus(self, version: str, revision: str) -> str:
        lines = [
            "# HELP control_os_info Build and version metadata for Control OS backend.",
            "# TYPE control_os_info gauge",
            f'control_os_info{{version="{version}",revision="{revision}"}} 1',
            "# HELP control_os_uptime_seconds Process uptime in seconds.",
            "# TYPE control_os_uptime_seconds gauge",
            f"control_os_uptime_seconds {time.time() - self._started_at:.2f}",
            "# HELP control_os_http_requests_total Total HTTP requests served.",
            "# TYPE control_os_http_requests_total counter",
        ]
        with self._lock:
            for (method, path, status), count in sorted(self._requests_total.items()):
                lines.append(
                    f'control_os_http_requests_total{{method="{method}",path="{path}",status="{status}"}} {count}'
                )
            lines.extend([
                "# HELP control_os_http_request_duration_ms_sum Cumulative request latency in milliseconds.",
                "# TYPE control_os_http_request_duration_ms_sum counter",
            ])
            for path, total_ms in sorted(self._latency_sum_ms.items()):
                lines.append(f'control_os_http_request_duration_ms_sum{{path="{path}"}} {total_ms:.2f}')
            lines.extend([
                "# HELP control_os_http_request_duration_ms_count Total timed requests per path.",
                "# TYPE control_os_http_request_duration_ms_count counter",
            ])
            for path, cnt in sorted(self._latency_count.items()):
                lines.append(f'control_os_http_request_duration_ms_count{{path="{path}"}} {cnt}')
        return "\n".join(lines) + "\n"


def ensure_request_id(incoming: str | None) -> str:
    if incoming:
        cleaned = "".join(ch for ch in incoming.strip()[:64] if ch.isalnum() or ch in "-_.")
        if cleaned:
            return cleaned
    return uuid.uuid4().hex[:16]


metrics_registry = MetricsRegistry()
