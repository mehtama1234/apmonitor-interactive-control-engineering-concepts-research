# Why does slowing a controller down make an exothermic reactor run away instead of calming it?

> **Status:** `draft_awaiting_meaning_review` · `claims_allowed: false` · **Everyday words:** tip, fast, slow, delay, catch

## Layer 1 — Everyday Puzzle & Plain Answer
**Puzzle:** Why can being cautious and turning down the controller gain trigger a runaway in a heat-making reactor?

An unstable reactor or upright broomstick wants to tip away on its own, so you must act fast enough to catch it. If you make feedback too slow, the heat grows faster than cooling can pull it back. When sensor delay is also long, no tuning can catch the tip before it runs away.

## 5-Rung Why-Ladder (Fundamental Limit: `feedback_or_delay`)
1. **What changed:** Engineers keep closed-loop bandwidth above the open-loop unstable pole rate and physically shrink jacket/sensor delay via fast inner cascades instead of detuning gains.
2. **Why it helps:** Acting faster than the exponential heat-release growth rate pulls temperature back inside the cooling envelope before runaway accelerates past cooling capacity.
3. **Why that matters:** Respects the tight feedback_or_delay window where unstable plants require both a minimum speed floor and a delay-imposed speed ceiling.
4. **Simple picture:** Balancing a tall broomstick upright on your palm: moving your hand too slowly lets it fall, and watching it through a delayed video screen makes catching it impossible.
5. **What would disprove it:** If an open-loop unstable exothermic reactor remains stabilized as feedback gain drops toward zero or as measurement delay exceeds twice the runaway time constant, this explanation fails.

## Layer 2 — Familiar Example, Break Point & Transfer Check
- **Familiar situation:** Balancing a vertical stick on your fingertip by making quick small moves before it leans too far to recover.
- **Where the analogy breaks:** A falling stick just hits the floor; in an exothermic chemical reactor, exponential Arrhenius heat release accelerates violently once temperature crosses the cooling-valve saturation limit.
- **Boundary / counterexample:** Once cooling water hits 100% open or delay exceeds the critical pole-delay product, no linear software tuning can arrest thermal runaway—independent safety dumps or quench trips are mandatory.
- **Transfer puzzle:** A self-balancing two-wheeled delivery robot starts jittering on rough pavement. A technician adds a 0.4-second smoothing filter to the tilt sensor and cuts the pitch gain in half to quiet the motors. *Predict what happens to the robot immediately after the change and name the two physical limits violated.*
  - *Strong answer:* Predicts the robot falls over immediately because cutting gain drops below the minimum stabilization bandwidth while the 0.4-second filter adds lag past the unstable pole-delay wall.
  - *Common misconception:* Assumes smoothing the sensor and lowering gain will make the robot ride more calmly.

## Layer 3 — Technical Names & Provenance
- **Technical names:** **Open-Loop Unstable Pole** (a self-amplifying tip rate that forces feedback to act faster than a minimum speed floor), **Arrhenius S-Curve** (heat release that climbs exponentially with temperature against straight-line cooling), **Pole-Delay Product Limit** (the hard wall where travel lag leaves no room to react fast enough to catch a runaway), **Region of Attraction** (the safe zone of starting temperatures from which cooling still has enough power to recover)
- **Source:** `research/deep-surveys/exothermic-runaway-nonlinear-stabilization.md` (SHA-256: `7ff4e185687d84ab…`)
- **What proof does not establish:** Linear minimum-bandwidth bounds do not capture finite cooling-valve saturation; large disturbances still require nonlinear region-of-attraction checks and hardware quench interlocks.
