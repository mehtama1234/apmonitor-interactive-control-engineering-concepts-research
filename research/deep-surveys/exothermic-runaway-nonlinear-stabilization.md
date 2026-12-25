# Open-Loop Unstable Reactors Require Minimum Feedback Bandwidth Above the Runaway Pole

- **Slug:** `exothermic-runaway-nonlinear-stabilization`
- **Wave:** Wave 3 (Theme 9 of 16)
- **Fundamental Limit:** `feedback_or_delay`
- **review_status:** `draft_awaiting_meaning_review`
- **claims_allowed:** `false`
- **Primary Course Sources:**
  - `raw-material/auto-ingested/v07-nonlinear-stabilization.md` (Volume 7: Nonlinear Dynamics, Oscillations, and Stabilization — Exothermic Reactor ignition boundary, Inverted Pendulum, limit cycles)
  - `raw-material/extracted-volumes/v07-nonlinear-stabilization.txt` (Full 405-page Volume 7 PDF extraction)
  - `raw-material/auto-ingested/v12-petrochemicals-polymers.md` & `v13-chemical-plants.md`
- **Pinned Frontier Sources:**
  - `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md` (Åström 2000 minimum bandwidth requirement for open-loop unstable poles & delay/unstable-pole product bound)
  - `raw-material/frontier-sources/ames-2019-control-barrier-functions.md` (Ames et al. 2019 safety-set invariance)

---

**Why does slowing down controller gain stabilize a normal tank yet trigger thermal runaway on an exothermic reactor, and why does dead time create an uncontrollable cliff?**

## 1. Exponential Heat Generation vs. Linear Cooling (Ignition & Extinction)

In Volume 7 (`raw-material/auto-ingested/v07-nonlinear-stabilization.md`, `v07-nonlinear-stabilization.txt`), the flagship **Exothermic CSTR** demonstrates why plants with nonlinear positive feedback refuse to stay put without active control. Reaction heat release follows an Arrhenius S-curve that grows *exponentially* with temperature $T$:
$$Q_{\text{gen}}(T) = (-\Delta H_r)\,V\,k_0 e^{-E_a/(RT)}\,C_A(T)$$
while cooling-jacket heat removal grows only *linearly* with $T$:
$$Q_{\text{rem}}(T) = UA\,(T - T_j) + \rho c_p q\,(T - T_{\text{in}})$$

Where the two curves intersect three times, the cold lower state and hot upper state are open-loop stable, while the **middle steady state**—often the exact point of peak selectivity and safe yield—is **open-loop unstable** (positive growth rate $p > 0$). Any tiny positive temperature nudge raises heat generation faster than cooling can remove it, triggering thermal runaway; a tiny negative nudge quenches the reactor.

## 2. The Reversal of Safe Tuning: Minimum Bandwidth & The $p\theta$ Wall

For a stable plant, slowing a controller down is always safe. For an open-loop unstable plant (an exothermic CSTR at its middle steady state, an inverted pendulum, or a vertical-instability tokamak plasma), Åström (2000, `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md`) proves the exact opposite:
1. **Minimum Bandwidth Floor:** The closed-loop controller *must* react faster than the unstable pole ($\omega_c > p$). Detuning the gain too low lets runaway outpace feedback.
2. **Maximum Bandwidth Ceiling:** Dead time $\theta$ and sensor/valve lags impose an upper limit on safe bandwidth ($\omega_c < 1/\theta$).
3. **The Uncontrollable Cliff ($p \cdot \theta$ Limit):** When transport delay $\theta$ grows large relative to the runaway time constant $1/p$ (specifically as $p\theta$ approaches $O(1)$), the required minimum bandwidth exceeds the delay-allowed maximum bandwidth—no linear controller can stabilize the plant!

## 3. Three-Lens Synthesis & Gap Diagnosis

- **Academia:** Establishes sharp necessary conditions ($p\theta < 1$–$2$, minimum gain/bandwidth bounds, and Bode sensitivity amplification caused by RHP poles) plus Lyapunov/CBF regions of attraction under actuator saturation.
- **Industrial Lab:** Nonlinear MPC (GEKKO) and gain-scheduled cascade loops (fast inner jacket-temperature loop underneath outer reactor temperature) shrink effective actuator lag so the inner loop stays well inside the stabilizable window.
- **Industry Production Reality:** In petrochemical and polymer reactors (Vol 12–13), operators who detune a noisy reactor temperature loop to stop valve chatter can inadvertently drop closed-loop bandwidth below the unstable ignition pole—or hit cooling-valve saturation where the region of attraction collapses into runaway.
- **Gap Diagnosis:** Intuition built on stable tanks fails catastrophically on open-loop unstable plants: being "conservative and slow" is *destabilizing*, and shrinking measurement/jacket delay physically matters far more than exotic tuning formulas once $p\theta$ nears its wall.
