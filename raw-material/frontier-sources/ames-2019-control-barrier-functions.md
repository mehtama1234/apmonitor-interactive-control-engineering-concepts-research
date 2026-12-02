# Control Barrier Functions: Theory and Applications (Ames et al., 2019)

- **Lens:** Academia
- **Citation:** Ames, A. D., Coogan, S., Egerstedt, M., Notomista, G., Sreenath, K., & Tabuada, P. (2019). *Control Barrier Functions: Theory and Applications*. 18th European Control Conference (ECC). arXiv:1903.11199.
- **URL:** https://arxiv.org/abs/1903.11199
- **Inspection Scope:** `selected_sections_read` (verified abstract and Caltech/ECC overview)

## Verified Core Findings
- Control Barrier Functions (CBFs) formalize set invariance for safety-critical dynamical systems, guaranteeing that trajectories starting inside a safe set never cross the safety boundary.
- When paired with Control Lyapunov Functions (CLFs) inside a real-time quadratic program (CBF-QP), CBFs act as a minimal-intervention safety filter over any nominal or learned controller (including PID, MPC, or RL).
- Practical limits arise when actuator saturation prevents satisfying the barrier inequality simultaneously with performance objectives, requiring feasibility-aware constraint design.
