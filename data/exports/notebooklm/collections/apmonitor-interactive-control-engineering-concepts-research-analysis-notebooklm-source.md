# apmonitor-interactive-control-engineering-concepts-research — Collection: analysis

> Auto-compiled by Signal-Desk Backfill Engine (`2026-12-07`) | Files: 14

## Source: `analysis/findings/INDEX.md`

# Papers & Findings Registry

Structured, SHA-256 pinned index of external frontier papers and industry surveys triangulated against the 20-volume APMonitor *Interactive Control Engineering* series.

- **By Paper:** [`by-paper/`](by-paper/) (10 structured finding cards)
- **By Theme & Subtheme Matrix:** [`by-taxonomy/theme-subtheme-matrix.md`](by-taxonomy/theme-subtheme-matrix.md)
- **By Fundamental Limit:** [`by-taxonomy/fundamental-limits-map.md`](by-taxonomy/fundamental-limits-map.md)
- **Platform Visionary Synthesis:** [`../../vision/PLATFORM-NORTH-STAR.md`](../../vision/PLATFORM-NORTH-STAR.md)

| Source / Paper | Lens | Fundamental Limits | Primary Themes | Source SHA-256 |
| :--- | :--- | :--- | :--- | :--- |
| [Åström, K. J. (2000)](by-paper/astrom-2000-control-performance-limitations.md) | Academia | `feedback_or_delay`, `boundary_constraint` | [`practical-pid-anti-windup`](../mml/practical-pid-anti-windup.md), [`feedforward-cascade-disturbance-structure`](../mml/feedforward-cascade-disturbance-structure.md), [`dead-time-slow-sensors-state-estimation`](../mml/dead-time-slow-sensors-state-estimation.md) (+2) | `3a706b34fe` |
| [Skogestad, S. (2003)](by-paper/skogestad-2003-simc-pid-tuning.md) | Academia | `sample_support`, `feedback_or_delay` | [`process-dynamics-system-identification`](../mml/process-dynamics-system-identification.md), [`practical-pid-anti-windup`](../mml/practical-pid-anti-windup.md), [`dead-time-slow-sensors-state-estimation`](../mml/dead-time-slow-sensors-state-estimation.md) | `ce41204d34` |
| [Skogestad, S. (2004)](by-paper/skogestad-2004-plantwide-control-structure.md) | Academia | `waiting_or_movement`, `boundary_constraint` | [`feedforward-cascade-disturbance-structure`](../mml/feedforward-cascade-disturbance-structure.md), [`multivariable-coupling-plantwide-control`](../mml/multivariable-coupling-plantwide-control.md), [`oil-gas-refining-petrochemical-control`](../mml/oil-gas-refining-petrochemical-control.md) | `e39dd9e59f` |
| [Qin, S. J., & Badgwell, T. A. (2003)](by-paper/qin-badgwell-2003-industrial-mpc-survey.md) | Industry | `incentive_or_proxy_gap`, `waiting_or_movement` | [`multivariable-coupling-plantwide-control`](../mml/multivariable-coupling-plantwide-control.md), [`mpc-economic-optimization-frontier`](../mml/mpc-economic-optimization-frontier.md), [`oil-gas-refining-petrochemical-control`](../mml/oil-gas-refining-petrochemical-control.md) | `e5eb272290` |
| [Ellis, M., Durand, H., & Christofides, P. D. (2014, 2016)](by-paper/ellis-durand-christofides-2014-2016-economic-mpc.md) | Academia | `incentive_or_proxy_gap`, `boundary_constraint` | [`mpc-economic-optimization-frontier`](../mml/mpc-economic-optimization-frontier.md), [`grid-energy-storage-dispatch-control`](../mml/grid-energy-storage-dispatch-control.md) | `e7a60579c1` |
| [Beal, L. D. R., Hill, D., Martin, R. A., & Hedengren, J. D. (2018)](by-paper/beal-hedengren-2018-gekko-optimization-suite.md) | Industrial Lab | `sample_support`, `feedback_or_delay`, `incentive_or_proxy_gap` | [`process-dynamics-system-identification`](../mml/process-dynamics-system-identification.md), [`dead-time-slow-sensors-state-estimation`](../mml/dead-time-slow-sensors-state-estimation.md), [`mpc-economic-optimization-frontier`](../mml/mpc-economic-optimization-frontier.md) (+4) | `2727ced0c2` |
| [Coulson, J., Lygeros, J., & Dörfler, F. (2019)](by-paper/coulson-lygeros-dorfler-2019-deepc.md) | Academia | `sample_support`, `incentive_or_proxy_gap` | [`process-dynamics-system-identification`](../mml/process-dynamics-system-identification.md), [`mpc-economic-optimization-frontier`](../mml/mpc-economic-optimization-frontier.md), [`grid-energy-storage-dispatch-control`](../mml/grid-energy-storage-dispatch-control.md) (+1) | `0cf66b61a3` |
| [Ames, A. D., Coogan, S., Egerstedt, M., Notomista, G., Sreenath, K., & Tabuada, P. (2019)](by-paper/ames-2019-control-barrier-functions.md) | Academia | `boundary_constraint` | [`override-constraint-safety-control`](../mml/override-constraint-safety-control.md), [`exothermic-runaway-nonlinear-stabilization`](../mml/exothermic-runaway-nonlinear-stabilization.md), [`nuclear-fusion-protection-plasma-control`](../mml/nuclear-fusion-protection-plasma-control.md) (+2) | `5a20ca273a` |
| [Degrave, J., Felici, F., Buchli, J., et al. (2022)](by-paper/degrave-2022-tokamak-plasma-rl.md) | Industrial Lab | `boundary_constraint`, `incentive_or_proxy_gap` | [`override-constraint-safety-control`](../mml/override-constr

## Source: `analysis/findings/by-paper/ames-2019-control-barrier-functions.md`

# Finding Card: Control Barrier Functions: Theory and Applications

- **Citation:** Ames, A. D., Coogan, S., Egerstedt, M., Notomista, G., Sreenath, K., & Tabuada, P. (2019)
- **Lens:** `Academia`
- **Pinned Source:** [`raw-material/frontier-sources/ames-2019-control-barrier-functions.md`](../../raw-material/frontier-sources/ames-2019-control-barrier-functions.md)
- **Source URL:** https://arxiv.org/abs/1903.11199
- **Source SHA-256:** `5a20ca273aca8d9dd17193d51a0ff7036a06412588701220601d55a58aefa143`
- **Fundamental Limits:** `boundary_constraint`

## Verified Findings
- Formalizes safety as forward invariance of a safe set `h(x) >= 0` enforced by a real-time quadratic program (CBF-QP).
- Acts as a minimal-intervention runtime shield around *any* nominal controller (PID, MPC, or learned RL policy), smoothly slowing approach near boundaries.
- Generalizes classical single-variable min/max override selectors to multivariable nonlinear systems.

## Subthemes & Cross-Links
- **Subthemes:** Forward set invariance, CBF-QP minimal-intervention safety filter, CLF-CBF unification, Actuator-saturation feasibility limits
- **Repo Themes:** [`override-constraint-safety-control`](../../mml/override-constraint-safety-control.md), [`exothermic-runaway-nonlinear-stabilization`](../../mml/exothermic-runaway-nonlinear-stabilization.md), [`nuclear-fusion-protection-plasma-control`](../../mml/nuclear-fusion-protection-plasma-control.md), [`biological-human-sparse-safety-control`](../../mml/biological-human-sparse-safety-control.md), [`motion-robotics-contact-allocation`](../../mml/motion-robotics-contact-allocation.md)
- **Zero-GPU Labs:** [`lab04_override_constraint_safety_control.py`](../../labs/lab04_override_constraint_safety_control.py), [`lab09_exothermic_runaway_nonlinear_stabilization.py`](../../labs/lab09_exothermic_runaway_nonlinear_stabilization.py), [`lab14_nuclear_fusion_protection_plasma_control.py`](../../labs/lab14_nuclear_fusion_protection_plasma_control.py), [`lab16_motion_robotics_contact_allocation.py`](../../labs/lab16_motion_robotics_contact_allocation.py)

## Where It Breaks / Gap Diagnosis
If actuator authority is exhausted or braking margin is too small relative to delay, the CBF-QP can become infeasible—requiring hardware trips and conservative margins.

## Platform Visionary Product Implication
Forms the runtime **Layer C Safety Shield** in **Constraint-Edge Safety Shield**, wrapping both classical and AI/RL controllers.

## Source: `analysis/findings/by-paper/astrom-2000-control-performance-limitations.md`

# Finding Card: Limitations on Control System Performance

- **Citation:** Åström, K. J. (2000)
- **Lens:** `Academia`
- **Pinned Source:** [`raw-material/frontier-sources/astrom-2000-control-performance-limitations.md`](../../raw-material/frontier-sources/astrom-2000-control-performance-limitations.md)
- **Source URL:** https://portal.research.lu.se/en/publications/limitations-on-control-system-performance-2/
- **Source SHA-256:** `3a706b34fe3084028c3b0a37b210bacf0eb7eeacf2ab9afc37bdcc355806ecf8`
- **Fundamental Limits:** `feedback_or_delay`, `boundary_constraint`

## Verified Findings
- Time delays, right-half-plane (RHP) zeros, unstable poles, and actuator saturation impose hard mathematical ceilings on closed-loop performance regardless of controller algorithm complexity.
- Bode's sensitivity integral ('waterbed effect') guarantees that pushing disturbance sensitivity down in one frequency band pushes it up elsewhere.
- Open-loop unstable poles reverse standard tuning intuition: they enforce a minimum closed-loop bandwidth floor, squeezing the stabilizable window against transport delay (the p*theta wall).

## Subthemes & Cross-Links
- **Subthemes:** Bode sensitivity integral (waterbed effect), Dead-time & RHP-zero bandwidth ceilings, Unstable-pole minimum bandwidth floor, Actuator saturation limits
- **Repo Themes:** [`practical-pid-anti-windup`](../../mml/practical-pid-anti-windup.md), [`feedforward-cascade-disturbance-structure`](../../mml/feedforward-cascade-disturbance-structure.md), [`dead-time-slow-sensors-state-estimation`](../../mml/dead-time-slow-sensors-state-estimation.md), [`exothermic-runaway-nonlinear-stabilization`](../../mml/exothermic-runaway-nonlinear-stabilization.md), [`biological-human-sparse-safety-control`](../../mml/biological-human-sparse-safety-control.md)
- **Zero-GPU Labs:** [`lab02_practical_pid_anti_windup.py`](../../labs/lab02_practical_pid_anti_windup.py), [`lab03_feedforward_cascade_disturbance_structure.py`](../../labs/lab03_feedforward_cascade_disturbance_structure.py), [`lab05_dead_time_slow_sensors_state_estimation.py`](../../labs/lab05_dead_time_slow_sensors_state_estimation.py), [`lab09_exothermic_runaway_nonlinear_stabilization.py`](../../labs/lab09_exothermic_runaway_nonlinear_stabilization.py)

## Where It Breaks / Gap Diagnosis
Pre-design limitation bounds are mostly derived for LTI loops; nonlinear region-of-attraction collapse under actuator saturation still requires time-domain simulation.

## Platform Visionary Product Implication
Powers the pre-tuning Feasibility & Pole-Delay Diagnostic inside **Loop Doctor** and **Constraint-Edge Safety Shield** (flagging when physical sensor/valve relocation is required instead of tuning).

## Source: `analysis/findings/by-paper/beal-hedengren-2018-gekko-optimization-suite.md`

# Finding Card: GEKKO Optimization Suite

- **Citation:** Beal, L. D. R., Hill, D., Martin, R. A., & Hedengren, J. D. (2018)
- **Lens:** `Industrial Lab`
- **Pinned Source:** [`raw-material/frontier-sources/beal-hedengren-2018-gekko-optimization-suite.md`](../../raw-material/frontier-sources/beal-hedengren-2018-gekko-optimization-suite.md)
- **Source URL:** https://www.mdpi.com/2227-9717/6/8/106
- **Source SHA-256:** `2727ced0c27ed9941b143a2f3e75fedd23387e543afeba5cf163abeb816d0e08`
- **Fundamental Limits:** `sample_support`, `feedback_or_delay`, `incentive_or_proxy_gap`

## Verified Findings
- Unifies algebraic modeling languages (AML) and optimal control in Python on top of the APMonitor engine for mixed-integer, nonlinear, and DAE systems.
- Supports NMPC, MHE, RTO, model reduction, and parameter estimation in one coherent object-oriented workflow.
- Provides the computational backbone for the 237 interactive simulators across APMonitor's 20-volume *Interactive Control Engineering* series.

## Subthemes & Cross-Links
- **Subthemes:** Differential-Algebraic Equation (DAE) modeling, Nonlinear MPC (NMPC) & RTO, Moving Horizon Estimation (MHE), Physics-informed parameter estimation
- **Repo Themes:** [`process-dynamics-system-identification`](../../mml/process-dynamics-system-identification.md), [`dead-time-slow-sensors-state-estimation`](../../mml/dead-time-slow-sensors-state-estimation.md), [`mpc-economic-optimization-frontier`](../../mml/mpc-economic-optimization-frontier.md), [`mining-metals-sparse-assay-control`](../../mml/mining-metals-sparse-assay-control.md), [`grid-energy-storage-dispatch-control`](../../mml/grid-energy-storage-dispatch-control.md), [`biological-human-sparse-safety-control`](../../mml/biological-human-sparse-safety-control.md), [`motion-robotics-contact-allocation`](../../mml/motion-robotics-contact-allocation.md)
- **Zero-GPU Labs:** [`lab01_process_dynamics_system_identification.py`](../../labs/lab01_process_dynamics_system_identification.py), [`lab05_dead_time_slow_sensors_state_estimation.py`](../../labs/lab05_dead_time_slow_sensors_state_estimation.py), [`lab08_mpc_economic_optimization_frontier.py`](../../labs/lab08_mpc_economic_optimization_frontier.py)

## Where It Breaks / Gap Diagnosis
Real-time nonlinear DAE solvers require careful initialization, scaling, and fallback protection for millisecond safety-critical loops.

## Platform Visionary Product Implication
Serves as the physics-informed modeling & estimation kernel (**Layer A + Layer B**) of the unified Control OS.

## Source: `analysis/findings/by-paper/coulson-lygeros-dorfler-2019-deepc.md`

# Finding Card: Data-Enabled Predictive Control: In the Shallows of the DeePC

- **Citation:** Coulson, J., Lygeros, J., & Dörfler, F. (2019)
- **Lens:** `Academia`
- **Pinned Source:** [`raw-material/frontier-sources/coulson-lygeros-dorfler-2019-deepc.md`](../../raw-material/frontier-sources/coulson-lygeros-dorfler-2019-deepc.md)
- **Source URL:** https://arxiv.org/abs/1811.05890
- **Source SHA-256:** `0cf66b61a30ed385c751edaf39247bbef9cf18ce5616b7da93ac0c4268642923`
- **Fundamental Limits:** `sample_support`, `incentive_or_proxy_gap`

## Verified Findings
- Bypasses explicit parametric system identification by predicting valid future trajectories directly from a Hankel matrix of past input-output data.
- For deterministic LTI systems with persistently exciting data, receding-horizon DeePC is mathematically equivalent to MPC.
- Requires quadratic or distributionally robust regularization to survive noisy, stochastic, or mildly nonlinear real plants (e.g., grid converters, quadcopters).

## Subthemes & Cross-Links
- **Subthemes:** Willems' Fundamental Lemma, Non-parametric Hankel-matrix trajectories, Persistence of excitation, Stochastic/nonlinear regularization
- **Repo Themes:** [`process-dynamics-system-identification`](../../mml/process-dynamics-system-identification.md), [`mpc-economic-optimization-frontier`](../../mml/mpc-economic-optimization-frontier.md), [`grid-energy-storage-dispatch-control`](../../mml/grid-energy-storage-dispatch-control.md), [`motion-robotics-contact-allocation`](../../mml/motion-robotics-contact-allocation.md)
- **Zero-GPU Labs:** [`lab01_process_dynamics_system_identification.py`](../../labs/lab01_process_dynamics_system_identification.py), [`lab08_mpc_economic_optimization_frontier.py`](../../labs/lab08_mpc_economic_optimization_frontier.py)

## Where It Breaks / Gap Diagnosis
Fails when historical data lacks persistence of excitation (quiet closed-loop logs) or when strongly nonlinear regimes shift outside recorded trajectories.

## Platform Visionary Product Implication
Acts as the rapid data-driven twin mode inside **Hybrid Economic Twin** for systems where first-principles equations are too costly to derive.

## Source: `analysis/findings/by-paper/degrave-2022-tokamak-plasma-rl.md`

# Finding Card: Magnetic Control of Tokamak Plasmas Through Deep Reinforcement Learning

- **Citation:** Degrave, J., Felici, F., Buchli, J., et al. (2022)
- **Lens:** `Industrial Lab`
- **Pinned Source:** [`raw-material/frontier-sources/degrave-2022-tokamak-plasma-rl.md`](../../raw-material/frontier-sources/degrave-2022-tokamak-plasma-rl.md)
- **Source URL:** https://pubmed.ncbi.nlm.nih.gov/35173339/
- **Source SHA-256:** `044ae304d2fb8fd847c10a60e667b7f2128772bdf11a6d379ba6eb49f5377bf7`
- **Fundamental Limits:** `boundary_constraint`, `incentive_or_proxy_gap`

## Verified Findings
- Demonstrated autonomous Deep RL control of all magnetic coils on the real TCV tokamak across elongated, negative-triangularity, snowflake, and dual-droplet plasma shapes.
- Substantially reduced manual control-design engineering effort per new plasma configuration.
- Still relied critically on high-fidelity physics simulators for offline training and strict physical coil-current/safety protection envelopes on hardware.

## Subthemes & Cross-Links
- **Subthemes:** Sim-to-real Deep RL coil control, High-dimensional nonlinear plasma shaping, Domain randomization, Hardware protection interlocks
- **Repo Themes:** [`override-constraint-safety-control`](../../mml/override-constraint-safety-control.md), [`mpc-economic-optimization-frontier`](../../mml/mpc-economic-optimization-frontier.md), [`nuclear-fusion-protection-plasma-control`](../../mml/nuclear-fusion-protection-plasma-control.md)
- **Zero-GPU Labs:** [`lab04_override_constraint_safety_control.py`](../../labs/lab04_override_constraint_safety_control.py), [`lab14_nuclear_fusion_protection_plasma_control.py`](../../labs/lab14_nuclear_fusion_protection_plasma_control.py)

## Where It Breaks / Gap Diagnosis
Cannot be trained directly on physical hardware without simulator grounding, and cannot guarantee safety alone without deterministic hardware/CBF protection layers.

## Platform Visionary Product Implication
Validates the **3-Layer Control OS** thesis: even frontier RL policies in **Hybrid Economic Twin** must deploy inside **Constraint-Edge Safety Shield**.

## Source: `analysis/findings/by-paper/desborough-miller-starr-bauer-industrial-loop-health.md`

# Finding Card: Industrial Loop Performance Monitoring & Semiconductor Run-to-Run Control

- **Citation:** Desborough & Miller (2002); Starr, Petersen & Bauer (2016); Moyne, Del Castillo & Hurwitz (2000/2018)
- **Lens:** `Industry`
- **Pinned Source:** [`raw-material/frontier-sources/desborough-miller-starr-bauer-industrial-loop-health.md`](../../raw-material/frontier-sources/desborough-miller-starr-bauer-industrial-loop-health.md)
- **Source URL:** https://www.researchgate.net/publication/304284931_Control_loop_performance_monitoring_-_ABB's_experience_over_two_decades
- **Source SHA-256:** `f3919ebc85ec4c81fe27fbd1bb31d94e1da0a054cf24b173bf4f0eed322df18a`
- **Fundamental Limits:** `information`, `sample_support`, `boundary_constraint`

## Verified Findings
- ~98% of regulatory controllers in a median chemical plant are PID (Desborough & Miller 2002), yet across >600,000 monitored industrial loops (ABB, Starr et al. 2016), aging equipment, valve stiction, and scarce experts leave many loops oscillating or in manual.
- Automated Loop Performance Monitoring (LPM) must classify root causes into control tuning vs. process vs. signal/valve faults so maintenance acts on real causes.
- In semiconductor fabs, discrete post-run metrology requires EWMA / Double-EWMA Run-to-Run updates and confidence-gated Virtual Metrology between wafer checks.

## Subthemes & Cross-Links
- **Subthemes:** 98% industrial PID prevalence, >600,000 loop LPM audit, Valve stiction & manual-mode drift, EWMA / Double-EWMA R2R & Virtual Metrology
- **Repo Themes:** [`process-dynamics-system-identification`](../../mml/process-dynamics-system-identification.md), [`practical-pid-anti-windup`](../../mml/practical-pid-anti-windup.md), [`feedforward-cascade-disturbance-structure`](../../mml/feedforward-cascade-disturbance-structure.md), [`multivariable-coupling-plantwide-control`](../../mml/multivariable-coupling-plantwide-control.md), [`nonlinear-stability-batch-run-to-run`](../../mml/nonlinear-stability-batch-run-to-run.md), [`oil-gas-refining-petrochemical-control`](../../mml/oil-gas-refining-petrochemical-control.md), [`mining-metals-sparse-assay-control`](../../mml/mining-metals-sparse-assay-control.md), [`semiconductor-virtual-metrology-r2r`](../../mml/semiconductor-virtual-metrology-r2r.md)
- **Zero-GPU Labs:** [`lab01_process_dynamics_system_identification.py`](../../labs/lab01_process_dynamics_system_identification.py), [`lab02_practical_pid_anti_windup.py`](../../labs/lab02_practical_pid_anti_windup.py), [`lab07_nonlinear_stability_batch_run_to_run.py`](../../labs/lab07_nonlinear_stability_batch_run_to_run.py), [`lab12_semiconductor_virtual_metrology_r2r.py`](../../labs/lab12_semiconductor_virtual_metrology_r2r.py)

## Where It Breaks / Gap Diagnosis
LPM KPIs with too many manual thresholds go unused by plant staff; R2R EWMA over-adjusts noise if `lambda` is too high or if wet-clean resets are missed.

## Platform Visionary Product Implication
Direct empirical anchor for **Loop Doctor** (automated LPM triage) and **Sparse-Metrology Drift Guardian** (fab R2R + VM).

## Source: `analysis/findings/by-paper/ellis-durand-christofides-2014-2016-economic-mpc.md`

# Finding Card: Economic Model Predictive Control (EMPC) & Input Rate-of-Change Constraints

- **Citation:** Ellis, M., Durand, H., & Christofides, P. D. (2014, 2016)
- **Lens:** `Academia`
- **Pinned Source:** [`raw-material/frontier-sources/ellis-durand-christofides-2014-2016-economic-mpc.md`](../../raw-material/frontier-sources/ellis-durand-christofides-2014-2016-economic-mpc.md)
- **Source URL:** http://pdclab.seas.ucla.edu/Publications/HDurand/Durand_eMPC_rate.pdf
- **Source SHA-256:** `e7a60579c1e9cbffa60c5346ec7ed76fb07c45a1a7c721ee61eb656ba5e41ec4`
- **Fundamental Limits:** `incentive_or_proxy_gap`, `boundary_constraint`

## Verified Findings
- Replacing a fixed-setpoint quadratic tracking proxy with a direct economic stage cost (EMPC) integrates real-time optimization (RTO) and control into one dynamic layer.
- Time-varying operation can strictly beat steady-state profit under time-of-use tariffs or dynamic prices.
- Without explicit input magnitude and rate-of-change constraints plus Lyapunov stability bounds, dynamic EMPC induces excessive valve/pump wear.

## Subthemes & Cross-Links
- **Subthemes:** Direct economic stage cost vs tracking proxy, Time-varying dynamic operation, Input rate-of-change wear constraints, Lyapunov stability & recursive feasibility
- **Repo Themes:** [`mpc-economic-optimization-frontier`](../../mml/mpc-economic-optimization-frontier.md), [`grid-energy-storage-dispatch-control`](../../mml/grid-energy-storage-dispatch-control.md)
- **Zero-GPU Labs:** [`lab08_mpc_economic_optimization_frontier.py`](../../labs/lab08_mpc_economic_optimization_frontier.py), [`lab13_grid_energy_storage_dispatch_control.py`](../../labs/lab13_grid_energy_storage_dispatch_control.py)

## Where It Breaks / Gap Diagnosis
Economic gains depend on accurate price/disturbance forecasts and plant models; model error can cause EMPC to exploit false optima.

## Platform Visionary Product Implication
Core optimization formulation inside **Hybrid Economic Twin** (pre-cooling/charging ahead of peak tariffs with explicit valve-wear & SOC-reserve constraints).

## Source: `analysis/findings/by-paper/qin-badgwell-2003-industrial-mpc-survey.md`

# Finding Card: A Survey of Industrial Model Predictive Control Technology

- **Citation:** Qin, S. J., & Badgwell, T. A. (2003)
- **Lens:** `Industry`
- **Pinned Source:** [`raw-material/frontier-sources/qin-badgwell-2003-industrial-mpc-survey.md`](../../raw-material/frontier-sources/qin-badgwell-2003-industrial-mpc-survey.md)
- **Source URL:** https://cepac.cheme.cmu.edu/pasilectures/darciodolak/Review_article_2.pdf
- **Source SHA-256:** `e5eb272290e6367c3d5158bf94e975029bd26b9d3e1a19091275eba32492583b`
- **Fundamental Limits:** `incentive_or_proxy_gap`, `waiting_or_movement`

## Verified Findings
- Receding-horizon MPC became the dominant industrial advanced process control (APC) technology in refining and petrochemicals by systematically coordinating multivariable coupling, dead times, inverse responses, and hard constraints.
- At every control tick, MPC solves a finite-horizon future move sequence, applies only the first move, and re-solves at the next measurement.
- Industrial MPC value depends heavily on initial step-test model quality and degrades over time when plant fouling/wear introduces model-plant mismatch.

## Subthemes & Cross-Links
- **Subthemes:** Receding-horizon QP optimization, Multivariable constraint handling, Step-response model identification, Industrial APC lifecycle & decay
- **Repo Themes:** [`multivariable-coupling-plantwide-control`](../../mml/multivariable-coupling-plantwide-control.md), [`mpc-economic-optimization-frontier`](../../mml/mpc-economic-optimization-frontier.md), [`oil-gas-refining-petrochemical-control`](../../mml/oil-gas-refining-petrochemical-control.md)
- **Zero-GPU Labs:** [`lab06_multivariable_coupling_plantwide_control.py`](../../labs/lab06_multivariable_coupling_plantwide_control.py), [`lab08_mpc_economic_optimization_frontier.py`](../../labs/lab08_mpc_economic_optimization_frontier.py), [`lab10_oil_gas_refining_petrochemical_control.py`](../../labs/lab10_oil_gas_refining_petrochemical_control.py)

## Where It Breaks / Gap Diagnosis
Linear step-response industrial MPC struggles across wide nonlinear load swings and degrades silently without continuous model-mismatch monitoring.

## Platform Visionary Product Implication
Motivated the hybrid **GEKKO NMPC + DeePC + Model-Drift Monitor** inside **Hybrid Economic Twin**.

## Source: `analysis/findings/by-paper/skogestad-2003-simc-pid-tuning.md`

# Finding Card: Simple Analytic Rules for Model Reduction and PID Controller Tuning (SIMC)

- **Citation:** Skogestad, S. (2003)
- **Lens:** `Academia`
- **Pinned Source:** [`raw-material/frontier-sources/skogestad-2003-simc-pid-tuning.md`](../../raw-material/frontier-sources/skogestad-2003-simc-pid-tuning.md)
- **Source URL:** https://skoge.folk.ntnu.no/publications/2003/tuningPID/mic-version/mic.pdf
- **Source SHA-256:** `ce41204d34a4f490b0d4e32b7ee49ac989f70c9650345b088638dc23961c4965`
- **Fundamental Limits:** `sample_support`, `feedback_or_delay`

## Verified Findings
- The **half rule** systematically reduces high-order transfer functions to FOPDT/SOPDT by splitting the largest neglected time constant evenly between dominant lag and effective dead time.
- Analytic SIMC PI/PID formulas expose a single transparent tuning parameter `tau_c >= theta` trading disturbance-rejection speed against model-mismatch robustness.
- Bounding integral time via `tau_I = min(tau_1, 4*(tau_c + theta))` eliminates sluggish load-disturbance recovery on integrating and lag-dominant plants.

## Subthemes & Cross-Links
- **Subthemes:** Half-rule model reduction, FOPDT/SOPDT approximation, Single-knob tau_c tuning, Lag-dominant integral modification
- **Repo Themes:** [`process-dynamics-system-identification`](../../mml/process-dynamics-system-identification.md), [`practical-pid-anti-windup`](../../mml/practical-pid-anti-windup.md), [`dead-time-slow-sensors-state-estimation`](../../mml/dead-time-slow-sensors-state-estimation.md)
- **Zero-GPU Labs:** [`lab01_process_dynamics_system_identification.py`](../../labs/lab01_process_dynamics_system_identification.py), [`lab02_practical_pid_anti_windup.py`](../../labs/lab02_practical_pid_anti_windup.py), [`lab05_dead_time_slow_sensors_state_estimation.py`](../../labs/lab05_dead_time_slow_sensors_state_estimation.py)

## Where It Breaks / Gap Diagnosis
Assumes local FOPDT/SOPDT parameters stay valid; nonlinear plants (gravity tanks, pH, quadratic drag) require gain scheduling across operating regimes.

## Platform Visionary Product Implication
Core analytic tuning engine inside **Loop Doctor** for instant, explainable PID re-tuning without risky Ziegler-Nichols oscillation tests.

## Source: `analysis/findings/by-paper/skogestad-2004-plantwide-control-structure.md`

# Finding Card: Control Structure Design for Complete Chemical Plants

- **Citation:** Skogestad, S. (2004)
- **Lens:** `Academia`
- **Pinned Source:** [`raw-material/frontier-sources/skogestad-2004-plantwide-control-structure.md`](../../raw-material/frontier-sources/skogestad-2004-plantwide-control-structure.md)
- **Source URL:** https://skoge.folk.ntnu.no/publications/2004/control_structure_design_cce/cce04_skogestad.pdf
- **Source SHA-256:** `e39dd9e59fa30b1697a07dc1cf877a97760e6a47a9b7dc13ff449d570ebe3d24`
- **Fundamental Limits:** `waiting_or_movement`, `boundary_constraint`

## Verified Findings
- Separates plantwide design into Top-Down (economic objective, active constraints, self-optimizing variables, TPM) and Bottom-Up (inventory stabilization radiating away from TPM, regulatory pairing, supervisory MPC).
- Demonstrates that ad-hoc bottom-up loop pairing and uncontrolled recycle streams cause severe economic loss and plantwide recycle snowballs.
- Shows that controlling active constraints tightly shrinks backoff and unlocks direct throughput/margin without capital expenditure.

## Subthemes & Cross-Links
- **Subthemes:** Top-down economic DOF & active constraints, Self-optimizing controlled variables, Throughput Manipulator (TPM) placement, Bottom-up inventory & recycle pairing
- **Repo Themes:** [`feedforward-cascade-disturbance-structure`](../../mml/feedforward-cascade-disturbance-structure.md), [`multivariable-coupling-plantwide-control`](../../mml/multivariable-coupling-plantwide-control.md), [`oil-gas-refining-petrochemical-control`](../../mml/oil-gas-refining-petrochemical-control.md)
- **Zero-GPU Labs:** [`lab06_multivariable_coupling_plantwide_control.py`](../../labs/lab06_multivariable_coupling_plantwide_control.py), [`lab10_oil_gas_refining_petrochemical_control.py`](../../labs/lab10_oil_gas_refining_petrochemical_control.py)

## Where It Breaks / Gap Diagnosis
Steady-state structural analysis must be paired with dynamic RGA/simulation when fast disturbances or phase-switching units shift active constraint sets.

## Platform Visionary Product Implication
Defines the Plantwide Structure & TPM/Inventory Graph Analyzer across **Loop Doctor** and **Constraint-Edge Safety Shield**.

## Source: `analysis/findings/by-taxonomy/fundamental-limits-map.md`

# First-Principles Map: The 6 Fundamental Limits Across Control Engineering

Every theme, paper finding, and North Star product bottoms out in one of the **6 fundamental limits**:

1. **`sample_support`** — *What data regimes are missing or confounded?*
   - **Themes:** [`process-dynamics-system-identification`](../../mml/process-dynamics-system-identification.md) (`lab01`), [`mining-metals-sparse-assay-control`](../../mml/mining-metals-sparse-assay-control.md) (`lab11`), [`biological-human-sparse-safety-control`](../../mml/biological-human-sparse-safety-control.md) (`lab15`).
   - **Core Lesson:** Quiet closed-loop logs confound causal gain (`-0.40` vs `+2.00`); sparse casts/patient variations require physics-anchored balances, mid-ranging, and cautious adaptive personalization.
2. **`information`** — *What internal state cannot be observed live during the run?*
   - **Themes:** [`nonlinear-stability-batch-run-to-run`](../../mml/nonlinear-stability-batch-run-to-run.md) (`lab07`), [`semiconductor-virtual-metrology-r2r`](../../mml/semiconductor-virtual-metrology-r2r.md) (`lab12`).
   - **Core Lesson:** Unreacted semi-batch reagent buildup and in-chamber wafer thickness are invisible mid-run; Double-EWMA + confidence-gated Virtual Metrology remove linear drift bias without amplifying noise.
3. **`feedback_or_delay`** — *What travel or measurement lag caps reactive speed?*
   - **Themes:** [`feedforward-cascade-disturbance-structure`](../../mml/feedforward-cascade-disturbance-structure.md) (`lab03`), [`dead-time-slow-sensors-state-estimation`](../../mml/dead-time-slow-sensors-state-estimation.md) (`lab05`), [`exothermic-runaway-nonlinear-stabilization`](../../mml/exothermic-runaway-nonlinear-stabilization.md) (`lab09`).
   - **Core Lesson:** Pure feedback pays a delay penalty (`-95%` IAE via feedforward+cascade); Smith Predictors beat delay only while delay models stay accurate; unstable poles + delay hit a hard stabilization wall (`p*theta`).
4. **`boundary_constraint`** — *Where do hard physical stops, cliffs, or asymmetric actuators govern behavior?*
   - **Themes:** [`practical-pid-anti-windup`](../../mml/practical-pid-anti-windup.md) (`lab02`), [`override-constraint-safety-control`](../../mml/override-constraint-safety-control.md) (`lab04`), [`oil-gas-refining-petrochemical-control`](../../mml/oil-gas-refining-petrochemical-control.md) (`lab10`), [`nuclear-fusion-protection-plasma-control`](../../mml/nuclear-fusion-protection-plasma-control.md) (`lab14`).
   - **Core Lesson:** Anti-windup (`-78.7%` overshoot), external reset feedback (`0.0s` violation), TMT-headroom balancing (`+35%` throughput), 9x asymmetric split-range scaling, and CBF-QP shields turn hard boundaries into safe profit edges.
5. **`waiting_or_movement`** — *Where do coupled mass/energy flows or vehicle inertia resist control?*
   - **Themes:** [`multivariable-coupling-plantwide-control`](../../mml/multivariable-coupling-plantwide-control.md) (`lab06`), [`motion-robotics-contact-allocation`](../../mml/motion-robotics-contact-allocation.md) (`lab16`).
   - **Core Lesson:** Negative-RGA pairings and uncontrolled recycles trigger fighting and snowballs (`+40.4%`); highway speed multiplies yaw-rate gain unless normalized by speed (Stanley law) and allocated across actuators.
6. **`incentive_or_proxy_gap`** — *Where does optimizing a convenient proxy lose money or reliability?*
   - **Themes:** [`mpc-economic-optimization-frontier`](../../mml/mpc-economic-optimization-frontier.md) (`lab08`), [`grid-energy-storage-dispatch-control`](../../mml/grid-energy-storage-dispatch-control.md) (`lab13`).
   - **Core Lesson:** Fixed setpoints waste `10.1%` electricity cost under peak tariffs, while pure arbitrage drains grid batteries into under-frequency trips (`58.98 Hz`); Economic MPC with rate limits and SOC reserve bands aligns profit with reliability.
