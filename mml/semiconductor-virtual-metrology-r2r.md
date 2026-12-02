# Why does a standard wafer adjuster still drift behind tool wear, and how does a second slope term fix it?

> **Status:** `draft_awaiting_meaning_review` · `claims_allowed: false` · **Everyday words:** wear, lag, slope, late, check

## Layer 1 — Everyday Puzzle & Plain Answer
**Puzzle:** Why does a standard wafer-to-wafer adjuster always trail behind steady chamber wear, and how does tracking slope fix it?

When chamber wear drifts steadily every wafer, a simple average adjuster always looks backward and keeps a permanent lag. Adding a second term that tracks the slope of wear removes that steady lag without chasing random noise. If lab results arrive many wafers late, you must account for in-flight wafers or use a live check.

## 5-Rung Why-Ladder (Fundamental Limit: `information`)
1. **What changed:** Semiconductor fabs upgrade single-EWMA Run-to-Run (R2R) control to Double-EWMA (Predictor-Corrector Control) with context-thread isolation and confidence-gated virtual metrology.
2. **Why it helps:** Estimating both the current offset and the per-wafer drift slope eliminates steady-state ramp lag, while gating virtual metrology bridges multi-wafer measurement delays.
3. **Why that matters:** Overcomes the information blind spot where in-chamber wafer thickness is unobservable during processing and physical metrology arrives hours later.
4. **Simple picture:** Aiming at a clay target gliding steadily across the sky: aiming where the target just was always misses behind it, whereas tracking both its spot and its steady speed hits center.
5. **What would disprove it:** If a single-EWMA controller under steady linear chamber drift achieves zero steady-state bias equal to Double-EWMA without increasing noise variance, this explanation fails.

## Layer 2 — Familiar Example, Break Point & Transfer Check
- **Familiar situation:** Correcting a watch that loses two minutes every single day by setting it slightly ahead for tomorrow's drift instead of only resetting it to yesterday's error.
- **Where the analogy breaks:** In a wafer fab, metrology arrives with multi-wafer queue delay and random measurement noise across mixed product threads, so over-aggressive slope tracking can ring and ruin wafers.
- **Boundary / counterexample:** After a sudden chamber wet-clean (a sharp step shift rather than smooth drift), Double-EWMA's slope term can briefly overshoot unless reset or bounded, and virtual metrology must be gated off until recalibrated.
- **Transfer puzzle:** A CNC milling tool wears steadily by 2 microns per part, and a coordinate-measuring machine inspects parts 3 pieces behind. A single-EWMA adjuster leaves every part systematically undersized by 8 microns. *Predict why single-EWMA stayed 8 microns behind and name the two upgrades needed to remove the bias without oscillation.*
  - *Strong answer:* Explains that linear tool wear creates a permanent delta/lambda lag in single-EWMA, and specifies Double-EWMA to track the wear slope plus 3-part delay compensation so in-flight parts are not double-corrected.
  - *Common misconception:* Recommends setting lambda=1.0 to erase the 8-micron lag completely.

## Layer 3 — Technical Names & Provenance
- **Technical names:** **Double-EWMA (Predictor-Corrector Control)** (tracking both current offset and per-wafer wear slope so linear drift leaves zero steady lag), **Virtual Metrology (VM)** (predicting wafer thickness from live chamber traces while waiting for late lab checks), **Context Threading** (keeping separate drift memories for each chamber-and-product pair so tools do not corrupt each other), **Metrology Delay Compensation** (accounting for wafers already in flight so the adjuster does not double-correct the same error)
- **Source:** `research/deep-surveys/semiconductor-virtual-metrology-r2r.md` (SHA-256: `47fa08b4f391db36…`)
- **What proof does not establish:** Double-EWMA stability bounds assume bounded plant-model gain error and stationary noise; unflagged tool maintenance events still require manual or automated reset triggers.
