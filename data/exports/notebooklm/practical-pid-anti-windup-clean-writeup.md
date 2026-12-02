# Why does a stuck valve make a standard controller overshoot long after the jam clears? — Clean Companion Writeup

> **Domain:** `apmonitor-interactive-control-engineering-concepts-research` · **Fundamental Limit:** `boundary_constraint` · **Status:** `draft_awaiting_meaning_review`

## 1. Plain-Language Takeaway
**Puzzle:** Why does a controller that hits a full-open valve keep overshooting long after the upset ends?

When a valve hits its hard stop, a naive controller keeps adding past error into its memory. Once the target is reached, that bloated memory keeps a full push on the valve and causes a big overshoot. If the valve never hits its stop, this hidden build-up does not appear.

## 2. 5-Rung Why-Ladder
1. **What changed:** Controllers use velocity-form updates or back-calculation clamping so the integral term tracks the actual saturated valve position instead of integrating unconstrained error.
2. **Why it helps:** Halting integral growth at the actuator limit prevents stored error from holding the valve pinned after the process crosses setpoint.
3. **Why that matters:** Removes recovery lag and overshoot imposed by hard physical boundary_constraint stops on real valves, heaters, and throttles.
4. **Simple picture:** Pressing a car's gas pedal harder into the floorboard on a steep hill does not make the engine stronger, yet keeping your foot glued down after the crest launches you past the speed limit.
5. **What would disprove it:** If an unclamped position-form PID driven into 100% saturation for 30 seconds recovers with the same settling time and overshoot as a back-calculation anti-windup PID, this explanation fails.

## 3. Analogy & Where It Breaks
- **Familiar example:** Holding down the up-arrow on a thermostat that is already maxed out at 100% heat, then forgetting to release it when the room finally warms up.
- **Where it breaks:** A thermostat button has no hidden running sum; a PID integrator accumulates error continuously over time, so the longer the saturation lasts, the worse the delayed overshoot becomes.

## 4. Active-Recall Transfer Check
- **Scenario:** A battery charger controller tries to hold a solar microgrid bus at 48 V during a cloud burst. The battery hits its maximum discharge current limit for ten minutes, and when the sun returns, bus voltage spikes to 54 V.
- **Question:** *Predict what caused the post-cloud voltage spike and name the missing control guard.*
- **Strong answer:** Identifies integral windup accumulated while discharge current sat clamped at its ceiling, and specifies back-calculation or velocity-form anti-windup tied to actual current limit.
- **Common misconception:** Blames sensor noise or recommends removing integral action completely.
