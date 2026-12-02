# Why does a steering rule that works smoothly in a parking lot swing wildly at highway speed? — Clean Companion Writeup

> **Domain:** `apmonitor-interactive-control-engineering-concepts-research` · **Fundamental Limit:** `waiting_or_movement` · **Status:** `draft_awaiting_meaning_review`

## 1. Plain-Language Takeaway
**Puzzle:** Why does a lane-keeping steering gain that rides smoothly at slow speed weave violently on the highway?

A small wheel turn swings a car's heading much faster at highway speed than in a parking lot, making a fixed gain weave violently. Dividing lane error by forward speed keeps steering calm across speeds, while payload and wind observers catch gusts early. When a vehicle has extra thrusters, an allocator lets healthy motors share the load if one hits its limit.

## 2. 5-Rung Why-Ladder
1. **What changed:** Autonomous vehicles normalize lateral steering gain by forward speed (Stanley law), pair payload feedforward with wind disturbance observers, and separate outer motion control from constrained inner control allocation.
2. **Why it helps:** Dividing cross-track gain by forward speed cancels kinematic yaw-rate growth with speed, while control allocation redistributes force/torque across redundant actuators when one saturates or fails.
3. **Why that matters:** Respects waiting_or_movement limits of vehicle inertia, steering kinematics, and individual rotor/thruster saturation.
4. **Simple picture:** Turning bicycle handlebars ten degrees while walking gently nudges you sideways, while turning ten degrees downhill at 30 mph throws you off the bike.
5. **What would disprove it:** If a fixed-gain lateral steering controller stays equally damped across a 5x increase in road speed (5 m/s to 25 m/s) as a speed-normalized Stanley controller, this explanation fails.

## 3. Analogy & Where It Breaks
- **Familiar example:** Making tiny millimeter adjustments on a highway steering wheel compared to big half-turns while parallel parking.
- **Where it breaks:** At very high speeds or slick roads, tire slip angles and lateral acceleration limits also enter—kinematic Stanley alone eventually needs dynamic tire models and stability control.

## 4. Active-Recall Transfer Check
- **Scenario:** An autonomous delivery boat tracks a canal centerline using a rudder controller tuned at 2 knots. When the boat accelerates to 12 knots in open water, it begins snaking violently from bank to bank.
- **Question:** *Predict why accelerating 6x caused violent snaking and name the speed-scaling fix.*
- **Strong answer:** Explains that rudder turning rate scales with forward water speed, multiplying lateral loop gain by 6x into instability, and specifies normalizing cross-track steering gain inversely with speed (Stanley-style law).
- **Common misconception:** Assumes waves or rudder backlash appeared suddenly at 12 knots.
