# Why does a quiet plant hide the model you need to control it?

> **Status:** `draft_awaiting_meaning_review` · `claims_allowed: false` · **Everyday words:** nudge, level, speed, guess, range

## Layer 1 — Everyday Puzzle & Plain Answer
**Puzzle:** Why can you not learn how a tank or heater responds by watching it sit steady at one level?

If you never nudge the input across a wide range, a steady level hides how fast the tank reacts. You need clear moves at different heights so your guess matches both the true speed and size of the response. When the machine runs at a new height, its speed changes, so one narrow test stops working.

## 5-Rung Why-Ladder (Fundamental Limit: `sample_support`)
1. **What changed:** Engineers apply planned multi-level input steps and combine mass/energy balance structure with data fitting instead of regressing quiet closed-loop historian logs.
2. **Why it helps:** Deliberate input steps break feedback correlation and reveal how both steady gain and response speed shift across operating heights.
3. **Why that matters:** Removes the sample_support blind spot where narrow or quiet data leaves distinct physical models indistinguishable.
4. **Simple picture:** Testing a bike's brakes only while coasting slowly on flat ground tells you almost nothing about stopping distance downhill at highway speed.
5. **What would disprove it:** If a model fitted solely on quiet steady-state closed-loop data predicts step responses accurately across a 4x change in tank height without physical balance equations, this explanation fails.

## Layer 2 — Familiar Example, Break Point & Transfer Check
- **Familiar situation:** You check how stiff a car's steering feels by turning the wheel gently at different speeds in an empty lot instead of watching it parked.
- **Where the analogy breaks:** In a real industrial loop, an active controller fights disturbances while you watch, which can make passive logs point to the wrong sign of the gain—not just missing data.
- **Boundary / counterexample:** Even with rich excitation, unmeasured fouling or valve wear shifts parameters over months, so a one-time test eventually goes stale.
- **Transfer puzzle:** A greenhouse heater holds room temperature flat at 21 C all week while outside weather drifts. A student fits a heating model from that week's log and deploys it for a cold snap at 5 C. *Predict why the model misestimates heater power during the cold snap and name the missing test guard.*
  - *Strong answer:* Explains that flat closed-loop logs correlate heater power with outdoor weather rather than causal heating gain, and asks for planned heater nudges across indoor/outdoor ranges plus a heat-balance term.
  - *Common misconception:* Assumes a full week of high-frequency logs has plenty of data points so the fitted model must be accurate.

## Layer 3 — Technical Names & Provenance
- **Technical names:** **FOPDT (First-Order Plus Time Delay)** (a three-number summary of gain, response speed, and delay), **Persistence of Excitation** (nudging the input across enough patterns that the data can separate real dynamics), **Skogestad Half Rule** (splitting the biggest leftover lag half into speed and half into delay), **Differential-Algebraic Equation (DAE) Model** (balance equations linking storage change to inflows and outflows)
- **Source:** `research/deep-surveys/process-dynamics-system-identification.md` (SHA-256: `91c37974762999e5…`)
- **What proof does not establish:** The surveyed chapters and GEKKO/DeePC papers do not guarantee safe online excitation without operator-set amplitude bounds or plant-specific safety interlocks.
