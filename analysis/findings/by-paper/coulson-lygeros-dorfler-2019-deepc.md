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
