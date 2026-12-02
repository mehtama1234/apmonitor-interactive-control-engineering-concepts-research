# Why does one symmetric controller hunt wildly when a spray cools a vessel nine times faster than heaters warm it? — Clean Companion Writeup

> **Domain:** `apmonitor-interactive-control-engineering-concepts-research` · **Fundamental Limit:** `boundary_constraint` · **Status:** `draft_awaiting_meaning_review`

## 1. Plain-Language Takeaway
**Puzzle:** Why does a single symmetric pressure controller oscillate violently when cold spray cools a vessel nine times faster than heaters warm it?

When a cold spray acts nine times stronger than electric heaters, one shared tuning is either too weak to warm or too strong when cooling. Scaling controller gain down on the strong spray side with a calm middle band stops the pressure swing. On fusion coils, independent safety limits still sit underneath every fast controller.

## 2. 5-Rung Why-Ladder
1. **What changed:** Engineers use gain-scheduled asymmetric split-range control (with a calm handoff deadband) on pressurizers and wrap fast plasma controllers inside deterministic hardware protection envelopes.
2. **Why it helps:** Matching controller gain inversely to each actuator's physical strength keeps loop gain constant across the handoff, preventing spray-side overshoots and heater-spray fighting.
3. **Why that matters:** Keeps nuclear primary pressure and tokamak plasma trajectories strictly inside hard physical boundary_constraint limits without limit-cycle wear.
4. **Simple picture:** Driving a car whose gas pedal barely creeps forward while the brake locks the wheels at a feather touch: you must press gently on the brake and firmly on the gas to ride smoothly.
5. **What would disprove it:** If a single fixed-gain PID tuned for slow heaters stays non-oscillatory when handed to a 9x stronger cold spray valve, this explanation fails.

## 3. Analogy & Where It Breaks
- **Familiar example:** Adjusting a kitchen faucet where the hot tap trickles slowly while the cold tap blasts full force at the slightest turn.
- **Where it breaks:** In a nuclear pressurizer or fusion tokamak, crossing pressure or coil-wall limits triggers safety-grade SCRAM or plasma disruptions—not just an uncomfortable rinse.

## 4. Active-Recall Transfer Check
- **Scenario:** A greenhouse holds humidity using a tiny misting nozzle (raises humidity slowly) and a huge industrial exhaust fan (drops humidity 10x faster). Under one shared PID, humidity swings violently every time the fan clicks on.
- **Question:** *Predict why the shared PID cycles when the fan starts and name the split-range adjustment that calms it.*
- **Strong answer:** Explains that the 10x stronger exhaust fan multiplies loop gain by 10x and drives overshoot/hunting, and specifies scaling controller gain down by ~10x on the exhaust branch plus a narrow center deadband.
- **Common misconception:** Assumes replacing the exhaust fan with a slower fan is the only fix.
