# Finding Card: Magnetic Control of Tokamak Plasmas Through Deep Reinforcement Learning

- **Citation:** Degrave, J., Felici, F., Buchli, J., et al. (2022)
- **Lens:** `Industrial Lab`
- **Pinned Source:** [`raw-material/frontier-sources/degrave-2022-tokamak-plasma-rl.md`](../../raw-material/frontier-sources/degrave-2022-tokamak-plasma-rl.md)
- **Source URL:** https://pubmed.ncbi.nlm.nih.gov/35173339/
- **Source SHA-256:** `044ae304d2fb8fd847c10a60e667b7f2128772bdf11a6d379ba6eb49f5377bf7`
- **Fundamental Limits:** `boundary_constraint`, `incentive_or_proxy_gap`

## Verified Findings
- Demonstrated autonomous Deep RL control of all magnetic coils on the real TCV tokamak across elongated, negative-triangularity, snowflake, and dual-droplet plasma shapes.
- Substantially reduced manual control-design engineering effort per new plasma configuration.
- Still relied critically on high-fidelity physics simulators for offline training and strict physical coil-current/safety protection envelopes on hardware.

## Subthemes & Cross-Links
- **Subthemes:** Sim-to-real Deep RL coil control, High-dimensional nonlinear plasma shaping, Domain randomization, Hardware protection interlocks
- **Repo Themes:** [`override-constraint-safety-control`](../../mml/override-constraint-safety-control.md), [`mpc-economic-optimization-frontier`](../../mml/mpc-economic-optimization-frontier.md), [`nuclear-fusion-protection-plasma-control`](../../mml/nuclear-fusion-protection-plasma-control.md)
- **Zero-GPU Labs:** [`lab04_override_constraint_safety_control.py`](../../labs/lab04_override_constraint_safety_control.py), [`lab14_nuclear_fusion_protection_plasma_control.py`](../../labs/lab14_nuclear_fusion_protection_plasma_control.py)

## Where It Breaks / Gap Diagnosis
Cannot be trained directly on physical hardware without simulator grounding, and cannot guarantee safety alone without deterministic hardware/CBF protection layers.

## Platform Visionary Product Implication
Validates the **3-Layer Control OS** thesis: even frontier RL policies in **Hybrid Economic Twin** must deploy inside **Constraint-Edge Safety Shield**.
