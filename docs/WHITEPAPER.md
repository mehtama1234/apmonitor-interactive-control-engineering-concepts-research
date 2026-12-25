# Control Loops Fail When They Ignore Physical Limits, Delays, Coupling, and Asymmetric Risk

- **Domain:** `apmonitor-interactive-control-engineering-concepts-research`
- **Status:** `review_status: draft_awaiting_meaning_review` · `claims_allowed: false`
- **Primary Evidence:** `research/deep-surveys/*.md` (16 surveys) and `data/exports/lab-verification-results.json` (16 deterministic labs)

**Why do textbook control loops oscillate, wind up, or diverge on real industrial plants, and how do sixteen physical mechanisms turn conservation laws, delays, coupling, and safety bounds into reliable control?**

## Five Physical Realities Behind Every Control Failure

Real plants—from gravity tanks and cracking furnaces to blast furnaces, battery grids, pressurized water reactors, artificial pancreases, and autonomous vehicles—never behave like clean linear textbook diagrams. Every design choice across the sixteen surveys and sixteen verification labs in `apmonitor-interactive-control-engineering-concepts-research` answers one of five fundamental limits:
- **Sample-support limit (`sample_support`):** Passive historian logs, sparse lab assays, and 3.2x patient-to-patient variation starve empirical fits unless physics balances and multi-level tests anchor them.
- **Boundary-constraint limit (`boundary_constraint`):** Valves hit 0% and 100% stops, safety pressure ceilings cannot be crossed, and furnace coils trip on the single hottest tube metal wall.
- **Feedback-or-delay limit (`feedback_or_delay`):** Transport dead time hides the effect of today's move, while unstable exothermic reactors run away if feedback slows below the unstable pole.
- **Waiting-or-movement limit (`waiting_or_movement`):** Mass recycles snowball, moving vehicles lose stability as speed rises, and actuators cannot teleport.
- **Information and proxy limits (`information`, `incentive_or_proxy_gap`):** Unmeasured internal states drift between wafer checks, and chasing fixed setpoints or pure arbitrage drains the exact headroom needed for safety.

## 1. Multi-Level Excitation Across Operating Regimes Beats Passive Historian Data (`sample_support`)

A gravity-drained tank obeys $A\,dh/dt = q_{\text{in}} - c\sqrt{h}$, so both its local gain $K_p$ and time constant $\tau_p$ scale with $\sqrt{h_0}$. In `lab01_process_dynamics_system_identification`, passive closed-loop logs produce a confounded negative gain (`-0.4002`) when the true gain is `+2.0` at $h=1$, whereas planned multi-level step tests recover `+2.1` at $h=1$ and `+4.0969` at $h=4$—capturing the true `1.9509x` gain shift across heights (`true_kp_at_h4 = 4.0`, `true_tau_at_h4 = 8.0`).

## 2. Anti-Windup Clamping and Derivative Filtering Keep Real PID Loops Against Stops (`boundary_constraint`)

Roughly 98% of regulatory chemical-plant loops run PID, yet naive position-form PID winds up its integrator whenever an actuator pins at 100%. In `lab02_practical_pid_anti_windup`, back-calculation anti-windup caps peak integrator memory (`84.327` vs. `194.974`), cutting post-saturation overshoot by `78.66%` (`22.24` down to `4.746`) and post-load integrated absolute error (IAE) from `253.907` to `72.811`.

## 3. Matching Feedforward and Fast Inner Cascade Loops Beats Single-Loop Tuning (`feedback_or_delay`)

Single-loop feedback must wait until an upset corrupts the controlled variable. In `lab03_feedforward_cascade_disturbance_structure`, pairing a fast inner flow cascade with measured-demand feedforward cuts peak level error from `0.349` to `0.0248` and shrinks IAE by `95.04%` (`10.7614` down to `0.5335`), subject to feedforward causality ($\theta_d \ge \theta_p$) and inner-outer timescale separation.

## 4. Override Selectors With External Reset Tracking Enforce Safety Without Delay (`boundary_constraint`)

When multiple objectives share one valve, an idle override controller winds up unless it tracks the active valve via external reset feedback. In `lab04_override_constraint_safety_control`, skipping reset feedback delays emergency takeover by `12.5 s` and breaches the `80.0` safety ceiling (`95.19` peak, `17.3 s` violation). Enabling external reset tracking cuts handoff delay to `0.3 s`, holds peak pressure at `75.989`, and achieves `0.0 s` violation.

## 5. Dead Time Forces Reactive Loops to Slow While Predictors Trade Lag for Sensitivity (`feedback_or_delay`)

Pure transport delay $\theta$ adds phase lag without gain attenuation, forcing reactive SIMC PID to slow down ($\tau_c \ge \theta$). In `lab05_dead_time_slow_sensors_state_estimation`, an exact-model Smith Predictor cuts IAE from `21.849` (SIMC PI) to `11.714` at similar overshoot (`0.0525` vs. `0.0504`). However, a `+35%` unmodeled delay shift spikes Smith Predictor overshoot to `0.8302` and IAE to `32.151`—worse than conservative SIMC PI.

## 6. Positive RGA Pairing and Recycle Anchoring Prevent Fighting and Snowballs (`waiting_or_movement`)

In coupled `2x2` units, Bristol's Relative Gain Array ($\Lambda = G \circ (G^{-1})^\top$) governs loop pairing. In `lab06_multivariable_coupling_plantwide_control`, pairing on a negative RGA element (`-0.3333`) leaves the plant divergent (`20.9948` final error), whereas positive RGA pairing (`1.3333`) converges to `0.001`. At the plantwide level, leaving a recycle flow unanchored turns a `+15%` fresh-feed step into a `+40.37%` recycle snowball surge.

## 7. Accumulation-Aware Dosing and Blended EWMA Prevent Over-Adjustment (`information`)

In batch and run-to-run (R2R) processes, measurements arrive only after each run finishes. In `lab07_nonlinear_stability_batch_run_to_run`, open-loop operation drifts (`RMSE = 3.8548`), while `100%` single-run correction ($\lambda = 1.0$) chases metrology noise (`RMSE = 0.6441`, average move `0.5094`). Blended EWMA ($\lambda = 0.3$) reaches the lowest `RMSE = 0.5454` with `3.9x` calmer moves (`0.129`).

## 8. Economic MPC Cuts Energy Cost by Replacing Fixed Setpoint Proxies (`incentive_or_proxy_gap`)

Holding a fixed temperature setpoint wastes money when electricity tariffs vary. In `lab08_mpc_economic_optimization_frontier`, Economic MPC pre-cools during cheaper hours (`2.733 kW` pre-peak vs. `1.738 kW` during peak) while keeping temperature strictly inside `[-20.5, -16.1] °C` (`2.937` total move wear), cutting daily cost by `10.13%` (`$7.752` down to `$6.966`).

## 9. Open-Loop Unstable Reactors Require Minimum Bandwidth Above the Runaway Pole (`feedback_or_delay`)

On an exothermic reactor with an unstable middle steady state (pole $p = 0.5$ in `lab09_exothermic_runaway_nonlinear_stabilization`), slowing gain down to `Kc = 0.35 < 0.5` triggers thermal runaway (`50.1632 °C` peak deviation). Fast feedback (`Kc = 1.5`, `delay = 0.1 s`) stabilizes cleanly (`0.0 °C` final deviation), but increasing delay to `1.4 s` hits the $p\theta$ wall and throws the reactor back into runaway (`50.8006 °C` peak).

## 10. Balancing Active Physical Constraints Directly Beats Equal-Outlet Proxies (`boundary_constraint`)

Cracking furnaces trip when the single hottest tube metal temperature (TMT) hits `1050 °C`. In `lab10_oil_gas_refining_petrochemical_control`, equalizing coil outlet temperatures (COT) leaves a `52.82 °C` TMT spread and caps feed at `158.17`. Balancing TMT headroom directly shifts `27.65%` feed share to the fouled pass, collapses TMT spread to `14.48 °C`, and raises safe throughput by `+35.04%` (`213.6`).

## 11. Mid-Ranging Fast and Slow Actuators Preserves Headroom Under Multi-Hour Lags (`sample_support`)

In `lab11_mining_metals_sparse_assay_control`, using fast coal injection alone pins coal at its `+10` stop for `36.5 hours`, leaving an `8.0 °C` hearth error and `137.0` second-upset IAE. Slow coke mid-ranging restores coal near center (`-0.328` with coke at `18.232`), cutting saturated hours to `5.75`, final error to `0.336 °C`, and second-upset IAE to `12.07`.

## 12. Double-EWMA Slope Tracking Eliminates Ramp Bias in Semiconductor Chambers (`information`)

Under linear chamber ramp drift (`+0.08/wafer`), single-EWMA retains a permanent lag. In `lab12_semiconductor_virtual_metrology_r2r`, single-EWMA exhibits `+0.2623` mean bias (matching `0.2667` theory) and `0.3699` RMSE, whereas Double-EWMA cuts mean bias to `-0.0011` and lowers RMSE to `0.2764`.

## 13. Co-Optimizing Frequency Reserves With Battery Arbitrage Prevents Grid Trips (`incentive_or_proxy_gap`)

In `lab13_grid_energy_storage_dispatch_control`, unconstrained energy arbitrage maximizes revenue (`$1027.5`) by draining battery state-of-charge before an hour-19 contingency, causing a `2.0 MWh` shortfall and an under-frequency trip (`58.98 Hz`). Holding a `25%` reserve band (`$727.5` revenue) eliminates the shortfall (`0.0 MWh`) and arrests frequency at `59.88 Hz` with zero trip.

## 14. Gain-Scheduled Split-Range Loops Stabilize Asymmetric Nuclear Actuators (`boundary_constraint`)

In a PWR pressurizer (`lab14_nuclear_fusion_protection_plasma_control`), cold spray is `9x` stronger than electric heaters. Symmetric PID triggers `9` heater-spray reversals (`0.597 bar` undershoot, `IAE = 4.017`), whereas gain-scheduled split-range control cuts reversals to `3` (`1.577 bar` undershoot, `IAE = 14.854`), avoiding rapid thermal-shock cycling.

## 15. Asymmetric Risk and Pending-Dose Accounting Prevent Biological Overdosing (`sample_support`)

An insulin pump can only push glucose down (`u >= 0`). In `lab15_biological_human_sparse_safety_control`, on a `3.2x` insulin-sensitive patient, a naive symmetric controller stacks `40.47` units of insulin and crashes glucose to `68.76 mg/dL` (`40.0 min` hypoglycemia). Insulin-on-board (IOB) aware asymmetric control uses `22.07` units, holding minimum glucose at `96.35 mg/dL` with `0.0 min` hypoglycemia.

## 16. Speed-Normalized Steering Keeps Motion Loops Stable Across Speeds (`waiting_or_movement`)

In `lab16_motion_robotics_contact_allocation`, a fixed steering gain tracks at `5 m/s` (`0.0025 m` final offset) but diverges violently at `25 m/s` (`10.054 m` max offset, `fixed_25ms_diverged = true`). Speed-normalized Stanley steering converges calmly at both `5 m/s` (`0.0002 m`) and `25 m/s` (`0.0 m`, `IAE = 0.729 m·s`).
