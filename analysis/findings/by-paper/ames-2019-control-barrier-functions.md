# Finding Card: Control Barrier Functions: Theory and Applications

- **Citation:** Ames, A. D., Coogan, S., Egerstedt, M., Notomista, G., Sreenath, K., & Tabuada, P. (2019)
- **Lens:** `Academia`
- **Pinned Source:** [`raw-material/frontier-sources/ames-2019-control-barrier-functions.md`](../../raw-material/frontier-sources/ames-2019-control-barrier-functions.md)
- **Source URL:** https://arxiv.org/abs/1903.11199
- **Source SHA-256:** `5a20ca273aca8d9dd17193d51a0ff7036a06412588701220601d55a58aefa143`
- **Fundamental Limits:** `boundary_constraint`

## Verified Findings
- Formalizes safety as forward invariance of a safe set `h(x) >= 0` enforced by a real-time quadratic program (CBF-QP).
- Acts as a minimal-intervention runtime shield around *any* nominal controller (PID, MPC, or learned RL policy), smoothly slowing approach near boundaries.
- Generalizes classical single-variable min/max override selectors to multivariable nonlinear systems.

## Subthemes & Cross-Links
- **Subthemes:** Forward set invariance, CBF-QP minimal-intervention safety filter, CLF-CBF unification, Actuator-saturation feasibility limits
- **Repo Themes:** [`override-constraint-safety-control`](../../mml/override-constraint-safety-control.md), [`exothermic-runaway-nonlinear-stabilization`](../../mml/exothermic-runaway-nonlinear-stabilization.md), [`nuclear-fusion-protection-plasma-control`](../../mml/nuclear-fusion-protection-plasma-control.md), [`biological-human-sparse-safety-control`](../../mml/biological-human-sparse-safety-control.md), [`motion-robotics-contact-allocation`](../../mml/motion-robotics-contact-allocation.md)
- **Zero-GPU Labs:** [`lab04_override_constraint_safety_control.py`](../../labs/lab04_override_constraint_safety_control.py), [`lab09_exothermic_runaway_nonlinear_stabilization.py`](../../labs/lab09_exothermic_runaway_nonlinear_stabilization.py), [`lab14_nuclear_fusion_protection_plasma_control.py`](../../labs/lab14_nuclear_fusion_protection_plasma_control.py), [`lab16_motion_robotics_contact_allocation.py`](../../labs/lab16_motion_robotics_contact_allocation.py)

## Where It Breaks / Gap Diagnosis
If actuator authority is exhausted or braking margin is too small relative to delay, the CBF-QP can become infeasible—requiring hardware trips and conservative margins.

## Platform Visionary Product Implication
Forms the runtime **Layer C Safety Shield** in **Constraint-Edge Safety Shield**, wrapping both classical and AI/RL controllers.
