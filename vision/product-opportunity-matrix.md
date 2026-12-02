# Product Opportunity Matrix: Themes × Limits × 3-Lens Gaps → North Star Products

This matrix maps every one of our **16 validated themes** and **6 fundamental limits** into the **4 North Star Products**, showing the exact SOTA recipe and verified lab benchmark behind each capability.

| Theme # | Theme Slug | Fundamental Limit | Industry Gap (3-Lens Diagnosis) | SOTA Recipe | North Star Product |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `process-dynamics-system-identification` | `sample_support` | Passive closed-loop logs confound causal gain | Multi-level PRBS + GEKKO DAE balances + half-rule | **01 Loop Doctor** |
| 2 | `practical-pid-anti-windup` | `boundary_constraint` | Saturated valves wind up integrators & overshoot | Velocity-form / back-calc anti-windup + SIMC | **01 Loop Doctor** |
| 3 | `feedforward-cascade-disturbance-structure` | `feedback_or_delay` | Single loops react too late to upstream swings | Disturbance-entry mapping + FF + fast inner cascade | **01 Loop Doctor** |
| 4 | `override-constraint-safety-control` | `boundary_constraint` | Idle override loops wind up; learned policies lack safety | Min/max override + external reset + CBF-QP shield | **02 Constraint-Edge Shield** |
| 5 | `dead-time-slow-sensors-state-estimation` | `feedback_or_delay` | Smith Predictors destabilize when flow shifts dead time | Adaptive-delay Smith Predictor + MHE soft sensors | **03 Hybrid Economic Twin** |
| 6 | `multivariable-coupling-plantwide-control` | `waiting_or_movement` | Negative-RGA loops fight; uncontrolled recycles snowball | RGA screening + Skogestad TPM/inventory + MPC | **01 Loop Doctor** |
| 7 | `nonlinear-stability-batch-run-to-run` | `information` | Unreacted semi-batch reagent builds up invisibly | Accumulation-bounded dosing + EWMA R2R | **04 Drift Guardian** |
| 8 | `mpc-economic-optimization-frontier` | `incentive_or_proxy_gap` | Rigid setpoints waste energy; unconstrained EMPC wears valves | Rate-constrained EMPC + GEKKO NMPC + DeePC | **03 Hybrid Economic Twin** |
| 9 | `exothermic-runaway-nonlinear-stabilization` | `feedback_or_delay` | Detuning noisy unstable reactors drops below pole floor | Pole-delay feasibility screen + inner jacket cascade | **02 Constraint-Edge Shield** |
| 10 | `oil-gas-refining-petrochemical-control` | `boundary_constraint` | Equal-COT balancers trip early on fouled furnace tubes | Active-constraint TMT-headroom balancing + backoff | **02 Constraint-Edge Shield** |
| 11 | `mining-metals-sparse-assay-control` | `sample_support` | Fast coal saturates while slow 5h coke sits idle | Slow-fast mid-ranging + speed-adapted belt delays | **01 Loop Doctor** |
| 12 | `semiconductor-virtual-metrology-r2r` | `information` | Single-EWMA trails linear chamber wear; late checks ring | Double-EWMA (PCC) + confidence-gated VM | **04 Drift Guardian** |
| 13 | `grid-energy-storage-dispatch-control` | `incentive_or_proxy_gap` | Peak arbitrage drains batteries before grid trips | SOC-reserve co-optimized EMPC + primary droop | **03 Hybrid Economic Twin** |
| 14 | `nuclear-fusion-protection-plasma-control` | `boundary_constraint` | Symmetric PID hunts on 9x asymmetric spray/heater | Gain-scheduled split-range + deterministic interlocks | **02 Constraint-Edge Shield** |
| 15 | `biological-human-sparse-safety-control` | `sample_support` | Symmetric insulin loops stack doses & cause hypo | IOB-aware asymmetric cost + patient adaptation | **02 Constraint-Edge Shield** |
| 16 | `motion-robotics-contact-allocation` | `waiting_or_movement` | Fixed steering gain weaves at highway speed | Stanley speed-normalized law + control allocation | **03 Hybrid Economic Twin** |
