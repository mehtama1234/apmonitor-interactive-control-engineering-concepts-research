# Historical Codex Handoff: Control OS Research Platform

> **Status:** Archived implementation sketch. The [read-only platform north star](../PLATFORM-NORTH-STAR.md) and [current roadmap](../ROADMAP.md) supersede this draft. Proposed runtime control, actuation, and plant integration components below are not approved product scope or deployment guidance; repository kernels and labs establish software/simulation behavior only.

- **Purpose:** Historical engineering handoff draft for the research platform, based on deterministic simulation kernels and research material in this repository (`labs/lab01_*.py` .. `labs/lab16_*.py`, `mml/*.json`, `analysis/findings/`). It is not a current implementation plan or field deployment authorization.
- **Target Stack:**
  - **Backend:** Python 3.12 · FastAPI · Pydantic v2 · WebSockets · pure-Python/NumPy/SciPy (optional `gekko` adapter) · DuckDB/SQLite for local state.
  - **Frontend:** Next.js 15 (App Router) + TypeScript + Tailwind CSS + Recharts/Canvas (or standalone Vite + React + TypeScript).

---

## 1. Target Monorepo Layout to Generate

```text
platform/
├── backend/
│   ├── pyproject.toml
│   ├── app/
│   │   ├── main.py                      # FastAPI app, CORS, WebSocket /ws/telemetry/{asset_id}
│   │   ├── schemas.py                   # Pydantic v2 contracts (TickFrame, SandboxRequest, DiagnosisCard)
│   │   ├── kernel/
│   │   │   ├── layer_a_diagnose.py      # Excitation screener, LPM classifier, RGA calculator, pole-delay check
│   │   │   ├── layer_b_optimize.py      # SIMC tuner, mid-ranging, Double-EWMA, rate-constrained EMPC, Stanley
│   │   │   └── layer_c_shield.py        # CBF-QP filter, external-reset override, anti-windup, 9x split-range, IOB
│   │   ├── adapters/
│   │   │   └── lab_sandbox_adapter.py   # Imports & parameterizes our 16 verified labs (labs/lab01..lab16)
│   │   └── routers/
│   │       ├── sandbox.py               # POST /api/v1/sandbox/{lab_id}/run
│   │       ├── diagnose.py              # POST /api/v1/diagnose/rga, /lpm, /excitation
│   │       ├── catalog.py               # GET  /api/v1/catalog/themes, /papers, /products (reads mml/ & findings/)
│   │       └── stream.py                # WS   /ws/stream/{scenario_id} (live tick playback + fault injection)
│   └── tests/
│       ├── test_kernel_invariants.py    # Asserts all safety/economic invariants across Layers A/B/C
│       └── test_api_contracts.py        # FastAPI TestClient contract tests
└── frontend/
    ├── package.json
    ├── src/
    │   ├── app/page.tsx                 # Control OS Studio Shell
    │   ├── components/
    │   │   ├── ShellNav.tsx             # 4 Product Workspaces + OS Mode Pill + 6-Limit Strip
    │   │   ├── LoopDoctorView.tsx       # Workspace 1: LPM Triage + RGA Matrix + Step-vs-Passive Chart
    │   │   ├── SafetyShieldView.tsx     # Workspace 2: CBF Envelope + TMT Bars + Override Reset Timeline
    │   │   ├── EconomicTwinView.tsx     # Workspace 3: EMPC Tariff + SOC Reserve + Fault Injection Button
    │   │   ├── DriftGuardianView.tsx    # Workspace 4: Double-EWMA Wafer Threads + VM Confidence Gate
    │   │   └── WhyLadderDrawer.tsx      # Plain-language Layer 1 explainer + disproof test inspector
    │   └── lib/api.ts                   # Typed API client matching backend Pydantic schemas
```

---

## 2. Core API & WebSocket Contracts

### `GET /api/v1/catalog/overview`
Reads `mml/*.json`, `analysis/findings/INDEX.md`, and `data/exports/lab-verification-results.json` directly so the UI never drifts from research truth.

### `POST /api/v1/sandbox/{lab_id}/run`
Runs any of the 16 scenarios with user-supplied parameters and returns both `baseline` (naive) and `control_os` time-series + summary metrics.
```json
// Request example (lab04_override_constraint_safety_control)
{
  "params": {
    "safety_limit": 80.0,
    "external_reset": true,
    "restriction_magnitude": 0.55
  }
}
// Response
{
  "lab_id": "lab04_override_constraint_safety_control",
  "fundamental_limit": "boundary_constraint",
  "os_mode": "OPTIMIZE",
  "metrics": { "with_reset_max_pressure": 75.989, "with_reset_violation_seconds": 0.0 },
  "series": { "t": [0.0, 0.1], "naive_y": [62.0, 62.1], "os_y": [62.0, 62.0] },
  "plain_explanation": "External reset feedback keeps the idle safety controller aligned with the active valve."
}
```

### `POST /api/v1/diagnose/rga`
Accepts a $2\times 2$ or $N\times N$ steady-state gain matrix `G`, returns `rga_matrix`, `recommended_pairing`, `negative_rga_warnings`, and `snowball_risk`.

### `WS /ws/stream/{scenario_id}`
Streams `TickFrame` JSON objects at 10 Hz (`t`, `state`, `u_nom`, `u_safe`, `os_mode`, `active_limit`, `cbf_intervened`) and accepts client fault-injection commands (`{"action": "inject_fault", "type": "generator_trip" | "delay_shift" | "wet_clean"}`).

---

## 3. Codex Phased Build Plan & Acceptance Gates

### Milestone 1 — Backend Kernel & Lab Adapter (`platform/backend`)
- **Build:** Implement `layer_a_diagnose.py`, `layer_b_optimize.py`, `layer_c_shield.py`, and `lab_sandbox_adapter.py` wrapping all 16 `labs/lab*.py` modules (adding time-series array output alongside existing `simulate() -> dict` summaries without breaking `labs/run_all_labs.py`).
- **Gate:** `pytest` passes `test_kernel_invariants.py` (verifying `lab02` overshoot reduction >70%, `lab04` 0.0s violation with external reset, `lab10` TMT throughput gain >30%, `lab12` Double-EWMA bias <0.02, `lab13` 0 shortfall with 25% SOC reserve, `lab15` 0 min hypoglycemia, `lab16` Stanley convergence at 25 m/s).

### Milestone 2 — FastAPI REST + WebSocket Server
- **Build:** Expose `/api/v1/catalog/*`, `/api/v1/sandbox/*`, `/api/v1/diagnose/*`, and `/ws/stream/*`.
- **Gate:** `pytest tests/test_api_contracts.py` passes with 200 OK on all 16 lab IDs and live WebSocket fault-injection round-trip.

### Milestone 3 — Frontend Control-Room Studio (`platform/frontend`)
- **Build:** Implement the 4 Product Workspaces + `WhyLadderDrawer` + interactive parameter sliders + live fault-injection buttons.
- **Gate:** `npm run build` and `tsc --noEmit` pass with zero errors; each workspace renders live counterfactual charts from Milestone 2.

### Milestone 4 — End-to-End Integration & Static Export Fallback
- **Build:** Add a `Makefile` / `docker-compose.yml` for one-command local launch, plus static JSON export mode so GitHub Pages continues to host a working demo without a live server.

---

## 4. Guardrails for Codex (Non-Negotiable)
1. **Do NOT modify `mml/*.json` `review_status` or `claims_allowed`** (must remain `draft_awaiting_meaning_review` / `false`).
2. **Do NOT break `labs/run_all_labs.py`** — keep every `labs/labNN_*.py` `simulate() -> dict` deterministic and pure Python stdlib.
3. **Always enforce Layer C separation:** Layer B optimizers must output `u_nom`, and Layer C must return `u_safe` with explicit `cbf_intervened` / `clamped` flags.
