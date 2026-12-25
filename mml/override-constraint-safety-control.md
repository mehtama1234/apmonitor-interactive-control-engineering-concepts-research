# How do you run near a money-making edge without crossing the safety cliff?

> How can a plant run close to its profitable limit without slamming past its safety cliff?

## The Core Answer

Running far from an edge wastes capacity, so plants pair a normal controller with a safety guard that can share the same valve. A selector lets the guard switch in immediately when a limit nears, keeping the machine safe. If the idle controller winds up while waiting, the switch arrives too late.

## Five Steps Down to the Root Limit (Boundary Constraint)
1. **What changed:** Engineers place a min/max override selector (or a Control Barrier Function safety filter) between competing controllers and a shared actuator, paired with external reset feedback.
2. **Why it helps:** The safety loop takes command the instant the state approaches a hard equipment limit, while external reset tracking keeps both controllers ready for bumpless handoff.
3. **Why that matters:** Enforces hard physical boundary_constraint envelopes (surge line, pressure, thermal limits) without abandoning profitable operation during normal periods.
4. **Concrete picture:** An airplane's flight-envelope protection that lets the pilot steer freely in normal flight, yet smoothly overrides nose-up commands before the wing stalls.
5. **What would disprove it:** If a compressor running under a throughput loop with an anti-surge override selector still enters surge limit cycles when downstream flow is throttled, or if removing external reset feedback causes no handoff delay, this explanation fails.

## Where This Applies — and Where It Stops
- **Familiar situation:** A car's anti-lock braking system letting your foot control braking normally, then instantly pulsing pressure the moment a wheel is about to lock.
- **Where this stops matching:** ABS acts in milliseconds on one wheel without an idle outer integrator; in process override loops, the unselected controller's integrator must continuously track the selected valve or handoff stalls.
- **Boundary / counterexample:** Neither an override selector nor a CBF-QP can save a plant if the actuator lacks physical capacity to arrest the disturbance once the margin is too narrow.
- **Transfer check:** A fast-charging EV station maximizes current to finish quickly while a battery temperature guard shares the same current command. When cell temperature spikes, the guard takes 40 seconds to pull current down. *Predict why the temperature guard reacted 40 seconds late and name the missing wiring fix.*
  - *Strong answer:* Diagnoses unselected-controller integral windup while the guard was idle at cool temperatures, and specifies external reset feedback tracking the actual selected current command.
  - *Common misconception:* Assumes the selector switch itself has a 40-second software delay.

## Technical Terms & Sources
- **Technical terms:** **Override Selector (Auctioneering)** (a min or max gate that hands a shared valve to whichever controller keeps the plant safe), **External Reset Feedback** (feeding the actual selected valve position back to idle controllers so their memory stays ready), **Split-Range Control** (dividing one command span across two complementary actuators like cooling and heating), **Control Barrier Function (CBF)** (a smooth mathematical guard that bends any command to keep the state inside the safe set)
- **Source:** `research/deep-surveys/override-constraint-safety-control.md` (SHA-256: `d89925246abcf915…`)
- **Scope limits:** Override selectors and CBF theory do not guarantee feasibility under severe actuator saturation or unmodeled sensor faults; independent hardware trips remain mandatory.

*Draft under human review.*
