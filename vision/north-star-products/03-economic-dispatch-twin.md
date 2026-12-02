# North Star Product 03: Hybrid Economic Twin (EMPC + DeePC + MHE)

- **One-Line North Star:** *A dual-mode dynamic optimizer that replaces rigid steady-state setpoints with real-dollar, energy-aware receding-horizon planning—blending physics DAEs (GEKKO) with regularized data trajectories (DeePC) and Moving Horizon Estimation.*
- **Fundamental Limits Addressed:** `incentive_or_proxy_gap`, `feedback_or_delay`, `waiting_or_movement`
- **Grounded Themes:** Themes 5, 8, 13, 16 (Volumes 5, 8–9, 13, 17, 20)
- **Key SOTA Papers:** Beal, Hill, Martin & Hedengren (2018, GEKKO), Ellis, Durand & Christofides (2014/2016, Economic MPC + rate limits), Coulson, Lygeros & Dörfler (2019, DeePC), Qin & Badgwell (2003, Industrial MPC)

---

## 1. The Industry Pain Point
Traditional tracking MPC optimizes a proxy—holding fixed setpoints—which leaves 10%+ energy and arbitrage value unrealized under time-of-use tariffs and renewable swings. Meanwhile, pure steady-state arbitrage drains grid batteries empty before frequency trips, linear step-response MPC decays as plants foul, and Smith Predictors destabilize when flowrate shifts transport dead time.

## 2. Core SOTA Capabilities
1. **Physics + Data Hybrid Twin (`Layer A`):** Uses **GEKKO DAE + Moving Horizon Estimation (MHE)** when conservation balances are known and slow lab assays must be fused with fast sensors; falls back to **regularized DeePC** (Hankel-matrix trajectories) when first-principles models are unavailable and excitation is verified.
2. **Adaptive-Delay & Disturbance Observers (`Layer A`):** Scales transport dead time dynamically with throughput/belt speed (`lab05`: avoiding `+35%` mismatch oscillation) and estimates urban wind/load disturbances in flight.
3. **Rate-Constrained Economic MPC & Control Allocation (`Layer B`):**
   - Pre-cools thermal storage and pre-charges batteries during cheap hours (`lab08`: `-10.1%` daily electricity bill) while enforcing **SOC reserve bands** so sub-second frequency droop still arrests generator trips (`lab13`: `59.88 Hz`, `0` shortfall).
   - Enforces explicit move-suppression / rate-of-change limits (Ellis et al. 2016) to protect valves/compressors, plus **Stanley speed normalization** and **over-actuated control allocation** (`lab16`) for autonomous vehicles and drones.

## 3. Disproof / Success Metric
Demonstrated >8–10% energy/cost reduction over fixed-setpoint tracking in shadow/closed-loop trials with bounded actuator travel wear and zero reserve-shortfall trips.
