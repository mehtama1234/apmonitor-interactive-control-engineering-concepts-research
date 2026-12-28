# apmonitor-interactive-control-engineering-concepts-research — Why does a steering rule that works smoothly in a parking lot swing wildly at highway speed?

# Speed-Normalized Steering and Prioritized Actuator Allocation Keep Motion Loops Stable Across Speeds

- **Slug:** `motion-robotics-contact-allocation`
- **Wave:** Wave 4 (Theme 16 of 16)
- **Fundamental Limit:** `waiting_or_movement`
- **review_status:** `draft_awaiting_meaning_review`
- **claims_allowed:** `false`
- **Primary Course Sources:**
  - `raw-material/auto-ingested/v20-motion-robotics.md` (Volume 20: Motion Control, Robotics, and Autonomous Systems — Autonomous Vehicle Stanley speed-dependent lane keeping, Drone Taxi payload feedforward & urban wind estimation, robot arm contact & control allocation)
- **Pinned Frontier Sources:**
  - `raw-material/frontier-sources/ames-2019-control-barrier-functions.md` (Ames et al. 2019 CBFs for robotic & vehicle safety)
  - `raw-material/frontier-sources/coulson-lygeros-dorfler-2019-deepc.md` (Coulson et al. 2019 DeePC applied to quadcopters)
  - `raw-material/frontier-sources/beal-hedengren-2018-gekko-optimization-suite.md` (Beal et al. 2018 GEKKO trajectory optimization)

---

**Why does a fixed steering gain that tracks smoothly at low speed diverge violently at high speed, and how do speed-normalized geometry and control allocation keep moving vehicles stable?**

## 1. Speed-Dependent Kinematics, Wind Observers & Over-Actuated Allocation

Volume 20 (`raw-material/auto-ingested/v20-motion-robotics.md`) moves from fluid tanks to rigid bodies moving through physical space—where **`waiting_or_movement`** limits (inertia, momentum, steering rate, rotor thrust saturation, and contact forces) govern every millisecond:

1. **Autonomous Vehicle Lane Keeping (Stanley Path-Following Law):** On a kinematic bicycle, steering angle $\delta$ creates yaw rate $\dot{\psi} = (v/L)\tan\delta$ proportional to road speed $v$. A fixed cross-track gain that tracks smoothly at parking-lot speeds violently oscillates on the open road. The **Stanley law** divides cross-track error $e$ by forward speed $v$ inside an $\arctan$ term:
   $$\delta(t) = \psi_e(t) + \arctan\!\left(\frac{k\, e(t)}{v(t) + v_0}\right)$$
   canceling speed dependence by construction while saturating smoothly for large lateral offsets.
2. **Drone Taxi Urban Wind & Payload Control:** A passenger multirotor picks up a new payload mass at every rooftop and hits sudden crosswind gusts emerging from between skyscrapers. Measuring or estimating payload mass for **thrust feedforward** immediately re-centers hover trim, while a **disturbance observer (wind estimator)** cancels sustained gusts far faster than pure integral windup.
3. **Over-Actuated Control Allocation & Contact Compliance:** Multi-rotor drones, satellites with redundant thrusters/reaction wheels, and marine vessels have more actuators ($m$) than controlled force/torque axes ($p < m$). **Control allocation** maps desired virtual wrench $\tau_d = B u$ onto individual actuators $u$ by minimizing energy/wear while respecting individual thruster limits—and redistributing load gracefully if one motor or thruster degrades!

## 2. Separating High-Level Motion From Low-Level Actuator Allocation

Decoupling motion control into (a) an outer trajectory/wrench controller (Stanley, MPC, or CBF safety filter) and (b) an inner **control allocator** ($\min_u \|u\|_W^2$ s.t. $Bu = \tau_d,\; u_{\min} \le u \le u_{\max}$) lets the vehicle survive actuator saturation or single-actuator loss without redesigning the outer guidance law.

## 3. Three-Lens Synthesis & Gap Diagnosis

- **Academia:** Establishes nonlinear path-following stability (Stanley), disturbance observers, CBF obstacle/contact invariance (Ames et al. 2019), and data-driven quadcopter predictive control (DeePC; Coulson et al. 2019).
- **Industrial Lab:** Autonomous vehicles, eVTOL/multirotor flight stacks, and spacecraft GNC separate trajectory planning, disturbance estimation, and constrained control allocation into modular real-time loops.
- **Industry Production Reality:** Fixed-gain steering or hover controllers tuned at nominal speed/weight destabilize at fast-road speed or under heavy urban payload/wind shifts; unallocated actuator saturation causes yaw/roll cross-coupling and loss of control.
- **Gap Diagnosis:** Physical motion cannot teleport—speed-normalized geometry (Stanley), payload/wind feedforward-observers, and prioritized control allocation are required so inertia and actuator limits never turn a tracking error into an unstable crash.

---

# Why does a steering rule that works smoothly in a parking lot swing wildly at highway speed?

> Why does a lane-keeping steering gain that rides smoothly at slow speed weave violently on the highway?

## The Core Answer

A small wheel turn swings a car's heading much faster at highway speed than in a parking lot, making a fixed gain weave violently. Dividing lane error by forward speed keeps steering calm across speeds, while payload and wind observers catch gusts early. When a vehicle has extra thrusters, an allocator lets healthy motors share the load if one hits its limit.

## Five Steps Down to the Root Limit (Waiting Or Movement)
1. **What changed:** Autonomous vehicles normalize lateral steering gain by forward speed (Stanley law), pair payload feedforward with wind disturbance observers, and separate outer motion control from constrained inner control allocation.
2. **Why it helps:** Dividing cross-track gain by forward speed cancels kinematic yaw-rate growth with speed, while control allocation redistributes force/torque across redundant actuators when one saturates or fails.
3. **Why that matters:** Respects waiting_or_movement limits of vehicle inertia, steering kinematics, and individual rotor/thruster saturation.
4. **Concrete picture:** Turning bicycle handlebars ten degrees while walking gently nudges you sideways, while turning ten degrees downhill at 30 mph throws you off the bike.
5. **What would disprove it:** If a fixed-gain lateral steering controller stays equally damped across a 5x increase in road speed (5 m/s to 25 m/s) as a speed-normalized Stanley controller, this explanation fails.

## Where This Applies — and Where It Stops
- **Familiar situation:** Making tiny millimeter adjustments on a highway steering wheel compared to big half-turns while parallel parking.
- **Where this stops matching:** At very high speeds or slick roads, tire slip angles and lateral acceleration limits also enter—kinematic Stanley alone eventually needs dynamic tire models and stability control.
- **Boundary / counterexample:** Kinematic path-following breaks down when lateral acceleration exceeds tire friction limits (drifting/skidding), requiring dynamic vehicle models and CBF/ESC safety envelopes.
- **Transfer check:** An autonomous delivery boat tracks a canal centerline using a rudder controller tuned at 2 knots. When the boat accelerates to 12 knots in open water, it begins snaking violently from bank to bank. *Predict why accelerating 6x caused violent snaking and name the speed-scaling fix.*
  - *Strong answer:* Explains that rudder turning rate scales with forward water speed, multiplying lateral loop gain by 6x into instability, and specifies normalizing cross-track steering gain inversely with speed (Stanley-style law).
  - *Common misconception:* Assumes waves or rudder backlash appeared suddenly at 12 knots.

## Technical Terms & Sources
- **Technical terms:** **Stanley Path-Following Law** (dividing lane offset by forward speed inside an arctan steering rule so highway driving stays calm), **Disturbance Observer (Wind Estimator)** (comparing expected motion against measured motion to infer and cancel hidden wind gusts), **Over-Actuated Control Allocation** (splitting desired force and torque across extra motors while obeying each motor's limit), **Kinematic Bicycle Model** (a geometric rolling-wheel approximation linking steering angle and speed to turn rate)
- **Source:** `research/deep-surveys/motion-robotics-contact-allocation.md` (SHA-256: `2950f7ef6d63b19f…`)
- **Scope limits:** Kinematic Stanley simulations do not model tire slip saturation on ice or aeroelastic rotor-blade dynamics in severe turbulence.

*Draft under human review.*
