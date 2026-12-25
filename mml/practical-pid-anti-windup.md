# Why does a stuck valve make a standard controller overshoot long after the jam clears?

> Why does a controller that hits a full-open valve keep overshooting long after the upset ends?

## The Core Answer

When a valve hits its hard stop, a naive controller keeps adding past error into its memory. Once the target is reached, that bloated memory keeps a full push on the valve and causes a big overshoot. If the valve never hits its stop, this hidden build-up does not appear.

## Five Steps Down to the Root Limit (Boundary Constraint)
1. **What changed:** Controllers use velocity-form updates or back-calculation clamping so the integral term tracks the actual saturated valve position instead of integrating unconstrained error.
2. **Why it helps:** Halting integral growth at the actuator limit prevents stored error from holding the valve pinned after the process crosses setpoint.
3. **Why that matters:** Removes recovery lag and overshoot imposed by hard physical boundary_constraint stops on real valves, heaters, and throttles.
4. **Concrete picture:** Pressing a car's gas pedal harder into the floorboard on a steep hill does not make the engine stronger, yet keeping your foot glued down after the crest launches you past the speed limit.
5. **What would disprove it:** If an unclamped position-form PID driven into 100% saturation for 30 seconds recovers with the same settling time and overshoot as a back-calculation anti-windup PID, this explanation fails.

## Where This Applies — and Where It Stops
- **Familiar situation:** Holding down the up-arrow on a thermostat that is already maxed out at 100% heat, then forgetting to release it when the room finally warms up.
- **Where this stops matching:** A thermostat button has no hidden running sum; a PID integrator accumulates error continuously over time, so the longer the saturation lasts, the worse the delayed overshoot becomes.
- **Boundary / counterexample:** Anti-windup cannot supply extra physical power when an actuator is undersized, and it cannot fix mechanical valve stiction that causes limit-cycle hunting.
- **Transfer check:** A battery charger controller tries to hold a solar microgrid bus at 48 V during a cloud burst. The battery hits its maximum discharge current limit for ten minutes, and when the sun returns, bus voltage spikes to 54 V. *Predict what caused the post-cloud voltage spike and name the missing control guard.*
  - *Strong answer:* Identifies integral windup accumulated while discharge current sat clamped at its ceiling, and specifies back-calculation or velocity-form anti-windup tied to actual current limit.
  - *Common misconception:* Blames sensor noise or recommends removing integral action completely.

## Technical Terms & Sources
- **Technical terms:** **Integral Windup** (runaway growth of past-error memory while the valve sits pinned at a stop), **Back-Calculation Anti-Windup** (bleeding excess memory away using the gap between desired and actual valve position), **Velocity-Form PID** (calculating only the step change from the real clamped valve position), **SIMC Tuning** (choosing one closed-loop speed knob that balances calm recovery against delay)
- **Source:** `research/deep-surveys/practical-pid-anti-windup.md` (SHA-256: `5b0002d6903ba8e2…`)
- **Scope limits:** SIMC rules and anti-windup blocks do not eliminate oscillations caused by mechanical valve stiction or nonlinear gain jumps unless combined with valve maintenance and gain scheduling.

*Draft under human review.*
