# Finding Card: Limitations on Control System Performance

- **Citation:** Åström, K. J. (2000)
- **Lens:** `Academia`
- **Pinned Source:** [`raw-material/frontier-sources/astrom-2000-control-performance-limitations.md`](../../raw-material/frontier-sources/astrom-2000-control-performance-limitations.md)
- **Source URL:** https://portal.research.lu.se/en/publications/limitations-on-control-system-performance-2/
- **Source SHA-256:** `3a706b34fe3084028c3b0a37b210bacf0eb7eeacf2ab9afc37bdcc355806ecf8`
- **Fundamental Limits:** `feedback_or_delay`, `boundary_constraint`

## Verified Findings
- Time delays, right-half-plane (RHP) zeros, unstable poles, and actuator saturation impose hard mathematical ceilings on closed-loop performance regardless of controller algorithm complexity.
- Bode's sensitivity integral ('waterbed effect') guarantees that pushing disturbance sensitivity down in one frequency band pushes it up elsewhere.
- Open-loop unstable poles reverse standard tuning intuition: they enforce a minimum closed-loop bandwidth floor, squeezing the stabilizable window against transport delay (the p*theta wall).

## Subthemes & Cross-Links
- **Subthemes:** Bode sensitivity integral (waterbed effect), Dead-time & RHP-zero bandwidth ceilings, Unstable-pole minimum bandwidth floor, Actuator saturation limits
- **Repo Themes:** [`practical-pid-anti-windup`](../../mml/practical-pid-anti-windup.md), [`feedforward-cascade-disturbance-structure`](../../mml/feedforward-cascade-disturbance-structure.md), [`dead-time-slow-sensors-state-estimation`](../../mml/dead-time-slow-sensors-state-estimation.md), [`exothermic-runaway-nonlinear-stabilization`](../../mml/exothermic-runaway-nonlinear-stabilization.md), [`biological-human-sparse-safety-control`](../../mml/biological-human-sparse-safety-control.md)
- **Zero-GPU Labs:** [`lab02_practical_pid_anti_windup.py`](../../labs/lab02_practical_pid_anti_windup.py), [`lab03_feedforward_cascade_disturbance_structure.py`](../../labs/lab03_feedforward_cascade_disturbance_structure.py), [`lab05_dead_time_slow_sensors_state_estimation.py`](../../labs/lab05_dead_time_slow_sensors_state_estimation.py), [`lab09_exothermic_runaway_nonlinear_stabilization.py`](../../labs/lab09_exothermic_runaway_nonlinear_stabilization.py)

## Where It Breaks / Gap Diagnosis
Pre-design limitation bounds are mostly derived for LTI loops; nonlinear region-of-attraction collapse under actuator saturation still requires time-domain simulation.

## Platform Visionary Product Implication
Powers the pre-tuning Feasibility & Pole-Delay Diagnostic inside **Loop Doctor** and **Constraint-Edge Safety Shield** (flagging when physical sensor/valve relocation is required instead of tuning).
