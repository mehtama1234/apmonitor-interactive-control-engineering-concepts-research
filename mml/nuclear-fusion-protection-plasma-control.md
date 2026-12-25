# Why does one symmetric controller hunt wildly when a spray cools a vessel nine times faster than heaters warm it?

> Why does a single symmetric pressure controller oscillate violently when cold spray cools a vessel nine times faster than heaters warm it?

## The Core Answer

When a cold spray acts nine times stronger than electric heaters, one shared tuning is either too weak to warm or too strong when cooling. Scaling controller gain down on the strong spray side with a calm middle band stops the pressure swing. On fusion coils, independent safety limits still sit underneath every fast controller.

## Five Steps Down to the Root Limit (Boundary Constraint)
1. **What changed:** Engineers use gain-scheduled asymmetric split-range control (with a calm handoff deadband) on pressurizers and wrap fast plasma controllers inside deterministic hardware protection envelopes.
2. **Why it helps:** Matching controller gain inversely to each actuator's physical strength keeps loop gain constant across the handoff, preventing spray-side overshoots and heater-spray fighting.
3. **Why that matters:** Keeps nuclear primary pressure and tokamak plasma trajectories strictly inside hard physical boundary_constraint limits without limit-cycle wear.
4. **Concrete picture:** Driving a car whose gas pedal barely creeps forward while the brake locks the wheels at a feather touch: you must press gently on the brake and firmly on the gas to ride smoothly.
5. **What would disprove it:** If a single fixed-gain PID tuned for slow heaters stays non-oscillatory when handed to a 9x stronger cold spray valve, this explanation fails.

## Where This Applies — and Where It Stops
- **Familiar situation:** Adjusting a kitchen faucet where the hot tap trickles slowly while the cold tap blasts full force at the slightest turn.
- **Where this stops matching:** In a nuclear pressurizer or fusion tokamak, crossing pressure or coil-wall limits triggers safety-grade SCRAM or plasma disruptions—not just an uncomfortable rinse.
- **Boundary / counterexample:** Gain-scheduled split-range control cannot overcome stuck spray valves or failed pressure sensors; defense-in-depth independent safety trips remain mandatory.
- **Transfer check:** A greenhouse holds humidity using a tiny misting nozzle (raises humidity slowly) and a huge industrial exhaust fan (drops humidity 10x faster). Under one shared PID, humidity swings violently every time the fan clicks on. *Predict why the shared PID cycles when the fan starts and name the split-range adjustment that calms it.*
  - *Strong answer:* Explains that the 10x stronger exhaust fan multiplies loop gain by 10x and drives overshoot/hunting, and specifies scaling controller gain down by ~10x on the exhaust branch plus a narrow center deadband.
  - *Common misconception:* Assumes replacing the exhaust fan with a slower fan is the only fix.

## Technical Terms & Sources
- **Technical terms:** **Asymmetric Split-Range Control** (adjusting controller strength across two unequal actuators sharing one pressure loop), **Negative Moderator Temperature Coefficient** (built-in reactor physics where hotter water slows fission automatically), **Defense-in-Depth Protection Envelope** (independent hard safety limits sitting beneath normal or learned controllers), **Tokamak Vertical Instability** (millisecond magnetic tip tendency that coils must catch before plasma hits the wall)
- **Source:** `research/deep-surveys/nuclear-fusion-protection-plasma-control.md` (SHA-256: `36180374c9042195…`)
- **Scope limits:** Simplified pressurizer split-range models do not substitute for full nuclear thermal-hydraulic licensing codes or plasma MHD equilibrium solvers.

*Draft under human review.*
