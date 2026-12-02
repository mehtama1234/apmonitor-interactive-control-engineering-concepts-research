# Why does a steering rule that works smoothly in a parking lot swing wildly at highway speed?

> **Status:** `draft_awaiting_meaning_review` · `claims_allowed: false` · **Everyday words:** speed, turn, weave, wind, share

## Layer 1 — Everyday Puzzle & Plain Answer
**Puzzle:** Why does a lane-keeping steering gain that rides smoothly at slow speed weave violently on the highway?

A small wheel turn swings a car's heading much faster at highway speed than in a parking lot, making a fixed gain weave violently. Dividing lane error by forward speed keeps steering calm across speeds, while payload and wind observers catch gusts early. When a vehicle has extra thrusters, an allocator lets healthy motors share the load if one hits its limit.

## 5-Rung Why-Ladder (Fundamental Limit: `waiting_or_movement`)
1. **What changed:** Autonomous vehicles normalize lateral steering gain by forward speed (Stanley law), pair payload feedforward with wind disturbance observers, and separate outer motion control from constrained inner control allocation.
2. **Why it helps:** Dividing cross-track gain by forward speed cancels kinematic yaw-rate growth with speed, while control allocation redistributes force/torque across redundant actuators when one saturates or fails.
3. **Why that matters:** Respects waiting_or_movement limits of vehicle inertia, steering kinematics, and individual rotor/thruster saturation.
4. **Simple picture:** Turning bicycle handlebars ten degrees while walking gently nudges you sideways, while turning ten degrees downhill at 30 mph throws you off the bike.
5. **What would disprove it:** If a fixed-gain lateral steering controller stays equally damped across a 5x increase in road speed (5 m/s to 25 m/s) as a speed-normalized Stanley controller, this explanation fails.

## Layer 2 — Familiar Example, Break Point & Transfer Check
- **Familiar situation:** Making tiny millimeter adjustments on a highway steering wheel compared to big half-turns while parallel parking.
- **Where the analogy breaks:** At very high speeds or slick roads, tire slip angles and lateral acceleration limits also enter—kinematic Stanley alone eventually needs dynamic tire models and stability control.
- **Boundary / counterexample:** Kinematic path-following breaks down when lateral acceleration exceeds tire friction limits (drifting/skidding), requiring dynamic vehicle models and CBF/ESC safety envelopes.
- **Transfer puzzle:** An autonomous delivery boat tracks a canal centerline using a rudder controller tuned at 2 knots. When the boat accelerates to 12 knots in open water, it begins snaking violently from bank to bank. *Predict why accelerating 6x caused violent snaking and name the speed-scaling fix.*
  - *Strong answer:* Explains that rudder turning rate scales with forward water speed, multiplying lateral loop gain by 6x into instability, and specifies normalizing cross-track steering gain inversely with speed (Stanley-style law).
  - *Common misconception:* Assumes waves or rudder backlash appeared suddenly at 12 knots.

## Layer 3 — Technical Names & Provenance
- **Technical names:** **Stanley Path-Following Law** (dividing lane offset by forward speed inside an arctan steering rule so highway driving stays calm), **Disturbance Observer (Wind Estimator)** (comparing expected motion against measured motion to infer and cancel hidden wind gusts), **Over-Actuated Control Allocation** (splitting desired force and torque across extra motors while obeying each motor's limit), **Kinematic Bicycle Model** (a geometric rolling-wheel approximation linking steering angle and speed to turn rate)
- **Source:** `research/deep-surveys/motion-robotics-contact-allocation.md` (SHA-256: `2950f7ef6d63b19f…`)
- **What proof does not establish:** Kinematic Stanley simulations do not model tire slip saturation on ice or aeroelastic rotor-blade dynamics in severe turbulence.
