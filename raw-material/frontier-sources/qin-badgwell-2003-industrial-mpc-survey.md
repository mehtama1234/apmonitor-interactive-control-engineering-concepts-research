# A Survey of Industrial Model Predictive Control Technology (Qin & Badgwell, 2003)

- **Lens:** Industry
- **Citation:** Qin, S. J., & Badgwell, T. A. (2003). *A Survey of Industrial Model Predictive Control Technology*. Control Engineering Practice, 11(7), 733–764.
- **URL:** https://cepac.cheme.cmu.edu/pasilectures/darciodolak/Review_article_2.pdf
- **Inspection Scope:** `selected_sections_read` (verified survey overview and industrial MPC architecture)

## Verified Core Findings
- MPC emerged in the late 1970s and early 1980s to meet specialized needs in petroleum refineries and power plants, becoming the dominant industrial multivariable advanced process control (APC) technology.
- At each control interval, receding-horizon MPC computes an optimal sequence of future manipulated-variable moves subject to explicit input and output constraints, applies only the first move, and re-solves at the next step to correct disturbances and model mismatch.
- Industrial success stems from systematically handling multivariable coupling, hard constraints, dead times, and inverse responses—while practical deployment depends heavily on linear step-response/impulse-response identification quality and ongoing model maintenance.
