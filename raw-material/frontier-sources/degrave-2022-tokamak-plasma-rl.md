# Magnetic Control of Tokamak Plasmas Through Deep Reinforcement Learning (Degrave et al., 2022)

- **Lens:** Industrial Lab
- **Citation:** Degrave, J., Felici, F., Buchli, J., Neunert, M., Tracey, B., Carpanese, F., et al. (2022). *Magnetic Control of Tokamak Plasmas Through Deep Reinforcement Learning*. Nature, 602(7897), 414–419. doi:10.1038/s41586-021-04301-9.
- **URL:** https://pubmed.ncbi.nlm.nih.gov/35173339/
- **Inspection Scope:** `selected_sections_read` (verified PubMed abstract and follow-up WEST/TCV context)

## Verified Core Findings
- DeepMind and EPFL demonstrated an RL architecture that autonomously commands all magnetic control coils on the real TCV (Tokamak à Configuration Variable) fusion reactor while respecting physical and operational constraints.
- Achieved accurate tracking of plasma location, current, and diverse shapes—including elongated, negative triangularity, snowflake, and simultaneous two-plasma "droplets"—with markedly lower manual controller design effort per new shape.
- Relied on high-fidelity physics simulators for offline training with domain randomization and strict hardware protection interlocks on the real tokamak, highlighting that frontier learned control still depends on physics models and hard safety boundaries.
