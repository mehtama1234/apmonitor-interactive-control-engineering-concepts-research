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
