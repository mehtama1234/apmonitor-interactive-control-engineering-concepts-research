# How do you steer a blast furnace or grinding mill when one fuel takes five hours and ore shifts every hour?

> **Status:** `draft_awaiting_meaning_review` · `claims_allowed: false` · **Everyday words:** quick, slow, middle, room, shift

## Layer 1 — Everyday Puzzle & Plain Answer
**Puzzle:** How do you keep a blast furnace steady when coal acts in an hour, coke takes five hours, and ore changes every shift?

A quick fuel line catches sudden ore swings right away, but it soon hits its stop and runs out of room. A slow helper loop adjusts the five-hour fuel so the quick line stays near the middle of its range. When ore grade starts to shift, rare lab checks must update a balance model so the plan stays grounded.

## 5-Rung Why-Ladder (Fundamental Limit: `sample_support`)
1. **What changed:** Plants pair a fast, limited actuator with a slow, wide-range actuator in a mid-ranging control structure, and fuse sparse assays with physics balances and belt-speed-adapted delays.
2. **Why it helps:** The slow actuator steadily returns the fast actuator to mid-range, preserving bidirectional headroom for the next sudden ore shift without waiting five hours for slow burden travel.
3. **Why that matters:** Overcomes the sample_support shortage from rare cast dips and shifting ore grades while preventing fast-actuator saturation.
4. **Simple picture:** Steering a shopping cart with quick wrist twists to dodge bumps while turning your whole body slowly so your wrists never twist to their physical lock.
5. **What would disprove it:** If a blast furnace using only fast coal injection without slow coke mid-ranging avoids saturating its coal limit under a sustained ore-grade shift, this explanation fails.

## Layer 2 — Familiar Example, Break Point & Transfer Check
- **Familiar situation:** Using a small electric space heater for instant room comfort while slowly nudging the central furnace thermostat so the space heater does not stay pinned at 100% all night.
- **Where the analogy breaks:** In a blast furnace or mining conveyor, the slow burden travels for five hours (or variable belt speeds shift transport delay), and hearth temperature is only sampled once per cast.
- **Boundary / counterexample:** Mid-ranging cannot compensate if the slow actuator is tuned too aggressively relative to its 5-hour dead time, which causes slow burden oscillations.
- **Transfer puzzle:** A hybrid microgrid uses a fast, small lithium battery (5-minute capacity) and a slow diesel generator (10-minute warm-up) to hold grid frequency steady when factory load jumps permanently by 20%. *Predict what happens if only the battery regulates frequency, and describe the mid-ranging loop that keeps the grid safe.*
  - *Strong answer:* Predicts the small battery drains completely and trips the grid under the sustained 20% jump; specifies a slow mid-ranging loop ramping the diesel generator to restore battery power/state-of-charge back to mid-range.
  - *Common misconception:* Assumes the fast battery can absorb a permanent load step if its proportional gain is high enough.

## Layer 3 — Technical Names & Provenance
- **Technical names:** **Mid-Ranging (Habituating) Control** (using a slow wide actuator to keep a fast narrow actuator centered with plenty of room), **Speed-Dependent Transport Delay** (pipe or conveyor travel time that shrinks as belt speed rises), **Multi-Rate Assay Fusion** (anchoring continuous indirect sensors to rare lab or cast measurements), **SAG Mill Impact-Zone Inference** (estimating hidden ore charge inside a tumbling mill from power, pressure, and sound)
- **Source:** `research/deep-surveys/mining-metals-sparse-assay-control.md` (SHA-256: `268153557bf9efbb…`)
- **What proof does not establish:** Mid-ranging structure alone does not diagnose sensor fouling or sudden mine-face mineralogy changes without periodic physical assay recalibration.
