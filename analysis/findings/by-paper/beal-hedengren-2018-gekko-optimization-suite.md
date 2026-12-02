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
