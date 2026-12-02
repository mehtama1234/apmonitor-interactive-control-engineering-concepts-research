# Platform Visionary: The Unified 3-Layer Control OS (North Star Architecture)

Across 20 volumes (237 plant simulators), 7,422 textbook pages, 16 first-principles themes, and 10 frontier papers, one architectural truth emerges: **industrial plants, energy grids, fabs, medical devices, and autonomous machines do not fail because we lack exotic algorithms—they fail because diagnosis, optimization, and physical safety live in disconnected silos.**

This document defines the **Platform Visionary North Star**: a unified **3-Layer Control OS** that turns our state-of-the-art findings into four modular products sharing one first-principles core.

---

## The 3-Layer Control OS Architecture

```mermaid
flowchart TB
    subgraph L1["Layer A — Observe & Diagnose (sample_support + information)"]
        A1["Physics-Anchored MHE & DAE Digital Twin (GEKKO)"]
        A2["Confidence-Gated Virtual Metrology & Slow-Assay Fusion"]
        A3["Automated Loop Health Fingerprinting (LPM + RGA + Pole-Delay Screen)"]
    end

    subgraph L2["Layer B — Plan & Optimize (incentive_or_proxy_gap + waiting_or_movement)"]
        B1["Rate-Constrained Economic MPC (EMPC) & Hybrid DeePC"]
        B2["Double-EWMA Run-to-Run & Mid-Ranging Coordinator"]
        B3["Over-Actuated Control Allocation & Stanley Speed Normalization"]
    end

    subgraph L3["Layer C — Shield & Execute (boundary_constraint + feedback_or_delay)"]
        C1["Runtime CBF-QP Safety Shield & Min/Max Override Selectors"]
        C2["External Reset Feedback & Velocity-Form Anti-Windup"]
        C3["Asymmetric Risk Barriers (IOB / TMT / SOC Reserve / Split-Range Gain)"]
    end

    L1 --> L2 --> L3
    L3 -->|"Actual Clamped Actuator u_sel"| L1
    L3 -->|"External Reset Tracking"| L2
```

---

## Why This Architecture Beats Siloed Point Solutions

| Failure Mode in Today's Industry | What Siloed Tools Do | How the 3-Layer Control OS Solves It | Verified First-Principles Proof |
| :--- | :--- | :--- | :--- |
| **Passive Historian Confounding** | Train black-box ML on quiet closed-loop logs; get wrong gain sign. | **Layer A** screens excitation (`sample_support`) and anchors estimation to mass/energy balances (GEKKO). | `lab01`: Passive gain `-0.40` vs true `+2.00`; planned steps recover `+2.10`. |
| **Optimization Without Safety** | Let RL/EMPC command actuators directly; cross hardware cliffs or wear valves. | **Layer C** wraps any Layer B policy inside deterministic **CBF-QP / override selectors** + rate limits. | `lab04`: External reset cuts safety violations `17.3s` → `0.0s`; Degrave (2022) wraps tokamak RL in hard coil limits. |
| **Proxy Tracking Leaves Margin on the Table** | Hold rigid setpoints or equal outlet temps instead of true cost/limit headroom. | **Layer B** optimizes true tariff/margin (EMPC) or TMT headroom directly inside Layer C bounds. | `lab08` (`-10.1%` power bill), `lab10` (`+35.0%` cracker feed), `lab13` (`0` grid trips). |
| **Blind Drift Between Late Checks** | React 100% to noisy post-run assays or ignore in-flight wafers/doses. | **Layer A + B** pair **Double-EWMA** + **IOB / VM gating** to track slope without chasing noise. | `lab12` (zero ramp bias), `lab15` (`0 min` hypoglycemia vs `40 min`). |

---

## The 4 North Star Products Built on This Core

1. **[`01-loop-doctor-copilot.md`](north-star-products/01-loop-doctor-copilot.md) — Loop Doctor & Auto-Structurer:** Fixes the 98% PID base layer (LPM triage, RGA pairing, SIMC tuning, anti-windup, feedforward/cascade, mid-ranging).
2. **[`02-constraint-edge-autopilot.md`](north-star-products/02-constraint-edge-autopilot.md) — Constraint-Edge Safety Shield:** Lets plants run profitably against hard cliffs (TMT headroom, MPD pressure, CBF-QP runtime shield, asymmetric split-range, IOB barriers).
3. **[`03-economic-dispatch-twin.md`](north-star-products/03-economic-dispatch-twin.md) — Hybrid Economic Twin (EMPC + DeePC + MHE):** Replaces proxy setpoints with rate-constrained economic optimization across grids, CHP, cold-chain, chemicals, and autonomous motion.
4. **[`04-fab-batch-drift-guardian.md`](north-star-products/04-fab-batch-drift-guardian.md) — Sparse-Metrology Drift Guardian:** Eliminates ramp lag, noise over-adjustment, and hidden reagent accumulation in semiconductor fabs, bioreactors, and batch plants.

---

## Full-Stack Engineering Specs & Codex Handoff

- **Backend & Runtime Architecture:** [`architecture/SYSTEM-DESIGN-CONTROL-OS.md`](architecture/SYSTEM-DESIGN-CONTROL-OS.md) — 3-Layer Control OS kernel, multi-clock execution, deterministic 4-state fallback automaton, and telemetry/audit schemas.
- **Frontend Control-Room UI Spec:** [`architecture/FRONTEND-CONTROL-ROOM-SPEC.md`](architecture/FRONTEND-CONTROL-ROOM-SPEC.md) — Unified 4-workspace Studio shell, signature interactive visualizers, WebSocket ring-buffer store, and Why-Ladder audit drawer.
- **Codex Build Handoff:** [`architecture/CODEX-HANDOFF-SPEC.md`](architecture/CODEX-HANDOFF-SPEC.md) — Target monorepo layout (`platform/backend` + `platform/frontend`), FastAPI/WebSocket JSON contracts, 4 phased milestones, and non-negotiable guardrails.
