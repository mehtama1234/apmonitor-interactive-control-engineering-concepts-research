# Finding Card: Industrial Loop Performance Monitoring & Semiconductor Run-to-Run Control

- **Citation:** Desborough & Miller (2002); Starr, Petersen & Bauer (2016); Moyne, Del Castillo & Hurwitz (2000/2018)
- **Lens:** `Industry`
- **Pinned Source:** [`raw-material/frontier-sources/desborough-miller-starr-bauer-industrial-loop-health.md`](../../raw-material/frontier-sources/desborough-miller-starr-bauer-industrial-loop-health.md)
- **Source URL:** https://www.researchgate.net/publication/304284931_Control_loop_performance_monitoring_-_ABB's_experience_over_two_decades
- **Source SHA-256:** `f3919ebc85ec4c81fe27fbd1bb31d94e1da0a054cf24b173bf4f0eed322df18a`
- **Fundamental Limits:** `information`, `sample_support`, `boundary_constraint`

## Verified Findings
- ~98% of regulatory controllers in a median chemical plant are PID (Desborough & Miller 2002), yet across >600,000 monitored industrial loops (ABB, Starr et al. 2016), aging equipment, valve stiction, and scarce experts leave many loops oscillating or in manual.
- Automated Loop Performance Monitoring (LPM) must classify root causes into control tuning vs. process vs. signal/valve faults so maintenance acts on real causes.
- In semiconductor fabs, discrete post-run metrology requires EWMA / Double-EWMA Run-to-Run updates and confidence-gated Virtual Metrology between wafer checks.

## Subthemes & Cross-Links
- **Subthemes:** 98% industrial PID prevalence, >600,000 loop LPM audit, Valve stiction & manual-mode drift, EWMA / Double-EWMA R2R & Virtual Metrology
- **Repo Themes:** [`process-dynamics-system-identification`](../../mml/process-dynamics-system-identification.md), [`practical-pid-anti-windup`](../../mml/practical-pid-anti-windup.md), [`feedforward-cascade-disturbance-structure`](../../mml/feedforward-cascade-disturbance-structure.md), [`multivariable-coupling-plantwide-control`](../../mml/multivariable-coupling-plantwide-control.md), [`nonlinear-stability-batch-run-to-run`](../../mml/nonlinear-stability-batch-run-to-run.md), [`oil-gas-refining-petrochemical-control`](../../mml/oil-gas-refining-petrochemical-control.md), [`mining-metals-sparse-assay-control`](../../mml/mining-metals-sparse-assay-control.md), [`semiconductor-virtual-metrology-r2r`](../../mml/semiconductor-virtual-metrology-r2r.md)
- **Zero-GPU Labs:** [`lab01_process_dynamics_system_identification.py`](../../labs/lab01_process_dynamics_system_identification.py), [`lab02_practical_pid_anti_windup.py`](../../labs/lab02_practical_pid_anti_windup.py), [`lab07_nonlinear_stability_batch_run_to_run.py`](../../labs/lab07_nonlinear_stability_batch_run_to_run.py), [`lab12_semiconductor_virtual_metrology_r2r.py`](../../labs/lab12_semiconductor_virtual_metrology_r2r.py)

## Where It Breaks / Gap Diagnosis
LPM KPIs with too many manual thresholds go unused by plant staff; R2R EWMA over-adjusts noise if `lambda` is too high or if wet-clean resets are missed.

## Platform Visionary Product Implication
Direct empirical anchor for **Loop Doctor** (automated LPM triage) and **Sparse-Metrology Drift Guardian** (fab R2R + VM).
