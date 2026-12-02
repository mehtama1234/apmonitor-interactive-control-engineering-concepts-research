# Data-Enabled Predictive Control — DeePC (Coulson, Lygeros & Dörfler, 2019)

- **Lens:** Academia
- **Citation:** Coulson, J., Lygeros, J., & Dörfler, F. (2019). *Data-Enabled Predictive Control: In the Shallows of the DeePC*. 18th European Control Conference (ECC), 307–312. arXiv:1811.05890.
- **URL:** https://arxiv.org/abs/1811.05890
- **Inspection Scope:** `selected_sections_read` (verified abstract and ETH Automatic Control Lab summary)

## Verified Core Findings
- DeePC is a non-parametric, data-driven predictive control algorithm that bypasses explicit parametric system identification by representing valid system trajectories directly from a Hankel matrix of previously collected input-output data (via Willems' Fundamental Lemma in behavioral systems theory).
- For deterministic linear time-invariant (LTI) systems with persistently exciting data, receding-horizon DeePC is equivalent to MPC.
- Extending DeePC to noisy, stochastic, or nonlinear real plants requires explicit regularization (e.g., quadratic or distributionally robust regularization) and careful data-richness guarantees.
