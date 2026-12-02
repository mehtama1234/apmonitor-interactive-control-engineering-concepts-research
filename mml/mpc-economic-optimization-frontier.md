# When does planning moves ahead for real profit beat chasing a fixed setpoint?

> **Status:** `draft_awaiting_meaning_review` · `claims_allowed: false` · **Everyday words:** plan, ahead, cost, band, wear

## Layer 1 — Everyday Puzzle & Plain Answer
**Puzzle:** Why can chasing a fixed steady setpoint waste money when a planner can look ahead at prices and limits?

Holding a fixed target ignores changing prices and forces you to buy energy at peak rates. A controller that can plan ahead shifts work inside a safe band to cut real cost while respecting every limit. If the planner ignores valve wear or trusts a stale model, it thrashes equipment and loses its gain.

## 5-Rung Why-Ladder (Fundamental Limit: `incentive_or_proxy_gap`)
1. **What changed:** Receding-horizon Model Predictive Control (MPC) and Economic MPC (EMPC) optimize multi-step future moves directly against hard constraints and true economic cost, paired with move-rate suppression.
2. **Why it helps:** Looking ahead across a prediction horizon lets the controller pre-store thermal or material inventory during low-cost periods while staying strictly inside constraint bands.
3. **Why that matters:** Closes the incentive_or_proxy_gap between tracking an arbitrary constant setpoint and minimizing actual plant cost or energy use.
4. **Simple picture:** Pre-cooling a house while electricity is cheap in the morning so the air conditioner can coast inside a comfortable temperature band during expensive afternoon peak hours.
5. **What would disprove it:** If a receding-horizon Economic MPC with accurate price forecasts and a thermal storage band spends the same or more electricity than a fixed-setpoint tracking controller under time-of-use tariffs, this explanation fails.

## Layer 2 — Familiar Example, Break Point & Transfer Check
- **Familiar situation:** Charging an electric car overnight when power is cheap instead of plugging in at 6 PM peak rates, while still guaranteeing enough range by morning.
- **Where the analogy breaks:** In a continuous plant, aggressive dynamic economic chasing can slam valves back and forth and cause mechanical wear or instability unless move-rate limits and stability constraints are enforced.
- **Boundary / counterexample:** When the prediction model drifts from the real plant or forecasts are wrong, EMPC pushes into false limits and loses economic value faster than conservative tracking.
- **Transfer puzzle:** A cold-storage warehouse pays 3x more for electricity between 4 PM and 8 PM. Its thermostat holds the freezer rigidly at -18 C all day, even though food stays safe anywhere between -22 C and -16 C. *Predict how a look-ahead economic planner cuts the power bill and name the two guards needed so compressors do not wear out or thaw food.*
  - *Strong answer:* Explains pre-cooling toward -22 C before 4 PM and coasting up toward -16 C during peak rates, and names hard temperature-band constraints plus compressor move-rate/cycling suppression guards.
  - *Common misconception:* Assumes holding -18 C steady always uses the least total money.

## Layer 3 — Technical Names & Provenance
- **Technical names:** **Receding-Horizon MPC** (re-solving a multi-step plan at every tick and applying only the first move), **Economic MPC (EMPC)** (optimizing true dollar or energy cost directly instead of a fixed target proxy), **Move Suppression / Rate Constraint** (penalizing or capping how fast a valve can jump so equipment does not wear out), **Data-Enabled Predictive Control (DeePC)** (building the multi-step planner directly from past input-output trajectories instead of a fitted formula)
- **Source:** `research/deep-surveys/mpc-economic-optimization-frontier.md` (SHA-256: `ec0fac6c5fa06d92…`)
- **What proof does not establish:** EMPC and DeePC papers do not eliminate the need for ongoing model/data maintenance or hardware safety interlocks when plant dynamics shift.
