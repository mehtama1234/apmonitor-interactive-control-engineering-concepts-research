# Finding Card: Simple Analytic Rules for Model Reduction and PID Controller Tuning (SIMC)

- **Citation:** Skogestad, S. (2003)
- **Lens:** `Academia`
- **Pinned Source:** [`raw-material/frontier-sources/skogestad-2003-simc-pid-tuning.md`](../../raw-material/frontier-sources/skogestad-2003-simc-pid-tuning.md)
- **Source URL:** https://skoge.folk.ntnu.no/publications/2003/tuningPID/mic-version/mic.pdf
- **Source SHA-256:** `ce41204d34a4f490b0d4e32b7ee49ac989f70c9650345b088638dc23961c4965`
- **Fundamental Limits:** `sample_support`, `feedback_or_delay`

## Verified Findings
- The **half rule** systematically reduces high-order transfer functions to FOPDT/SOPDT by splitting the largest neglected time constant evenly between dominant lag and effective dead time.
- Analytic SIMC PI/PID formulas expose a single transparent tuning parameter `tau_c >= theta` trading disturbance-rejection speed against model-mismatch robustness.
- Bounding integral time via `tau_I = min(tau_1, 4*(tau_c + theta))` eliminates sluggish load-disturbance recovery on integrating and lag-dominant plants.

## Subthemes & Cross-Links
- **Subthemes:** Half-rule model reduction, FOPDT/SOPDT approximation, Single-knob tau_c tuning, Lag-dominant integral modification
- **Repo Themes:** [`process-dynamics-system-identification`](../../mml/process-dynamics-system-identification.md), [`practical-pid-anti-windup`](../../mml/practical-pid-anti-windup.md), [`dead-time-slow-sensors-state-estimation`](../../mml/dead-time-slow-sensors-state-estimation.md)
- **Zero-GPU Labs:** [`lab01_process_dynamics_system_identification.py`](../../labs/lab01_process_dynamics_system_identification.py), [`lab02_practical_pid_anti_windup.py`](../../labs/lab02_practical_pid_anti_windup.py), [`lab05_dead_time_slow_sensors_state_estimation.py`](../../labs/lab05_dead_time_slow_sensors_state_estimation.py)

## Where It Breaks / Gap Diagnosis
Assumes local FOPDT/SOPDT parameters stay valid; nonlinear plants (gravity tanks, pH, quadratic drag) require gain scheduling across operating regimes.

## Platform Visionary Product Implication
Core analytic tuning engine inside **Loop Doctor** for instant, explainable PID re-tuning without risky Ziegler-Nichols oscillation tests.
