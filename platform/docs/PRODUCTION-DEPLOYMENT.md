# Control OS: Production Deployment and Scaling Runbook

Control OS is a **strictly read-only** industrial control engineering decision-support platform.
It has zero plant write paths.
Its Python backend and TypeScript browser engines are parity-tested on every build.
Case records live in a write-ahead SQLite Site Case Vault protected by signed role-based tokens and Prometheus health metrics.

## 1. Modular Platform Layers

| Layer | Responsibility | Backend Module | Offline Browser Parity |
| --- | --- | --- | --- |
| **Core Infrastructure** | Typed settings, `X-Request-ID`, Prometheus `/api/v1/metrics`, security headers, sliding-window rate limiting | `app/core/` | N/A |
| **Connector Registry (RO)** | Pluggable read-only data adapters (`csv_dropzone`, `pi_web_api`, `opcua_bridge`) | `app/connectors/registry.py` | Local CSV upload |
| **Layer A (ID and Drift)** | Loop fault classification, data-richness support, operating-drift guardian | `app/kernel/layer_a_diagnose.py`, `drift_audit.py` | `processCharacterization.ts`, `driftGuardian.ts` |
| **Layer B (Coupling and Econ)** | Valve-to-sensor pairing checks, cross-loop lead-lag checks, time-of-use cost dispatch | `app/kernel/layer_b_optimize.py`, `economic_dispatch.py` | `multiLoop.ts`, `economicDispatch.ts` |
| **Layer C (Safety Shield)** | Minimal-intervention safety walls, idle-loop reset tracking, counterfactual fix checks | `app/kernel/layer_c_shield.py`, `safety_audit.py`, `remediation.py` | `safetyAudit.ts`, `multiLoop.ts` |
| **Layer D (Vault and Memory)** | Immutable-history SQLite Site Case Vault, signed role checks, auditable withdrawal, JSON audit log, reliability memory | `app/vault/`, `app/routers/cases.py` | `plantCase.ts`, `plantCasebook.ts`, `reliabilityMemory.ts` |

## 2. Production Launch (Docker Compose Overlay)

```bash
export CONTROL_OS_VAULT_SECRET="$(openssl rand -hex 32)"
export CONTROL_OS_CORS_ORIGINS="https://control-os.plant.internal"
export CONTROL_OS_RATE_LIMIT_RPM=600

docker compose -f platform/docker-compose.yml -f platform/docker-compose.prod.yml up -d --build
```

## 3. Probes, Observability, and Key Rotation

- **Liveness:** `GET /api/v1/health` checks that the API process is alive.
- **Readiness:** `GET /api/v1/ready` verifies token signing, SQLite vault storage, and the read-only connector registry.
- **Prometheus Metrics:** `GET /api/v1/metrics` exports request counts, total request duration in milliseconds, and server uptime in seconds.
- **Zero-Downtime Secret Rotation:** Set `CONTROL_OS_VAULT_PREVIOUS_SECRET` to the retiring key while rolling `CONTROL_OS_VAULT_SECRET` to the new key. Both keys verify active tokens until older sessions expire.
- **Structured Audit Stream:** Vault write, read-audit, and withdrawal events emit structured JSON lines on standard output when `CONTROL_OS_SIEM_AUDIT=1`.
