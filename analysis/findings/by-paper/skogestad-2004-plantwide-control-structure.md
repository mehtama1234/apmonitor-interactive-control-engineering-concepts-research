# Finding Card: Control Structure Design for Complete Chemical Plants

- **Citation:** Skogestad, S. (2004)
- **Lens:** `Academia`
- **Pinned Source:** [`raw-material/frontier-sources/skogestad-2004-plantwide-control-structure.md`](../../raw-material/frontier-sources/skogestad-2004-plantwide-control-structure.md)
- **Source URL:** https://skoge.folk.ntnu.no/publications/2004/control_structure_design_cce/cce04_skogestad.pdf
- **Source SHA-256:** `e39dd9e59fa30b1697a07dc1cf877a97760e6a47a9b7dc13ff449d570ebe3d24`
- **Fundamental Limits:** `waiting_or_movement`, `boundary_constraint`

## Verified Findings
- Separates plantwide design into Top-Down (economic objective, active constraints, self-optimizing variables, TPM) and Bottom-Up (inventory stabilization radiating away from TPM, regulatory pairing, supervisory MPC).
- Demonstrates that ad-hoc bottom-up loop pairing and uncontrolled recycle streams cause severe economic loss and plantwide recycle snowballs.
- Shows that controlling active constraints tightly shrinks backoff and unlocks direct throughput/margin without capital expenditure.

## Subthemes & Cross-Links
- **Subthemes:** Top-down economic DOF & active constraints, Self-optimizing controlled variables, Throughput Manipulator (TPM) placement, Bottom-up inventory & recycle pairing
- **Repo Themes:** [`feedforward-cascade-disturbance-structure`](../../mml/feedforward-cascade-disturbance-structure.md), [`multivariable-coupling-plantwide-control`](../../mml/multivariable-coupling-plantwide-control.md), [`oil-gas-refining-petrochemical-control`](../../mml/oil-gas-refining-petrochemical-control.md)
- **Zero-GPU Labs:** [`lab06_multivariable_coupling_plantwide_control.py`](../../labs/lab06_multivariable_coupling_plantwide_control.py), [`lab10_oil_gas_refining_petrochemical_control.py`](../../labs/lab10_oil_gas_refining_petrochemical_control.py)

## Where It Breaks / Gap Diagnosis
Steady-state structural analysis must be paired with dynamic RGA/simulation when fast disturbances or phase-switching units shift active constraint sets.

## Platform Visionary Product Implication
Defines the Plantwide Structure & TPM/Inventory Graph Analyzer across **Loop Doctor** and **Constraint-Edge Safety Shield**.
