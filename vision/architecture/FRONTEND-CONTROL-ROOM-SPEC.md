# Historical Frontend Control-Room Spec: Research UI & Interactive Visualizers

> **Status:** Archived interface proposal, not the current product specification. The authoritative scope is the [read-only platform north star](../PLATFORM-NORTH-STAR.md). The running studio visualizes simulations and reviews bounded exports; it is not a live plant control room or a field-validated product.

- **Scope:** Unified frontend application architecture (**Next.js / React / TypeScript + Tailwind + Canvas/SVG Visualizers**) serving all 4 North Star Products from one Control-Room Shell.
- **Design Principle (research proposal):** *Everyday-Words First + Evidence-Visible.* Screens show (1) a plain-language interpretation, (2) declared data or simulated boundaries, and (3) a side-by-side candidate comparison. Simulation results are not plant outcomes.

---

## 1. Unified Information Architecture (1 Shell, 4 Product Workspaces)

```text
Control OS Studio (App Shell)
├── Top Bar: Asset Selector · OS Mode Pill (OPTIMIZE / DEGRADED / SAFE_HOLD) · 6-Limit Health Strip
├── Left Rail:
│   ├── 0. Overview ("Plant & Fleet Pulse" — 6 Fundamental Limits Radar + Active Interventions)
│   ├── 1. Loop Doctor (Product 01 — PID Health, RGA Matrix, Step-Test Excitation, Mid-Ranging)
│   ├── 2. Safety Shield (Product 02 — CBF Envelope, Override Selectors, TMT Headroom, Asymmetric/IOB)
│   ├── 3. Economic Twin (Product 03 — EMPC Horizon, Tariff Arbitrage + SOC Reserve, DeePC/GEKKO)
│   ├── 4. Drift Guardian (Product 04 — Double-EWMA Wafer Threads, VM Confidence Gate, Batch Accumulation)
│   └── 5. First-Principles Lab & Findings (Embedded MML 3-Layer Cards + 16 Zero-GPU Labs + Paper Links)
└── Right Drawer (Always Accessible): "Why-Ladder & Audit Inspector" (explains any AI/MPC move in Layer 1 plain words)
```

---

## 2. Signature Interactive Visualizers (One Per Product)

### Workspace 1 — Loop Doctor (`sample_support`, `waiting_or_movement`)
- **Fleet Loop Triage Heatmap:** Grid of 100s of plant PID loops color-coded by ABB-style LPM diagnosis (`Healthy`, `Manual`, `Stiction`, `Windup`, `Oscillating`, `Confounded Log`).
- **Interactive RGA & Recycle Topology Graph:** Drag-and-drop or auto-detected 2x2 / MxN coupling matrix showing $\lambda_{ij}$; highlights negative-RGA pairs in red and simulates the **recycle snowball effect** live when fresh feed steps.
- **Step-Test vs. Passive-Log Counterfactual:** Side-by-side scatter plot showing how passive closed-loop logs produce a negative confounded slope (`lab01`: `-0.40`) while planned PRBS steps recover the true curve (`+2.10`).

### Workspace 2 — Constraint-Edge Safety Shield (`boundary_constraint`, `feedback_or_delay`)
- **Live Safety-Envelope Phase Portrait ($h(x) \ge 0$):** 2D state trajectory showing nominal controller intent ($u_{\text{nom}}$ arrow) vs. CBF-QP deflected safe command ($u_{\text{safe}}$ arrow) smoothly sliding along the safety boundary without crossing it.
- **Furnace Tube Metal Temperature (TMT) Headroom Bar Chart:** Compares *Equal-COT* (1 fouled tube red-lining at `1050 °C` while 3 sit cool) vs. *TMT-Headroom Balancing* (`+35.0%` feed gain, `lab10`).
- **Override & External Reset Timeline:** Live strip chart showing idle-controller integrator state tracking $u_{\text{sel}}$ vs. winding up (`lab04`: `0.3s` vs `12.5s` handoff).

### Workspace 3 — Hybrid Economic Twin (`incentive_or_proxy_gap`, `feedback_or_delay`)
- **Receding-Horizon Tariff & SOC Timeline:** Dual-axis chart plotting hourly electricity prices, pre-cooling / battery charging ahead of peak tariffs, and the **protected 25% SOC Reserve Band** (`lab08`, `lab13`).
- **Live "Simulate Contingency" Trigger:** One-click button that injects a `4 MW` generator trip or `+35%` dead-time shift mid-run so engineers watch the Economic Twin + Safety Shield survive without tripping (`lab05`, `lab13`).

### Workspace 4 — Sparse-Metrology Drift Guardian (`information`, `sample_support`)
- **Wafer Context-Thread & Double-EWMA Tracker:** Plots true drifting chamber state, noisy delayed metrology dots, single-EWMA trailing lag (`+0.262`), and Double-EWMA zero-bias tracking (`-0.001`, `lab12`).
- **VM Confidence Gate Gauge:** Traffic-light Mahalanobis distance meter that visibly trips to `PHYSICAL_METROLOGY_ONLY` on a simulated chamber wet-clean.

---

## 3. Frontend State & Streaming Architecture

- **State Store (Zustand / React Query):**
  - `telemetrySlice`: Ring-buffered WebSocket frames (last 500 ticks per active asset at 10–20 Hz, decimated smoothly for SVG/Canvas).
  - `sandboxSlice`: Holds deterministic Zero-GPU counterfactual runs (`POST /api/v1/sandbox/run`) so users can drag parameters (e.g., `delay_s`, `lambda_1`, `reserve_soc_min`, `patient_sensitivity`) and see instant recomputed curves.
  - `auditSlice`: Live stream of Layer C safety interventions and Layer 1 plain-language explanations.
- **Zero-GPU Offline Fallback:** Static/demo workspaces use pre-exported JSON or local/FastAPI sandbox calculations. This supports research previews, not live plant connectivity or operation.
