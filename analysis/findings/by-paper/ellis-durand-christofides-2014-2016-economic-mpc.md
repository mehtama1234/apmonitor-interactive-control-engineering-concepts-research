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
