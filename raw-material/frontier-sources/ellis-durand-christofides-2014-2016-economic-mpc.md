# Economic Model Predictive Control — EMPC (Ellis, Durand & Christofides, 2014–2016)

- **Lens:** Academia
- **Citation:** Ellis, M., Durand, H., & Christofides, P. D. (2014). *A Tutorial Review of Economic Model Predictive Control Methods*, J. Process Control 24(8): 1156–1178; and Durand, Ellis & Christofides (2016), *Economic Model Predictive Control Designs for Input Rate-of-Change Constraint Handling*, Computers & Chemical Engineering.
- **URL:** http://pdclab.seas.ucla.edu/Publications/HDurand/Durand_eMPC_rate.pdf
- **Inspection Scope:** `selected_sections_read` (verified abstract and constraint-handling findings)

## Verified Core Findings
- Economic MPC (EMPC) replaces a tracking quadratic objective around a fixed steady-state setpoint with a direct economic stage cost, integrating real-time optimization (RTO) and dynamic control into one layer.
- Time-varying economic operation can improve process profit over steady-state operation, but unchecked dynamic movement can induce excessive wear on valves and pumps.
- Incorporating input magnitude constraints, input rate-of-change constraints, and Lyapunov-based stability constraints (LEMPC) preserves closed-loop stability, recursive feasibility, and equipment longevity while retaining economic gains.
