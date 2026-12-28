# apmonitor-interactive-control-engineering-concepts-research — Collection: research-deep-surveys

> Auto-compiled by Signal-Desk Backfill Engine (`2026-12-28`) | Files: 16

## Source: `research/deep-surveys/biological-human-sparse-safety-control.md`

# Asymmetric Risk and Pending-Dose Accounting Prevent Overdosing in Variable Biological Systems

- **Slug:** `biological-human-sparse-safety-control`
- **Wave:** Wave 4 (Theme 15 of 16)
- **Fundamental Limit:** `sample_support`
- **review_status:** `draft_awaiting_meaning_review`
- **claims_allowed:** `false`
- **Primary Course Sources:**
  - `raw-material/auto-ingested/v19-biological-human.md` (Volume 19: Control of Biological Systems and Human Performance — Artificial Pancreas one-sided insulin actuation & asymmetric risk; Closed-Loop Anesthesia population-model inversion with feedback; bioreactors)
- **Pinned Frontier Sources:**
  - `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md` (Åström 2000 plant uncertainty, delay & actuator limits)
  - `raw-material/frontier-sources/ames-2019-control-barrier-functions.md` (Ames et al. 2019 safety-critical asymmetric barrier bounds)
  - `raw-material/frontier-sources/beal-hedengren-2018-gekko-optimization-suite.md` (Beal et al. 2018 nonlinear estimation & MPC)

---

**Why does a symmetric tracking controller dangerously overdose a patient with high insulin sensitivity, and how do pending-dose accounting and asymmetric safety bounds prevent low-glucose crashes?**

## 1. One-Sided Actuation & Asymmetric Clinical Risk

Volume 19 (`raw-material/auto-ingested/v19-biological-human.md`) highlights why biological and medical loops cannot be tuned like symmetric industrial heat exchangers:

1. **Artificial Pancreas (One-Sided Insulin Delivery):** An insulin pump can *only push blood glucose down*; it stops at zero (`u >= 0`) and cannot pull glucose back up if it overdoses. Worse, insulin absorption has a substantial physiological delay (insulin-on-board continues lowering glucose for hours after delivery), and **clinical risk is sharply asymmetric**: a 40 mg/dL excursion *below* target (severe hypoglycemia) can be immediately life-threatening, whereas a 40 mg/dL excursion *above* target is far less acute. A symmetric squared-error controller ($e^2$) that reacts aggressively to post-meal spikes stacks insulin on board and crashes the patient into hypoglycemia once meal absorption finishes.
2. **Closed-Loop Anesthesia (Population Model vs. Individual Patient):** Target-controlled infusion pumps rely on population pharmacokinetic/pharmacodynamic (PK/PD) models. Because real patients vary by 2x–3x in drug sensitivity and clearance (**`sample_support`** gap at the start of surgery), open-loop model inversion is exact only for the mythical "average patient"—requiring closed-loop feedback correction (e.g., BIS depth-of-anesthesia monitoring) plus conservative safety bounds until the individual patient's response is observed.
3. **Bioreactors:** Living cells exhibit substrate inhibition, batch-to-batch physiological drift, and sparse off-line biomass/metabolite assays.

## 2. Asymmetric Cost, Insulin-on-Board Constraints & Adaptive Personalization

Safe biological control rests on three first-principles guards:
- **Asymmetric Cost / Safety Barrier:** Penalize low-side excursions (hypoglycemia, over-sedation) far more heavily than high-side excursions, or enforce a hard predictive floor.
- **Actuator-Memory (Insulin-on-Board) Accounting:** Account for already-infused drug still absorbing in the body—the exact biological analog of a Smith Predictor—so the controller never stacks fresh doses on top of pending absorption.
- **Online Feedback Adaptation:** Start conservatively from the population prior and adapt individual sensitivity smoothly as patient-specific measurements arrive.

## 3. Three-Lens Synthesis & Gap Diagnosis

- **Academia:** Formalizes asymmetric MPC cost functions, insulin-on-board predictive safety filters (CBFs), and fault-tolerant/adaptive control under large parametric uncertainty (Åström 2000).
- **Industrial Lab:** Commercial hybrid closed-loop artificial pancreas systems and GEKKO-style nonlinear physiological models combine meal feedforward boluses with predictive low-glucose suspend and asymmetric MPC.
- **Industry Production Reality:** Because every patient differs and unannounced meals or exercise cause large unmeasured disturbances, symmetric aggressive PID loops cause dangerous post-meal hypoglycemic crashes; clinical deployment prioritizes zero hypoglycemia over tight symmetric tracking.
- **Gap Diagnosis:** Optimizing symmetric tracking error on a one-sided, delayed, variable-subject biological plant systematically overdoses—only asym

## Source: `research/deep-surveys/dead-time-slow-sensors-state-estimation.md`

# Transport Dead Time Forces Reactive Loops to Slow Down While Delay Predictors Trade Lag for Model Sensitivity

- **Slug:** `dead-time-slow-sensors-state-estimation`
- **Wave:** Wave 2 (Theme 5 of 8)
- **Fundamental Limit:** `feedback_or_delay`
- **review_status:** `draft_awaiting_meaning_review`
- **claims_allowed:** `false`
- **Primary Course Sources:**
  - `raw-material/auto-ingested/v05-delays-estimation.md` (Volume 5: Delays, Slow Measurements, and State Estimation — Wood Pellet Grill fuel transport delay, Conveyor/Assay delays)
  - `raw-material/auto-ingested/v15-mining-minerals.md` (Volume 15: Mining & Mineral Processing — late assays)
  - `raw-material/auto-ingested/v16-iron-steel-metals.md` (Volume 16: Iron, Steel, and Metals Production — measurements that arrive once)
  - `raw-material/auto-ingested/v19-biological-human.md` (Volume 19: Biological Systems — sparse samples)
- **Pinned Frontier Sources:**
  - `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md` (Åström 2000 dead-time performance limitations)
  - `raw-material/frontier-sources/skogestad-2003-simc-pid-tuning.md` (Skogestad 2003 SIMC bandwidth limit $\tau_c \ge \theta$)
  - `raw-material/frontier-sources/beal-hedengren-2018-gekko-optimization-suite.md` (Beal et al. 2018 Moving Horizon Estimation in GEKKO)

---

**Why does pure transport delay cause a fast reactive PID loop to pile up excess fuel and oscillate, and why does a Smith Predictor become fragile when the true delay shifts?**

## 1. Why Dead Time Breaks Reactive Feedback

Pure transport delay (dead time $\theta$) is the hardest common feature in process control. As Volume 5 (`raw-material/auto-ingested/v05-delays-estimation.md`) shows in the **Wood Pellet Grill** simulator, the controller commands an auger feeding pellets, not heat directly—each pellet becomes heat only after riding the auger and igniting. During those seconds (or hours in a mining flotation circuit or bioreactor lab assay), the sensor sees *zero* response to the latest move.

A reactive PID controller that interprets unchanged temperature as "not enough fuel yet" keeps piling pellets into the firepot. By the time the first extra pellets finally ignite, far too much fuel is already in transit, producing violent overshoot and sustained oscillation. Mathematically, dead time $e^{-\theta s}$ adds pure phase lag $-\omega \theta$ with zero gain attenuation, forcing reactive feedback to back off its closed-loop speed to $\tau_c \ge \theta$ (Skogestad 2003, `raw-material/frontier-sources/skogestad-2003-simc-pid-tuning.md`; Åström 2000, `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md`).

## 2. Predictive Delay Compensation & State Estimation

Two complementary tools mitigate the **`feedback_or_delay`** bottleneck when models are available:
1. **Smith Predictor:** Runs a fast, delay-free internal model $\hat{G}_0(s)$ in parallel with the delayed plant $G_0(s)e^{-\theta s}$. The feedback loop controls the predicted *delay-free* output immediately, while the delayed model difference $y(t) - \hat{y}(t-\theta)$ corrects steady-state drift and unmeasured disturbances.
2. **State Observers, Kalman Filters & Moving Horizon Estimation (MHE):** When key quality variables (composition, biomass, molten metal temperature) arrive only via slow, irregular lab assays—or cannot be measured at all—an estimator fuses fast secondary measurements (temperatures, flows, pressures) with a dynamic model to reconstruct hidden states between assays. GEKKO (Beal et al. 2018, `raw-material/frontier-sources/beal-hedengren-2018-gekko-optimization-suite.md`) solves MHE as a constrained nonlinear optimization over a sliding past window, respecting physical state bounds (non-negative concentrations, stoichiometric limits).

## 3. Three-Lens Synthesis & Gap Diagnosis

- **Academia:** Proves dead time sets an inescapable floor on disturbance-rejection settling time (no controller can react to an *unmeasured* disturbance before $\theta$ elapses), while showing Smith Predictors and observers improve setpoint tracking and state reconstruction.
- **Industrial Lab:** GEKKO and industrial APC platforms pair MHE / EKF soft sensors directly with NMPC so controllers act on estimated states rather than waiting hours for lab assays.
- **Industry Production Reality:** In mining mills (Vol 15), steel casters (Vol 16), and bioreactors (Vol 19), Smith Predictors are notoriously fragile when transport delay $\theta$ varies 

## Source: `research/deep-surveys/exothermic-runaway-nonlinear-stabilization.md`

# Open-Loop Unstable Reactors Require Minimum Feedback Bandwidth Above the Runaway Pole

- **Slug:** `exothermic-runaway-nonlinear-stabilization`
- **Wave:** Wave 3 (Theme 9 of 16)
- **Fundamental Limit:** `feedback_or_delay`
- **review_status:** `draft_awaiting_meaning_review`
- **claims_allowed:** `false`
- **Primary Course Sources:**
  - `raw-material/auto-ingested/v07-nonlinear-stabilization.md` (Volume 7: Nonlinear Dynamics, Oscillations, and Stabilization — Exothermic Reactor ignition boundary, Inverted Pendulum, limit cycles)
  - `raw-material/extracted-volumes/v07-nonlinear-stabilization.txt` (Full 405-page Volume 7 PDF extraction)
  - `raw-material/auto-ingested/v12-petrochemicals-polymers.md` & `v13-chemical-plants.md`
- **Pinned Frontier Sources:**
  - `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md` (Åström 2000 minimum bandwidth requirement for open-loop unstable poles & delay/unstable-pole product bound)
  - `raw-material/frontier-sources/ames-2019-control-barrier-functions.md` (Ames et al. 2019 safety-set invariance)

---

**Why does slowing down controller gain stabilize a normal tank yet trigger thermal runaway on an exothermic reactor, and why does dead time create an uncontrollable cliff?**

## 1. Exponential Heat Generation vs. Linear Cooling (Ignition & Extinction)

In Volume 7 (`raw-material/auto-ingested/v07-nonlinear-stabilization.md`, `v07-nonlinear-stabilization.txt`), the flagship **Exothermic CSTR** demonstrates why plants with nonlinear positive feedback refuse to stay put without active control. Reaction heat release follows an Arrhenius S-curve that grows *exponentially* with temperature $T$:
$$Q_{\text{gen}}(T) = (-\Delta H_r)\,V\,k_0 e^{-E_a/(RT)}\,C_A(T)$$
while cooling-jacket heat removal grows only *linearly* with $T$:
$$Q_{\text{rem}}(T) = UA\,(T - T_j) + \rho c_p q\,(T - T_{\text{in}})$$

Where the two curves intersect three times, the cold lower state and hot upper state are open-loop stable, while the **middle steady state**—often the exact point of peak selectivity and safe yield—is **open-loop unstable** (positive growth rate $p > 0$). Any tiny positive temperature nudge raises heat generation faster than cooling can remove it, triggering thermal runaway; a tiny negative nudge quenches the reactor.

## 2. The Reversal of Safe Tuning: Minimum Bandwidth & The $p\theta$ Wall

For a stable plant, slowing a controller down is always safe. For an open-loop unstable plant (an exothermic CSTR at its middle steady state, an inverted pendulum, or a vertical-instability tokamak plasma), Åström (2000, `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md`) proves the exact opposite:
1. **Minimum Bandwidth Floor:** The closed-loop controller *must* react faster than the unstable pole ($\omega_c > p$). Detuning the gain too low lets runaway outpace feedback.
2. **Maximum Bandwidth Ceiling:** Dead time $\theta$ and sensor/valve lags impose an upper limit on safe bandwidth ($\omega_c < 1/\theta$).
3. **The Uncontrollable Cliff ($p \cdot \theta$ Limit):** When transport delay $\theta$ grows large relative to the runaway time constant $1/p$ (specifically as $p\theta$ approaches $O(1)$), the required minimum bandwidth exceeds the delay-allowed maximum bandwidth—no linear controller can stabilize the plant!

## 3. Three-Lens Synthesis & Gap Diagnosis

- **Academia:** Establishes sharp necessary conditions ($p\theta < 1$–$2$, minimum gain/bandwidth bounds, and Bode sensitivity amplification caused by RHP poles) plus Lyapunov/CBF regions of attraction under actuator saturation.
- **Industrial Lab:** Nonlinear MPC (GEKKO) and gain-scheduled cascade loops (fast inner jacket-temperature loop underneath outer reactor temperature) shrink effective actuator lag so the inner loop stays well inside the stabilizable window.
- **Industry Production Reality:** In petrochemical and polymer reactors (Vol 12–13), operators who detune a noisy reactor temperature loop to stop valve chatter can inadvertently drop closed-loop bandwidth below the unstable ignition pole—or hit cooling-valve saturation where the region of attraction collapses into runaway.
- **Gap Diagnosis:** Intuition built on stable tanks fails catastrophically on open-loop unstable plants: being "conservative and slow" is *destabilizing*, and shrinking measurement/jacket delay physically matters far more than exotic tuning formulas once $p\theta$ nears its wall.

## Source: `research/deep-surveys/feedforward-cascade-disturbance-structure.md`

# Matching Feedforward and Fast Inner Cascade Loops to Disturbance Entry Beats Single-Loop Tuning

- **Slug:** `feedforward-cascade-disturbance-structure`
- **Wave:** Wave 1 (Theme 3 of 8)
- **Fundamental Limit:** `feedback_or_delay`
- **review_status:** `draft_awaiting_meaning_review`
- **claims_allowed:** `false`
- **Primary Course Sources:**
  - `raw-material/auto-ingested/v03-feedforward-cascade.md` (Volume 3: Feedforward, Cascade, and Ratio Control — Matching Loop Structure to Disturbance Entry in a Tank Level Simulator)
  - `raw-material/auto-ingested/series-topics-index.md`
- **Pinned Frontier Sources:**
  - `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md` (Åström 2000 feedback bandwidth & delay limitations)
  - `raw-material/frontier-sources/skogestad-2004-plantwide-control-structure.md` (Skogestad 2004 regulatory structure & inner/outer pairing)
  - `raw-material/frontier-sources/desborough-miller-starr-bauer-industrial-loop-health.md` (Industrial loop diagnostic categories)

---

**Why must a single feedback loop wait until an upset already corrupts the output, and how do feedforward and fast inner cascades intercept disturbances before they propagate?**

## 1. Why Structure Beats Tuning When Disturbances Enter Upstream

A single feedback loop has an irreducible handicap: **it is blind until an upset has already traveled through the plant and corrupted the controlled variable**. As Volume 3 (`raw-material/auto-ingested/v03-feedforward-cascade.md`) demonstrates in the Tank Level simulator, the optimal control architecture depends directly on *where the disturbance enters* relative to the actuator and the main lag:

1. **Feedforward Control (Measurable External Disturbance):** When an upstream disturbance $d$ (such as a sudden demand draw or inlet temperature drop) can be measured directly, a feedforward block computes an immediate compensating move:
   $$G_{\text{ff}}(s) = -\frac{G_d(s)}{G_p(s)}$$
   Instead of waiting for the tank level or outlet temperature to drift, feedforward acts *as the disturbance arrives*. Because no model is exact, feedforward is always paired with feedback trim to eliminate steady-state offset.
2. **Cascade Control (Disturbance Near the Actuator / Fast Inner Loop):** When an upset enters at the manipulated stream—such as a supply pressure swing upstream of an inlet valve or a steam-header pressure drop in a heat exchanger—a fast **inner (secondary) loop** (flow or jacket temperature) intercepts and cancels the disturbance *before* it ever reaches the slow **outer (primary) loop** (level, reactor temperature, or composition).
3. **Ratio Control:** Locks a wild (uncontrolled) stream and a manipulated stream in a fixed stoichiometric or blending proportion, rejecting flow swings proportionally in real time.

## 2. Physical & Mathematical Limits (`feedback_or_delay`)

Both feedforward and cascade directly attack the **`feedback_or_delay`** limit—shortening the time between disturbance arrival and corrective action—yet face two hard boundaries:
- **Causality in Feedforward:** If the disturbance path has a *shorter* dead time than the actuator path ($\theta_d < \theta_p$), exact dynamic cancellation $G_{\text{ff}}(s) = -G_d(s)/G_p(s)$ requires predicting the future ($e^{+\Delta\theta s}$), which is physically impossible. Only partial static/lead-lag cancellation is realizable.
- **Timescale Separation in Cascade:** An inner loop must be substantially faster than the outer loop (commonly 3x–5x faster). If the inner loop is as slow as the outer loop, the two nested integrators fight each other and oscillate; likewise, if the inner loop saturates or goes to manual, the outer loop must freeze its integrator (external reset feedback) to avoid cascade windup.

## 3. Three-Lens Synthesis & Gap Diagnosis

- **Academia:** Åström (2000, `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md`) shows why feedback alone cannot beat process dead time and waterbed limits; Skogestad (2004, `raw-material/frontier-sources/skogestad-2004-plantwide-control-structure.md`) codifies fast inner regulatory loops as the mandatory foundation beneath supervisory control.
- **Industrial Lab:** Modern DCS and APC architectures treat cascade flow/pressure loops as the standard base layer underneath MPC so MPC commands clean flow setpoints rather than nonlinear sticky valves.
- **Industry Production Reality:** In refineries, chemical plants, and steel mills, enginee

## Source: `research/deep-surveys/grid-energy-storage-dispatch-control.md`

# Co-Optimizing Sub-Second Frequency Reserves With Daily Battery Arbitrage Prevents Grid Trips

- **Slug:** `grid-energy-storage-dispatch-control`
- **Wave:** Wave 4 (Theme 13 of 16)
- **Fundamental Limit:** `incentive_or_proxy_gap`
- **review_status:** `draft_awaiting_meaning_review`
- **claims_allowed:** `false`
- **Primary Course Sources:**
  - `raw-material/auto-ingested/v17-energy.md` (Volume 17: Control of Energy Conversion and Storage — Gas Engine CHP seconds-vs-minutes coupling, Solid Oxide Fuel Cell current-vs-fuel starvation, wind/solar/storage dispatch)
  - `raw-material/auto-ingested/v01-dynamics-modeling.md` (Grid Frequency & Hydro Governor dynamics)
- **Pinned Frontier Sources:**
  - `raw-material/frontier-sources/ellis-durand-christofides-2014-2016-economic-mpc.md` (Ellis, Durand & Christofides 2014/2016 Economic MPC & rate constraints)
  - `raw-material/frontier-sources/coulson-lygeros-dorfler-2019-deepc.md` (Coulson, Lygeros & Dörfler 2019 DeePC applied to grid-connected power converters)
  - `raw-material/frontier-sources/beal-hedengren-2018-gekko-optimization-suite.md` (Beal et al. 2018 GEKKO dynamic optimization for energy dispatch)

---

**Why does chasing peak electricity arbitrage drain the exact battery headroom needed to survive a sudden grid frequency drop, and how do reserve bands align profit with reliability?**

## 1. Two Clocks on One Grid: Sub-Second Balance vs. Daily Economics

Volume 17 (`raw-material/auto-ingested/v17-energy.md`) captures the defining tension of modern renewable-heavy grids: **generation, storage, and demand must balance every second to hold frequency, yet assets must also pay for themselves across daily price swings and equipment life**.

Three concrete plants in Volume 17 expose the core control mechanics:
1. **Reciprocating Gas Engine CHP:** One fuel valve sets both electrical power (settling in seconds) and recovered heat (settling in minutes). Tightly chasing electrical demand swings dumps thermal transients into the heating loop unless thermal buffering absorbs the timescale gap.
2. **Solid Oxide Fuel Cell (SOFC) Starvation Cliff:** Electrical current can step in a fraction of a second, yet the hydrogen fuel reformer supplying the anode lags by seconds. Drawing current faster than hydrogen arrives causes **fuel starvation**, permanently damaging the cell stack—requiring a current-rate limiter or battery buffer tied to actual fuel flow.
3. **Wind/Solar Droop + Battery Storage Arbitrage:** As inverter-based wind and solar displace spinning synchronous turbines, grid inertia drops. Fast primary frequency droop ($P_{\text{reg}} = -K_f \Delta f$) arrests frequency dips in milliseconds, while a slow **Economic MPC / Dispatch layer** plans battery state-of-charge (SOC) across hourly electricity prices, keeping reserve SOC headroom so the battery can still catch sudden grid frequency events.

## 2. The Proxy Gap Between Arbitrage Profit and Reliability Reserve

Optimizing battery energy arbitrage alone (draining SOC to 0% during evening peak prices or charging to 100% during midday solar) creates an **`incentive_or_proxy_gap`**: maximizing hourly energy revenue leaves zero upward or downward headroom for sudden sub-second frequency regulation or battery cycle-life preservation. Co-optimizing energy arbitrage, frequency-reserve bands, and cycle-wear penalties aligns daily profit with grid stability.

## 3. Three-Lens Synthesis & Gap Diagnosis

- **Academia:** Economic MPC (Ellis et al. 2016) and grid-converter DeePC (Coulson et al. 2019) formalize constrained multi-timescale co-optimization of fast frequency regulation and slow economic dispatch.
- **Industrial Lab:** Dynamic optimization platforms (GEKKO / APMonitor; Beal et al. 2018) solve coupled electrical-thermal-storage dispatch with explicit SOC reserve bands and ramp-rate limits.
- **Industry Production Reality:** Grid-scale battery operators lose substantial lifetime value when naive arbitrage scripts cycle cells deeply without degradation pricing, or when aggressive ramp commands trip fuel-cell/inverter protection relays.
- **Gap Diagnosis:** Treating fast regulation and slow economic dispatch as separate silos lets daily price chasing exhaust the exact SOC headroom needed for sub-second frequency survival.

## Source: `research/deep-surveys/mining-metals-sparse-assay-control.md`

# Mid-Ranging Fast and Slow Actuators Preserves Headroom Under Multi-Hour Lags and Sparse Assays

- **Slug:** `mining-metals-sparse-assay-control`
- **Wave:** Wave 3 (Theme 11 of 16)
- **Fundamental Limit:** `sample_support`
- **review_status:** `draft_awaiting_meaning_review`
- **claims_allowed:** `false`
- **Primary Course Sources:**
  - `raw-material/auto-ingested/v15-mining-minerals.md` (Volume 15: Mining & Mineral Processing — Three Feeders & One Belt Scale with speed-dependent delays; SAG Mill Impact-Zone Control)
  - `raw-material/auto-ingested/v16-iron-steel-metals.md` (Volume 16: Iron, Steel, and Metals Production — Iron Blast Furnace mid-ranging coal vs. 5-hour coke on a sampled hearth; Hydrogen Direct Reduction Shaft Furnace 6-hour lag)
- **Pinned Frontier Sources:**
  - `raw-material/frontier-sources/beal-hedengren-2018-gekko-optimization-suite.md` (Beal et al. 2018 MHE & dynamic optimization)
  - `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md` (Åström 2000 delay & uncertainty limits)
  - `raw-material/frontier-sources/desborough-miller-starr-bauer-industrial-loop-health.md` (ABB LPM on industrial mineral/metals loops)

---

**Why does using a fast coal actuator alone leave a blast furnace defenseless once it hits its stop, and how does mid-ranging with slow coke restore control range under sparse assays?**

## 1. Variable Feed, Multi-Hour Lags & Single-Point Measurements

Heavy mineral and metals processing (Volumes 15–16, `v15-mining-minerals.md` & `v16-iron-steel-metals.md`) combines the harshest measurement and timescale constraints in control engineering:

1. **Three Feeders, One Belt Scale (Vol 15):** Three ore feeders drop material onto a single conveyor belt at different upstream distances, weighed by one downstream belt scale. Each feeder has a distinct, **belt-speed-dependent transport delay** ($\theta_i = L_i / v_{\text{belt}}$), and the scale measures only the *combined sum*—leaving individual feeder ratios unobservable from the scale alone unless feeder speeds and belt velocity are modeled together.
2. **SAG Mill Impact-Zone Control (Vol 15):** Ore hardness shifts hour by hour. A Semi-Autogenous Grinding (SAG) mill achieves peak breakage when steel balls strike the toe of the ore charge, yet the true impact zone cannot be seen inside the tumbling drum—controllers must infer charge level from bearing pressure, power draw, and acoustic sensors while respecting a moving mill-overload boundary.
3. **Blast Furnace & Hydrogen Shaft Furnace Mid-Ranging (Vol 16):** An iron blast furnace hearth temperature is dipped only *once per cast*, yet it has two fuel actuators on radically different timescales: **pulverized coal injection (PCI)** responds within ~1 hour (fast, limited range), while **top-charged coke** takes ~5 hours to descend through the burden (slow, wide range). Similarly, a hydrogen direct-reduction shaft furnace product leaves ~6 hours after its reducing gas.

## 2. Mid-Ranging Control & Multi-Rate State Fusion

**Mid-ranging control** solves the two-actuator timescale split cleanly:
- The **fast, limited actuator** (coal injection in a blast furnace, or pull rate in crystal growth) absorbs short-term hearth/temperature disturbances immediately.
- A slow **valve-position (mid-ranging) controller** adjusts the **slow, wide-range actuator** (top coke burden) to drive the fast actuator smoothly back toward the middle of its operating range—preserving headroom for the next sudden ore or burden swing.

Meanwhile, sparse casts and variable ore hardness hit the **`sample_support`** limit: fitting empirical soft sensors on last month's ore grade fails when a new mine seam arrives, requiring physics-based mass/energy balances updated by every lab assay or cast dip.

## 3. Three-Lens Synthesis & Gap Diagnosis

- **Academia:** Establishes mid-ranging (habituating) control structure, moving horizon estimation (MHE), and variable-delay transport modeling.
- **Industrial Lab:** GEKKO/APMonitor dynamic MHE and mineral-processing APC platforms fuse fast indirect measurements (mill acoustics, furnace off-gas analysis) with sparse delayed assays under conservation bounds.
- **Industry Production Reality:** In mines and steelworks, raw ore composition changes continuously while harsh environments foul or destroy in-situ probes; controllers tuned for one ore hardness overload SAG mills or chill blast furnace hearths when operators leave slow/fast actuators uncoordinated.
- **Ga

## Source: `research/deep-surveys/motion-robotics-contact-allocation.md`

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

## Source: `research/deep-surveys/mpc-economic-optimization-frontier.md`

# Economic Model Predictive Control Cuts Energy Cost by Replacing Fixed Setpoint Proxies With Direct Cost Objectives

- **Slug:** `mpc-economic-optimization-frontier`
- **Wave:** Wave 2 (Theme 8 of 8)
- **Fundamental Limit:** `incentive_or_proxy_gap`
- **review_status:** `draft_awaiting_meaning_review`
- **claims_allowed:** `false`
- **Primary Course Sources:**
  - `raw-material/auto-ingested/v09-mpc-optimization.md` (Volume 9: Model Predictive Control and Economic Optimization — Hot-Air Balloon behind dead time, planning moves ahead, choosing where to operate)
  - `raw-material/auto-ingested/v11-refining.md` (Volume 11: Petroleum Refining — throughput, quality, limits)
  - `raw-material/auto-ingested/v17-energy.md` (Volume 17: Energy Conversion and Storage — fast regulation & slow dispatch)
  - `raw-material/auto-ingested/v18-nuclear-fusion.md` (Volume 18: Nuclear and Fusion Systems)
- **Pinned Frontier Sources:**
  - `raw-material/frontier-sources/qin-badgwell-2003-industrial-mpc-survey.md` (Qin & Badgwell 2003 industrial MPC survey)
  - `raw-material/frontier-sources/ellis-durand-christofides-2014-2016-economic-mpc.md` (Ellis, Durand & Christofides 2014/2016 Economic MPC & input rate-of-change constraints)
  - `raw-material/frontier-sources/beal-hedengren-2018-gekko-optimization-suite.md` (Beal et al. 2018 GEKKO NMPC / real-time optimization)
  - `raw-material/frontier-sources/coulson-lygeros-dorfler-2019-deepc.md` (Coulson et al. 2019 DeePC)
  - `raw-material/frontier-sources/degrave-2022-tokamak-plasma-rl.md` (Degrave et al. 2022 Tokamak Deep RL)

---

**Why does holding a fixed setpoint waste money when prices and tariffs vary, and how does Economic MPC pre-cool or pre-load safely inside hard physical bounds?**

## 1. Receding-Horizon Planning & Closing the Proxy Gap

Classical tracking control optimizes a **proxy**: holding outputs at fixed steady-state setpoints. In real plants—refineries, energy storage grids, or Volume 9's **Hot-Air Balloon** landing behind a 4-second burner dead time (`raw-material/auto-ingested/v09-mpc-optimization.md`)—what actually matters is staying inside hard constraints while minimizing fuel, energy cost, or maximizing product margin.

**Model Predictive Control (MPC)** (Qin & Badgwell 2003, `raw-material/frontier-sources/qin-badgwell-2003-industrial-mpc-survey.md`) solves a constrained multi-step optimization over a prediction horizon $N_p$ at every control step:
$$\min_{\Delta u_0, \dots, \Delta u_{N_c-1}} \sum_{k=1}^{N_p} \|y_k - r_k\|_Q^2 + \sum_{k=0}^{N_c-1} \|\Delta u_k\|_R^2 \quad \text{s.t. } u_{\min} \le u_k \le u_{\max},\; y_{\min} \le y_k \le y_{\max}$$
Only the first move $u_0$ is applied; at the next tick, fresh measurements arrive and the entire plan is re-solved (**receding horizon**), correcting disturbances and model error continuously.

**Economic MPC (EMPC)** (Ellis, Durand & Christofides 2014/2016, `raw-material/frontier-sources/ellis-durand-christofides-2014-2016-economic-mpc.md`) directly closes the **`incentive_or_proxy_gap`** by replacing the quadratic setpoint-tracking proxy with the real time-varying economic cost (e.g., shifting heating/cooling or battery dispatch to cheap electricity hours while keeping temperature/state inside allowed bands).

## 2. The Frontier: NMPC (GEKKO), DeePC & Deep RL

- **Nonlinear MPC & Real-Time Optimization (GEKKO):** Beal et al. (2018, `raw-material/frontier-sources/beal-hedengren-2018-gekko-optimization-suite.md`) solve full nonlinear DAE models inside nonlinear MPC and real-time optimization, removing linear-model breakdown across large load transitions.
- **Data-Enabled Predictive Control (DeePC):** Coulson et al. (2019, `raw-material/frontier-sources/coulson-lygeros-dorfler-2019-deepc.md`) bypass explicit parametric identification using regularized Hankel matrices of past input-output data.
- **Deep RL in Physical Plants:** Degrave et al. (2022, `raw-material/frontier-sources/degrave-2022-tokamak-plasma-rl.md`) trained a neural policy in a physics simulator to control 19 magnetic coils on the real TCV tokamak—demonstrating that learned policies can handle fast, high-dimensional nonlinear objectives when backed by accurate simulators and hard safety interlocks.

## 3. Three-Lens Synthesis & Gap Diagnosis

- **Academia:** Proves EMPC can strictly outperform steady-state tracking under time-varying prices/dynamics, provided Lyapunov stability and input rate-of-change constraints protect feasibility and actuator life (Ellis 
