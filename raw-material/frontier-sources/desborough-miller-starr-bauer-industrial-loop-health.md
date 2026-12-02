# Industrial Control Loop Health, Maintenance & Semiconductor Run-to-Run Reality

- **Lens:** Industry
- **Citations:**
  - Desborough, L., & Miller, R. (2002). *Increasing Customer Value of Industrial Control Performance Monitoring — Honeywell's Experience* (cited in ACS *Ind. Eng. Chem. Res.* 2003, 42(22): 5576: ~98% of controllers in a median chemical plant are PID).
  - Starr, K. D., Petersen, H., & Bauer, M. (2016). *Control Loop Performance Monitoring — ABB's Experience Over Two Decades* (analyzing >600,000 industrial control loops via ServicePort).
  - Moyne, J., Del Castillo, E., & Hurwitz, A. M. (2000/2018). *Run-to-Run Control in Semiconductor Manufacturing* (EWMA recipe adaptation between discrete wafer runs where in-chamber measurements are sparse or delayed).
- **URL:** https://www.researchgate.net/publication/304284931_Control_loop_performance_monitoring_-_ABB's_experience_over_two_decades
- **Inspection Scope:** `selected_sections_read` (verified published abstracts and ACS citation)

## Verified Core Findings
- **PID dominance & degradation:** Approximately 98% of regulatory loops in a median chemical plant are PID (Desborough & Miller), yet across >600,000 monitored industrial loops (ABB, Starr et al. 2016), plant dynamics drift as valves, pumps, and sensors age—and with fewer on-site control experts, many loops fall into manual mode, saturate actuators, or oscillate unless automated loop performance monitoring (LPM) diagnoses root causes (control tuning vs. process vs. signal/valve faults).
- **Semiconductor R2R reality:** In fabs (etch, lithography, CMP), in-chamber product state is largely unobservable during a run; Run-to-Run (R2R) controllers use discrete post-run metrology and EWMA (exponentially weighted moving average) updates—increasingly paired with virtual metrology—to correct chamber drift between wafers.
