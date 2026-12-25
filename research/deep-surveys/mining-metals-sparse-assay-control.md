# Mid-Ranging Fast and Slow Actuators Preserves Headroom Under Multi-Hour Lags and Sparse Assays

- **Slug:** `mining-metals-sparse-assay-control`
- **Wave:** Wave 3 (Theme 11 of 16)
- **Fundamental Limit:** `sample_support`
- **review_status:** `draft_awaiting_meaning_review`
- **claims_allowed:** `false`
- **Primary Course Sources:**
  - `raw-material/auto-ingested/v15-mining-minerals.md` (Volume 15: Mining & Mineral Processing — Three Feeders & One Belt Scale with speed-dependent delays; SAG Mill Impact-Zone Control)
  - `raw-material/auto-ingested/v16-iron-steel-metals.md` (Volume 16: Iron, Steel, and Metals Production — Iron Blast Furnace mid-ranging coal vs. 5-hour coke on a sampled hearth; Hydrogen Direct Reduction Shaft Furnace 6-hour lag)
- **Pinned Frontier Sources:**
  - `raw-material/frontier-sources/beal-hedengren-2018-gekko-optimization-suite.md` (Beal et al. 2018 MHE & dynamic optimization)
  - `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md` (Åström 2000 delay & uncertainty limits)
  - `raw-material/frontier-sources/desborough-miller-starr-bauer-industrial-loop-health.md` (ABB LPM on industrial mineral/metals loops)

---

**Why does using a fast coal actuator alone leave a blast furnace defenseless once it hits its stop, and how does mid-ranging with slow coke restore control range under sparse assays?**

## 1. Variable Feed, Multi-Hour Lags & Single-Point Measurements

Heavy mineral and metals processing (Volumes 15–16, `v15-mining-minerals.md` & `v16-iron-steel-metals.md`) combines the harshest measurement and timescale constraints in control engineering:

1. **Three Feeders, One Belt Scale (Vol 15):** Three ore feeders drop material onto a single conveyor belt at different upstream distances, weighed by one downstream belt scale. Each feeder has a distinct, **belt-speed-dependent transport delay** ($\theta_i = L_i / v_{\text{belt}}$), and the scale measures only the *combined sum*—leaving individual feeder ratios unobservable from the scale alone unless feeder speeds and belt velocity are modeled together.
2. **SAG Mill Impact-Zone Control (Vol 15):** Ore hardness shifts hour by hour. A Semi-Autogenous Grinding (SAG) mill achieves peak breakage when steel balls strike the toe of the ore charge, yet the true impact zone cannot be seen inside the tumbling drum—controllers must infer charge level from bearing pressure, power draw, and acoustic sensors while respecting a moving mill-overload boundary.
3. **Blast Furnace & Hydrogen Shaft Furnace Mid-Ranging (Vol 16):** An iron blast furnace hearth temperature is dipped only *once per cast*, yet it has two fuel actuators on radically different timescales: **pulverized coal injection (PCI)** responds within ~1 hour (fast, limited range), while **top-charged coke** takes ~5 hours to descend through the burden (slow, wide range). Similarly, a hydrogen direct-reduction shaft furnace product leaves ~6 hours after its reducing gas.

## 2. Mid-Ranging Control & Multi-Rate State Fusion

**Mid-ranging control** solves the two-actuator timescale split cleanly:
- The **fast, limited actuator** (coal injection in a blast furnace, or pull rate in crystal growth) absorbs short-term hearth/temperature disturbances immediately.
- A slow **valve-position (mid-ranging) controller** adjusts the **slow, wide-range actuator** (top coke burden) to drive the fast actuator smoothly back toward the middle of its operating range—preserving headroom for the next sudden ore or burden swing.

Meanwhile, sparse casts and variable ore hardness hit the **`sample_support`** limit: fitting empirical soft sensors on last month's ore grade fails when a new mine seam arrives, requiring physics-based mass/energy balances updated by every lab assay or cast dip.

## 3. Three-Lens Synthesis & Gap Diagnosis

- **Academia:** Establishes mid-ranging (habituating) control structure, moving horizon estimation (MHE), and variable-delay transport modeling.
- **Industrial Lab:** GEKKO/APMonitor dynamic MHE and mineral-processing APC platforms fuse fast indirect measurements (mill acoustics, furnace off-gas analysis) with sparse delayed assays under conservation bounds.
- **Industry Production Reality:** In mines and steelworks, raw ore composition changes continuously while harsh environments foul or destroy in-situ probes; controllers tuned for one ore hardness overload SAG mills or chill blast furnace hearths when operators leave slow/fast actuators uncoordinated.
- **Gap Diagnosis:** Without mid-ranging coordination, the fast coal actuator saturates and leaves the furnace defenseless for 5 hours while waiting on coke; without speed-adapted delay models and balance-anchored soft sensors, sparse assays lack the sample support to track shifting ore regimes.
