# Historical System Design: 3-Layer Control OS Research Architecture

> **Status:** Archived research specification. Its closed-loop runtime, telemetry integration, and intervention concepts are not current product scope or deployment instructions. The authoritative scope is the [read-only platform north star](../PLATFORM-NORTH-STAR.md); the current product is a local-first evidence-to-action workflow with simulations and read-only decision support. No partner-approved site integration or field validation is recorded in the [roadmap](../ROADMAP.md).

- **Scope:** Historical proposal for a backend, real-time control kernel, data/model plane, and safety-shield architecture. It is not the current 3-Layer Control OS product contract.
- **Grounding:** Research concepts map to themes, fundamental limits, and papers in `analysis/findings/INDEX.md`; mapping and simulation results do not validate deployment.

---

## 1. Archived Architectural Thesis: One Control OS, Four Research Lenses

Industrial automation fails when estimation, optimization, and physical safety are built as separate vendor silos. Our backend runs a **single unified 3-Layer Control OS** with two execution planes:
1. **Shadow / Digital-Twin Sandbox Plane (Zero-GPU Python / GEKKO / SciPy):** Runs replay, counterfactual "what-if" comparison (`naive` vs `Control OS`), and pre-deployment stress testing (delay mismatch, valve stiction, 3.2x patient sensitivity, generator trips).
2. **Real-Time Advisory / Closed-Loop Runtime Plane (FastAPI + Deterministic Control Tick Workers):** Executes at three explicit clock domains—**Fast Shield (10–100 ms)**, **Supervisory Optimize (1–60 s)**, and **Inter-Run / Assay (minutes–hours)**—with hard deterministic fallbacks at every boundary.

```mermaid
flowchart LR
    subgraph Ingest["1. Telemetry & Assay Ingest"]
        OPC["Historian / OPC-UA / MQTT / Sim"]
        LAB["Slow Lab Assays / Wafer Metrology"]
    end

    subgraph Kernel["2. 3-Layer Control OS Kernel"]
        direction TB
        LA["Layer A: Observe & Diagnose\n(LPM · RGA · Pole-Delay · MHE · Gated VM)"]
        LB["Layer B: Plan & Optimize\n(SIMC · Mid-Ranging · EMPC/GEKKO · DeePC · Double-EWMA)"]
        LC["Layer C: Shield & Execute\n(CBF-QP · External Reset Override · Anti-Windup · Split-Range)"]
        LA --> LB --> LC
        LC -.->|"u_actual (clamped) & reset tracking"| LA
        LC -.->|"external reset feedback"| LB
    end

    subgraph Store["3. State, Audit & Streaming"]
        TS["Time-Series & Twin State (Timescale/DuckDB + Redis)"]
        WS["WebSocket / SSE Event Bus"]
        AUD["Immutable Decision & Safety Audit Log (SHA-256 pinned)"]
    end

    OPC --> LA
    LAB --> LA
    LC -->|"u_safe"| OPC
    Kernel --> TS
    Kernel --> WS
    Kernel --> AUD
```

---

## 2. Backend Module Breakdown (3-Layer Kernel)

### Layer A — Observe & Diagnose (`sample_support` + `information`)
1. **`excitation_screener.py` (`sample_support`):**
   - Computes covariance / Hankel-matrix rank and input-disturbance cross-correlation on incoming historian windows.
   - **Hard Gate:** Refuses to fit empirical/DeePC gains on quiet closed-loop logs (`lab01`: catches `-0.40` confounded gain before deployment); recommends minimum-amplitude PRBS/step nudges.
2. **`lpm_diagnoser.py` (Desborough & Miller 2002; Starr et al. 2016):**
   - Classifies every regulatory loop into `healthy`, `manual_mode`, `saturated`, `valve_stiction` (ellipse/cross-correlation signature), `oscillating_tuning`, or `disturbance_coupled`.
3. **`rga_plantwide_graph.py` (Skogestad 2004):**
   - Computes steady-state gain matrix $G$ and Relative Gain Array $\Lambda = G \circ (G^{-1})^T$.
   - Flags negative-RGA pairings ($\lambda_{ij} < 0$, `lab06`), identifies missing flow-control locks inside recycle loops (snowball risk), and validates Throughput Manipulator (TPM) inventory directionality.
4. **`pole_delay_screener.py` (Åström 2000):**
   - Flags open-loop unstable operating points ($p > 0$), computes minimum required bandwidth ($\omega_c > p$) and the $p\theta$ stabilizability margin (`lab09`).
5. **`mhe_vm_estimator.py` (Beal et al. 2018; Moyne/Del Castillo):**
   - **Continuous:** Moving Horizon Estimation (MHE) fusing fast secondary sensors (temperatures, pressures, acoustics) with sparse delayed assays under conservation bounds.
   - **Discrete / Wafer:** Context-threaded (`tool + chamber + recipe + product`) Virtual Metrology (VM) with **Mahalanobis / OOD confidence gating**—automatically disables VM after chamber wet-cleans until fresh physical metrology arrives.
   - **Adaptive Delay:** Scales transport dead time $\hat{\theta}(t) = L / v(t)$ with conveyor/flow speed (`lab05`, `lab11`).

### Layer B — Plan & Optimize (`incentive_or_proxy_gap` + `waiting_or_movement`)
1. **`simc_tuner.py` (Skogestad 2003):**
   - Applies the **half rule** to reduce high-order dynamics into FOPDT/SOPDT and computes single-knob SIMC PI/PID parameters ($\tau_c \ge \theta$).
2. **`structure_synthesizer.py` (Vol 3, Vol 11, Vol 16):**
   - Synthesizes lead-lag feedforward for measurable upstream upsets, 3x–5x faster inner cascade loops (`lab03`), and slow-fast **mid-ranging** controllers (`lab11`: blast furnace coal/coke).
3. **`hybrid_empc_deepc.py` (Beal et al. 2018; Ellis et al. 2016; Coulson et al. 2019):**
   - **Physics Mode (GEKKO DAE / NMPC):** Solves nonlinear differential-algebraic economic optimization over horizon $N_p$.
   - **Data Mode (Regularized DeePC):** Uses persistently exciting Hankel trajectories when first-principles equations are unavailable.
   - **Hard Co-Optimization Constraints:** Input rate-of-change wear bounds ($\|\Delta u\|_R^2$), active-constraint headroom balancing (furnace TMT `lab10`), and protected grid battery SOC reserve bands (`lab13`).
4. **`double_ewma_r2r.py` (Vol 8, Vol 14):**
   - Runs Double-EWMA Predictor-Corrector updates ($\hat{a}_k, \hat{D}_k$) with multi-wafer metrology delay compensation (`lab12`: zero ramp-drift bias) and semi-batch unreacted-reagent accumulation caps.
5. **`motion_allocator.py` (Vol 20):**
   - Speed-normalized **Stanley path-following** (`lab16`) + wind/payload disturbance observers + QP **over-actuated control allocation** ($\min_u \|u\|_W^2$ s.t. $Bu = \tau_d,\; u_{\min} \le u \le u_{\max}$).

### Layer C — Shield & Execute (`boundary_constraint` + `feedback_or_delay`)
1. **`cbf_safety_shield.py` (Ames et al. 2019; Degrave et al. 2022):**
   - Minimal-intervention quadratic program:
     $$\min_{u_{\text{safe}}} \|u_{\text{safe}} - u_{\text{nom}}\|^2 \quad \text{s.t.} \quad \dot{h}(x, u_{\text{safe}}) + \alpha(h(x)) \ge 0,\quad u_{\min} \le u_{\text{safe}} \le u_{\max}$$
   - Wraps *any* Layer B controller (PID, EMPC, DeePC, or Deep RL policy) so no command ever crosses a hard physical cliff.
2. **`override_external_reset.py` (Vol 4):**
   - Deterministic `min/max` auctioneering selectors paired with **external reset feedback** (`lab04`: `12.5s` → `0.3s` handoff, `0.0s` safety violation).
3. **`anti_windup_split_range.py` (Vol 2, Vol 18):**
   - Velocity-form / back-calculation anti-windup (`lab02`: `-78.7%` overshoot) + gain-scheduled asymmetric split-range scaling (`lab14`: `9x` pressurizer spray/heater gain match) + deadband.
4. **`asymmetric_iob_guard.py` (Vol 19):**
   - Tracks pending absorbing doses (**Insulin-on-Board / Drug-on-Board**) and enforces asymmetric low-floor suspend (`lab15`: `0 min` hypoglycemia).

---

## 3. Deterministic Fallback & Safety State Machine

Every runtime loop operates inside a 4-state safety automaton:
- **`OPTIMIZE`:** Layer A healthy (`sample_support` OK, VM/MHE residual within bounds) → Layer B active → Layer C CBF-QP shielding.
- **`DEGRADED_REGULATORY`:** Layer B solver timeout, model mismatch spike, or VM OOD triggered → instant bumpless fallback to Layer C SIMC PID + anti-windup + override selectors.
- **`SAFE_HOLD`:** CBF-QP infeasible or critical sensor dropout → clamp to pre-certified safe hold / low-glucose suspend / SOC reserve hold.
- **`HARDWARE_INTERLOCK`:** Independent physical trips (SCRAM, compressor anti-surge relief, pressure relief).

---

## 4. Data & Persistence Contracts

- **Time-Series Telemetry:** `ts_telemetry(time, asset_id, tag, value, quality)` (TimescaleDB/PostgreSQL or DuckDB/Parquet for local Zero-GPU mode).
- **Control OS State Snapshots:** `control_state(tick_id, asset_id, os_mode, u_nom, u_safe, active_constraints_json, layer_a_health_json)`.
- **Provenance & Audit Ledger (research proposal):** A simulation or read-only option review can log `{input_hash, config_sha256, policy_version, explanation}` so a reviewer can inspect why a candidate plan or intervention appeared. This does not describe a live OS intervention or authorize writes.
