# apmonitor-interactive-control-engineering-concepts-research — How do you control an unstable plant or a batch whose quality is only measured after it finishes?

# Accumulation-Aware Dosing and Blended EWMA Updates Prevent Batch Runaway and Run-to-Run Over-Adjustment

- **Slug:** `nonlinear-stability-batch-run-to-run`
- **Wave:** Wave 2 (Theme 7 of 8)
- **Fundamental Limit:** `information`
- **review_status:** `draft_awaiting_meaning_review`
- **claims_allowed:** `false`
- **Primary Course Sources:**
  - `raw-material/auto-ingested/v07-nonlinear-stabilization.md` (Volume 7: Nonlinear Dynamics, Oscillations, and Stabilization — Exothermic Reactor ignition boundary, Inverted Pendulum)
  - `raw-material/auto-ingested/v08-batch-hybrid.md` (Volume 8: Batch, Run-to-Run, and Hybrid Control — Semi-Batch Exothermic Reactor dosing safety, repeated runs)
  - `raw-material/auto-ingested/v14-semiconductor.md` (Volume 14: Semiconductor Manufacturing — Run-to-Run control where little can be measured in the chamber)
  - `raw-material/auto-ingested/v19-biological-human.md` (Volume 19: Biological Systems — sparse samples)
- **Pinned Frontier Sources:**
  - `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md` (Åström 2000 minimum bandwidth requirement for unstable poles)
  - `raw-material/frontier-sources/desborough-miller-starr-bauer-industrial-loop-health.md` (Moyne, Del Castillo & Hurwitz 2000/2018 Semiconductor Run-to-Run EWMA control & virtual metrology)

---

**Why can holding a semi-batch reactor at a calm, cold temperature still lead to delayed thermal runaway, and why does 100% single-run correction amplify noise across wafer runs?**

## 1. Open-Loop Instability & Hidden Accumulation in Reactors

Many high-value plants will not stay put if left alone. In Volume 7 (`raw-material/auto-ingested/v07-nonlinear-stabilization.md`), an **Exothermic CSTR** balances Arrhenius heat generation—which grows *exponentially* with temperature—against jacket cooling that grows only *linearly*. Between the cold quenched state and the hot runaway state sits an **open-loop unstable middle steady state** where conversion and selectivity are often best.

Åström (2000, `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md`) establishes a sharp reversal for open-loop unstable poles $p > 0$: unlike stable plants (where slower tuning is safer), an unstable plant demands a **minimum closed-loop bandwidth** ($\omega_c > p$). If actuator saturation, sensor delay, or conservative tuning drops bandwidth below that floor, thermal runaway or pendulum collapse is unavoidable.

Volume 8 (`raw-material/auto-ingested/v08-batch-hybrid.md`) uncovers an even subtler **`information`** trap in a **Semi-Batch Exothermic Reactor**: if an operator doses reactant while holding the reactor too cold, temperature looks perfectly calm at setpoint while unreacted reagent silently piles up inside the vessel. Once ignition finally starts, the stored chemical energy overwhelms jacket cooling—making dosing rate (inventory of unreacted reagent), not just temperature, the true safety layer.

## 2. Batch & Semiconductor Run-to-Run (R2R) Control

Batch chemical processes and semiconductor wafer chambers (etch, lithography, CMP; Vol 8 & Vol 14) have no steady state, and critical product metrics (film thickness, critical dimension, endpoint conversion) often cannot be measured inside the chamber during the run. Measurements arrive only *after* a wafer or batch finishes.

**Run-to-Run (R2R) EWMA Control** (Moyne, Del Castillo & Hurwitz 2000/2018, `raw-material/frontier-sources/desborough-miller-starr-bauer-industrial-loop-health.md`) bridges this sparse-information gap across discrete runs $k$:
$$y_k = b u_k + a_k + \epsilon_k, \qquad \hat{a}_{k+1} = \lambda (y_k - b u_k) + (1 - \lambda)\hat{a}_k, \qquad u_{k+1} = \frac{y_{\text{target}} - \hat{a}_{k+1}}{b}$$

The discount weight $\lambda \in (0, 1]$ governs an inescapable bias-variance trade-off under limited **`information`**:
- **Small $\lambda$:** Filters wafer-to-wafer measurement noise cleanly, but lags behind rapid chamber drift or sudden post-maintenance tool shifts.
- **Large $\lambda$:** Tracks fast drift quickly, but chases random metrology noise, inflating output variance (the classic over-adjustment / Deming funnel mistake).

## 3. Three-Lens Synthesis & Gap Diagnosis

- **Academia:** Proves unstable-pole bandwidth lower bounds (Åström 2000) and stability/variance regions for single- and double-EWMA R2R controllers under drift plus white noise.
- **Industrial Lab:** Semiconductor fabs combine EWMA R2R with **virtual metrology** (predicting wafer quality from chamber sensor traces between sparse physical metrology steps) and operating-setting bounds to protect yield.
- **Industry Production Reality:** In batch chemical plants (Vol 8, 12, 13), relying on temperature alone without tracking reagent accumulation causes delayed runaway; in semiconductor fabs (Vol 14), high-mix product threads with sparse metrology cause mis-threaded EWMA states to over-correct healthy tools.
- **Gap Diagnosis:** When key internal states (unreacted reagent, chamber wall buildup) are unmeasured during a run, tight tracking of the *visible* variable can create a false sense of safety—requiring accumulation-aware dosing and noise-bounded inter-run updates.

---

# How do you control an unstable plant or a batch whose quality is only measured after it finishes?

> How can a cold, calm batch reactor still explode, and how do you steer a wafer tool measured only after each run?

## The Core Answer

A batch reactor can hold a calm temperature while hidden fuel keeps piling up inside until it ignites all at once. Likewise, a wafer tool often reveals its result only after a run ends, so you must blend the latest check with past runs. If you react too hard to one reading, you chase random noise instead of real drift.

## Five Steps Down to the Root Limit (Information)
1. **What changed:** Engineers bound reactant dosing/accumulation in semi-batch reactors, maintain minimum closed-loop bandwidth on open-loop unstable plants, and apply exponentially weighted moving average (EWMA) recipe updates between discrete runs.
2. **Why it helps:** Limiting unreacted inventory prevents hidden energy storage from overwhelming cooling, while EWMA discounting separates gradual tool drift from random wafer-to-wafer measurement noise.
3. **Why that matters:** Overcomes the information gap where internal chemical accumulation or in-chamber wafer thickness cannot be observed directly during the run.
4. **Concrete picture:** Adjusting a dart thrower's aim only after seeing each dart land: correcting 100% of every single miss makes you zig-zag wildly around the bullseye, while a gentle blended shift tracks true wind drift.
5. **What would disprove it:** If an EWMA controller with weight 1.0 (full single-run correction) produces lower output variance than an intermediate weight (0.2 to 0.4) under slow drift plus white measurement noise, this explanation fails.

## Where This Applies — and Where It Stops
- **Familiar situation:** Adjusting oven baking time for the next batch of cookies based on how dark the last tray came out, without overreacting to one slightly burnt cookie.
- **Where this stops matching:** In a semi-batch exothermic reactor, chemical energy piles up invisibly inside the pot and releases exponentially once ignition crosses a threshold—cookies do not undergo thermal runaway.
- **Boundary / counterexample:** Single-EWMA lags behind rapid linear ramp drift (requiring double-EWMA), and high-mix fab threads lose accuracy if unrelated products share one EWMA state.
- **Transfer check:** A 3D-printer farm measures part width only after each 2-hour print finishes. The engineer sets the auto-calibrator to cancel 100% of every part's width error on the next print, and part variation doubles. *Predict why 100% correction doubled variation and name the blended update rule that fixes it.*
  - *Strong answer:* Explains that 100% correction (lambda=1) feeds random single-print measurement noise directly into the next recipe (over-adjustment), and specifies EWMA Run-to-Run control with an intermediate weight (e.g., 0.2–0.4) to filter noise while tracking nozzle wear.
  - *Common misconception:* Assumes the caliper is broken and disables all between-run adjustment.

## Technical Terms & Sources
- **Technical terms:** **Open-Loop Unstable Pole** (a runaway tendency that forces feedback to act faster than a minimum speed floor), **Semi-Batch Reagent Accumulation** (hidden buildup of unburned fuel while temperature still looks calm), **Run-to-Run (R2R) EWMA Control** (blending each post-run measurement with past runs to adjust the next recipe), **Virtual Metrology** (estimating hidden wafer quality from live chamber traces between physical checks)
- **Source:** `research/deep-surveys/nonlinear-stability-batch-run-to-run.md` (SHA-256: `e513b0f7d7de5837…`)
- **Scope limits:** EWMA R2R equations do not guarantee stability if process gain sign flips or if metrology delay spans multiple wafers without delay-aware state updates.

*Draft under human review.*
