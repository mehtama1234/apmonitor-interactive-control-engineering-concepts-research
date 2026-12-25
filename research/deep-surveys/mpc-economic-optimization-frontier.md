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

- **Academia:** Proves EMPC can strictly outperform steady-state tracking under time-varying prices/dynamics, provided Lyapunov stability and input rate-of-change constraints protect feasibility and actuator life (Ellis et al. 2016).
- **Industrial Lab:** Unifies physics-based NMPC/MHE (GEKKO) with data-driven predictive (DeePC) and sim-to-real RL controllers for complex multivariable plants.
- **Industry Production Reality:** Industrial MPC delivers substantial refinery/chemical margin (Qin & Badgwell 2003), yet in practice suffers two recurring failures: (1) **model-plant mismatch decay** as equipment fouls, causing the optimizer to push against false limits; and (2) **excessive valve wear** when economic objectives chase short-term price ripples without adequate move-suppression (`R`) or rate limits.
- **Gap Diagnosis:** Replacing a proxy setpoint with an economic objective enables real savings—such as pre-cooling or pre-heating ahead of peak energy prices—only when the prediction model is maintained and move-rate constraints keep the optimizer from thrashing physical valves.
