# North Star Product 02: Constraint-Edge Safety Shield

- **One-Line North Star:** *A deterministic runtime safety and active-constraint layer that lets refineries, reactors, fusion coils, medical pumps, and autonomous vehicles operate right on their profitable edge without crossing physical cliffs.*
- **Fundamental Limits Addressed:** `boundary_constraint`, `feedback_or_delay`, `sample_support`
- **Grounded Themes:** Themes 4, 9, 10, 14, 15 (Volumes 4, 7, 10–12, 18–20)
- **Key SOTA Papers:** Ames et al. (2019, Control Barrier Functions), Degrave et al. (2022, Tokamak RL under hard protection), Åström (2000, unstable-pole minimum bandwidth), Skogestad (2004, active-constraint backoff)

---

## 1. The Industry Pain Point
Plants make money at their limits (furnace Tube Metal Temperature, compressor surge margin, MPD wellbore pressure window, tokamak plasma elongation) and suffer catastrophic trips or injury beyond them. Yet legacy plants either leave huge safety backoffs on the table (e.g., equalizing furnace outlet gas instead of TMT headroom), suffer idle-override windup during emergency handoffs, hunt wildly across asymmetric actuators, or deploy learned/MPC policies with no provable runtime safety shield.

## 2. Core SOTA Capabilities
1. **Pole-Delay & Region-of-Attraction Screener (`Layer A`):** Flags open-loop unstable regimes (exothermic CSTRs, tokamaks, balancing robots) where detuning below the unstable pole causes runaway (`lab09`) and computes the `p*theta` feasibility margin.
2. **Active-Constraint Headroom Balancer (`Layer B`):** Replaces proxy equal-setpoint balancers with true limiting-wall balancing (`lab10`: `+35.0%` furnace feed throughput) and gain-scheduled asymmetric split-range scaling (`lab14`: `3x` fewer heater-spray reversals).
3. **Runtime Safety Shield (`Layer C`):**
   - **CBF-QP Minimal-Intervention Filter:** Wraps any nominal PID, MPC, or Deep RL policy (Degrave et al. 2022) to enforce forward invariance `h(x) >= 0`.
   - **External Reset Override Gate:** Eliminates idle-loop windup (`lab04`: `12.5s` → `0.3s` handoff, `0.0s` safety violation).
   - **Asymmetric / IOB Risk Barrier:** Counts pending absorbing doses and weights low-side clinical cliffs (`lab15`: `0 min` hypoglycemia vs `40 min`).

## 3. Disproof / Success Metric
Zero uncommanded boundary violations during simulated and shadow-mode upsets while shrinking required steady-state constraint backoff and allowing safe deployment of high-performance optimizers underneath.
