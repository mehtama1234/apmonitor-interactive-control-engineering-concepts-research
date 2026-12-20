# Control OS — Conference Keynote Slide Deck
**Title:** *Why Industrial Control Systems Fail — And How First Principles Fix Them*
**Format:** 14-Slide Widescreen Executive & Technical Keynote (Interactive web viewer at `/deck`)

---

## Slide 1 — Title & Core Thesis
- **Headline:** Why Industrial Control Systems Fail — And How First Principles Fix Them
- **Subtitle:** 6 Fundamental Limits · 16 Executable Zero-GPU Labs · 4-Layer Read-Only Control OS
- **Presenter Note:** Open with the paradox: we have 70 years of control theory and frontier AI, yet plant loops still oscillate, saturate, and sit in manual mode. Today we trace every failure down to six physical limits—in everyday words first.

## Slide 2 — The Big Picture: The 3-Lens Gap
- **Academia:** Exact theorems (Bode, RGA, CBF-QP, EMPC) assuming clean excitation and known delays.
- **Industrial Labs:** Neural surrogates & RL policies that overfit passive logs and ignore wet cleans or reserves.
- **Plant Floor Reality:** 120+ loops per operator, stuck valves, sparse assays, and strict DCS/SIS safety boundaries.
- **Presenter Note:** Show why bridging this gap requires read-only physics verification—never handing plant write keys to a black box.

## Slide 3 — The 6 Fundamental Limits
- `sample_support` · `information` · `boundary_constraint` · `feedback_or_delay` · `waiting_or_movement` · `incentive_or_proxy_gap`
- **Presenter Note:** Every single control problem across oil & gas, semiconductors, grids, nuclear, robotics, and human physiology bottoms out in one of these six limits.

## Slide 4 — The 5-Rung Why-Ladder (Zero Circular Buzzwords)
- Rung 1: What changed -> Rung 2: Causal mechanism -> Rung 3: Fundamental limit -> Rung 4: Simple everyday picture -> Rung 5: Disproof test.
- **Presenter Note:** Ban empty phrases like "more robust" or "works better." If you cannot state what would disprove your explanation, you do not understand the loop.

## Slide 5 — Limits 1 & 2: `sample_support` & `information`
- **Lab 01:** Passive closed-loop data gives the *wrong sign* (`-0.40`); planned steps recover true nonlinear gain (`2.10 → 4.10`).
- **Lab 12:** Double-EWMA cuts fab ramp bias `+0.262 → -0.001` (with wet-clean physical metrology gate).
- **Lab 15:** Insulin-on-Board guard cuts hypoglycemia `40 min → 0 min` under `3.2×` sensitivity shift.

## Slide 6 — Limit 3: `boundary_constraint`
- **Lab 02:** Anti-windup clamping cuts PID overshoot `78.7%` (`22.24 → 4.75`).
- **Lab 04:** External reset cuts safety override handoff `12.5s → 0.3s` (`0.0s` pressure violation).
- **Lab 09:** Exothermic CSTR runaway (`+50.8°C`) whenever gain is too low or delay exceeds stability window.
- **Lab 10:** Fired-heater TMT pass balancing cuts tube spread `52.8°C → 14.5°C` and recovers `+35.0%` throughput.

## Slide 7 — Limit 4: `feedback_or_delay`
- **Lab 03:** Feedforward + inner cascade cuts disturbance IAE by `95.0%` (`10.76 → 0.53`).
- **Lab 05:** Smith predictor cuts IAE `21.85 → 11.71` when exact, but `35%` delay mismatch spikes overshoot to `83%` — SIMC stays calm at `5%`.
- **Lab 07 & 14:** Tuned EWMA (`λ=0.3`) and `9:1` pressurizer gain scheduling eliminate chatter and actuator reversals (`9 → 3`).

## Slide 8 — Limit 5: `waiting_or_movement`
- **Lab 06:** Negative-RGA pairing drifts to `20.99` error vs `0.001` for positive RGA; recycle snowballs `+15%` feed into `+40.4%` surge.
- **Lab 11:** Dual-fuel mid-ranging cuts coal saturation `36.5h → 5.75h` and second-upset IAE `137.0 → 12.1`.
- **Lab 16:** Speed-normalized Stanley steering holds `0.00m` at `25 m/s` where fixed-gain diverges to `10.05m`.

## Slide 9 — Limit 6: `incentive_or_proxy_gap`
- **Lab 08:** Economic MPC pre-cools off-peak, saving `10.1%` daily energy cost while holding cold-storage bounds.
- **Lab 13:** Arbitrage-only BESS trips grid under-frequency relay (`58.98 Hz`); buffered SoC reserve holds `59.88 Hz` (`0.0 MWh` shortfall).

## Slide 10 — Quantitative Proof Across All 16 Zero-GPU Labs
- Visual summary of verified reductions (`95.0%` IAE drop, `78.7%` overshoot drop, `0.0s` safety violation, `+35.0%` safe heater throughput, `0 min` hypoglycemia).

## Slide 11 — Control OS: 4-Layer Read-Only Platform Architecture
- Layer 1: Pluggable Read-Only Historians (`csv_dropzone`, `pi_web_api`, `opcua_bridge`)
- Layer 2: Parity-Tested FastAPI + Browser TypeScript Kernels (8/8 kernels)
- Layer 3: Append-Only Site Case Vault (HMAC RBAC, SIEM audit, compliance export)
- Layer 4: Human Review & SHA-256 Sealed Shift-Handover Briefings

## Slide 12 — Trust, Governance & Zero Plant Write Paths
- OpenAPI contract test guarantees zero actuation/setpoint-write routes.
- Site isolation, key rotation, Prometheus `/api/v1/metrics`, and offline-verifiable release attestation.

## Slide 13 — Interactive Course & Studio Tour
- 16 3-Layer MML Units with 2.5D Isometric Diagrams + 16 Zero-GPU Labs + 6 Operator Studio Workspaces + SOTA Whitepaper.

## Slide 14 — Closing & Disproof Standard
- Every claim is pinned by SHA-256 and falsifiable by an explicit disproof test.
- Live links: `/learn`, `/projects`, `/atlas`, `/whitepaper`, `/platform`, `/studio`.
