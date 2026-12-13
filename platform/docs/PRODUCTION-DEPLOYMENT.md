# Control OS — Production Deployment & Scaling Runbook

Control OS is a **strictly read-only** industrial control engineering decision-support platform. It has zero plant write paths, parity-tested Python ↔ TypeScript diagnosis kernels, a SQLite WAL Site Case Vault with HMAC RBAC, and built-in Prometheus observability.

## 1. Modular Platform Layers

| Layer | Responsibility | Backend Module | Offline Browser Parity |
|---|---|---|---|
| **Core Infrastructure** | Typed settings, `X-Request-ID`, Prometheus `/api/v1/metrics`, security headers, sliding-window rate limiting | `app/core/` | N/A |
| **Connector Registry (RO)** | Pluggable read-only historian adapters (`csv_dropzone`, `pi_web_api`, `opcua_bridge`) | `app/connectors/registry.py` | Local CSV upload |
| **Layer A (ID & Drift)** | LPM loop classification, excitation support, regime-drift guardian | `app/kernel/layer_a_diagnose.py`, `drift_audit.py` | `processCharacterization.ts`, `driftGuardian.ts` |
| **Layer B (Coupling & Econ)** | RGA pairing, cross-loop lead-lag, TOU economic dispatch | `app/kernel/layer_b_optimize.py`, `economic_dispatch.py` | `multiLoop.ts`, `economicDispatch.ts` |
| **Layer C (Safety Shield)** | CBF-QP safety ceilings, external-reset anti-windup, counterfactual remediation | `app/kernel/layer_c_shield.py`, `safety_audit.py`, `remediation.py` | `safetyAudit.ts`, `multiLoop.ts` |
| **Layer D (Vault & Memory)** | Append-only SQLite WAL Site Case Vault, HMAC RBAC, auditable withdrawal, SIEM JSON audit, reliability memory | `app/vault/`, `app/routers/cases.py` | `plantCase.ts`, `plantCasebook.ts`, `reliabilityMemory.ts` |

## 2. Production Launch (Docker Compose Overlay)

```bash
export CONTROL_OS_VAULT_SECRET="$(openssl rand -hex 32)"
export CONTROL_OS_CORS_ORIGINS="https://control-os.plant.internal"
export CONTROL_OS_RATE_LIMIT_RPM=600

docker compose -f platform/docker-compose.yml -f platform/docker-compose.prod.yml up -d --build
```

## 3. Probes, Observability & Key Rotation

- **Liveness:** `GET /api/v1/health`
- **Readiness (auth + SQLite WAL + connector registry):** `GET /api/v1/ready`
- **Prometheus Metrics:** `GET /api/v1/metrics` (`control_os_http_requests_total`, `control_os_http_request_duration_ms_sum`, `control_os_uptime_seconds`)
- **Zero-Downtime Secret Rotation:** Set `CONTROL_OS_VAULT_PREVIOUS_SECRET` to the retiring key while rolling `CONTROL_OS_VAULT_SECRET` to the new key; both verify smoothly until active sessions expire.
- **SIEM Audit Stream:** Vault write, read-audit, and withdrawal events emit structured JSON audit records on stdout when `CONTROL_OS_SIEM_AUDIT=1`.
