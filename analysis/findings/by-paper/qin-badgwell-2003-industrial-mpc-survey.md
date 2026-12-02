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
