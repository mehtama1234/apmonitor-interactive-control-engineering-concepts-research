# How do you control an unstable plant or a batch whose quality is only measured after it finishes?

> **Status:** `draft_awaiting_meaning_review` · `claims_allowed: false` · **Everyday words:** hidden, buildup, after, blend, noise

## Layer 1 — Everyday Puzzle & Plain Answer
**Puzzle:** How can a cold, calm batch reactor still explode, and how do you steer a wafer tool measured only after each run?

A batch reactor can hold a calm temperature while hidden fuel keeps piling up inside until it ignites all at once. Likewise, a wafer tool often reveals its result only after a run ends, so you must blend the latest check with past runs. If you react too hard to one reading, you chase random noise instead of real drift.

## 5-Rung Why-Ladder (Fundamental Limit: `information`)
1. **What changed:** Engineers bound reactant dosing/accumulation in semi-batch reactors, maintain minimum closed-loop bandwidth on open-loop unstable plants, and apply exponentially weighted moving average (EWMA) recipe updates between discrete runs.
2. **Why it helps:** Limiting unreacted inventory prevents hidden energy storage from overwhelming cooling, while EWMA discounting separates gradual tool drift from random wafer-to-wafer measurement noise.
3. **Why that matters:** Overcomes the information gap where internal chemical accumulation or in-chamber wafer thickness cannot be observed directly during the run.
4. **Simple picture:** Adjusting a dart thrower's aim only after seeing each dart land: correcting 100% of every single miss makes you zig-zag wildly around the bullseye, while a gentle blended shift tracks true wind drift.
5. **What would disprove it:** If an EWMA controller with weight 1.0 (full single-run correction) produces lower output variance than an intermediate weight (0.2 to 0.4) under slow drift plus white measurement noise, this explanation fails.

## Layer 2 — Familiar Example, Break Point & Transfer Check
- **Familiar situation:** Adjusting oven baking time for the next batch of cookies based on how dark the last tray came out, without overreacting to one slightly burnt cookie.
- **Where the analogy breaks:** In a semi-batch exothermic reactor, chemical energy piles up invisibly inside the pot and releases exponentially once ignition crosses a threshold—cookies do not undergo thermal runaway.
- **Boundary / counterexample:** Single-EWMA lags behind rapid linear ramp drift (requiring double-EWMA), and high-mix fab threads lose accuracy if unrelated products share one EWMA state.
- **Transfer puzzle:** A 3D-printer farm measures part width only after each 2-hour print finishes. The engineer sets the auto-calibrator to cancel 100% of every part's width error on the next print, and part variation doubles. *Predict why 100% correction doubled variation and name the blended update rule that fixes it.*
  - *Strong answer:* Explains that 100% correction (lambda=1) feeds random single-print measurement noise directly into the next recipe (over-adjustment), and specifies EWMA Run-to-Run control with an intermediate weight (e.g., 0.2–0.4) to filter noise while tracking nozzle wear.
  - *Common misconception:* Assumes the caliper is broken and disables all between-run adjustment.

## Layer 3 — Technical Names & Provenance
- **Technical names:** **Open-Loop Unstable Pole** (a runaway tendency that forces feedback to act faster than a minimum speed floor), **Semi-Batch Reagent Accumulation** (hidden buildup of unburned fuel while temperature still looks calm), **Run-to-Run (R2R) EWMA Control** (blending each post-run measurement with past runs to adjust the next recipe), **Virtual Metrology** (estimating hidden wafer quality from live chamber traces between physical checks)
- **Source:** `research/deep-surveys/nonlinear-stability-batch-run-to-run.md` (SHA-256: `e513b0f7d7de5837…`)
- **What proof does not establish:** EWMA R2R equations do not guarantee stability if process gain sign flips or if metrology delay spans multiple wafers without delay-aware state updates.
