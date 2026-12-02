# Simple Analytic Rules for Model Reduction and PID Controller Tuning — SIMC (Skogestad, 2003)

- **Lens:** Academia
- **Citation:** Skogestad, S. (2003). *Simple Analytic Rules for Model Reduction and PID Controller Tuning*. Journal of Process Control, 13(4), 291–309.
- **URL:** https://skoge.folk.ntnu.no/publications/2003/tuningPID/mic-version/mic.pdf
- **Inspection Scope:** `selected_sections_read` (verified abstract, half-rule model reduction, and SIMC PI/PID structure)

## Verified Core Findings
- Introduces the **half rule** to reduce higher-order process models into simple First-Order Plus Time Delay (FOPDT) or Second-Order Plus Time Delay (SOPDT) models by distributing the largest neglected time constant half to the dominant lag and half to the effective time delay.
- Derives analytic SIMC (Simple / Skogestad Internal Model Control) PI/PID tuning rules parameterized by a single closed-loop time constant `tau_c` that trades off speed of response against robustness to model mismatch and delay.
- Modifies the integral time (`tau_I = min(tau_1, 4*(tau_c + theta))`) so integrating and lag-dominant processes reject input load disturbances without sluggish recovery.
