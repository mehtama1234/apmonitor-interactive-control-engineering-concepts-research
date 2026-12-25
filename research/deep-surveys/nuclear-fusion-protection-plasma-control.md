# Gain-Scheduled Split-Range Loops and Hard Protection Envelopes Stabilize Asymmetric Nuclear and Fusion Plants

- **Slug:** `nuclear-fusion-protection-plasma-control`
- **Wave:** Wave 4 (Theme 14 of 16)
- **Fundamental Limit:** `boundary_constraint`
- **review_status:** `draft_awaiting_meaning_review`
- **claims_allowed:** `false`
- **Primary Course Sources:**
  - `raw-material/auto-ingested/v18-nuclear-fusion.md` (Volume 18: Control of Nuclear and Fusion Systems — PWR Rod Control inherent negative temperature feedback, PWR Pressurizer 9x asymmetric spray/heater split-range, Tokamak plasma control)
- **Pinned Frontier Sources:**
  - `raw-material/frontier-sources/degrave-2022-tokamak-plasma-rl.md` (Degrave et al. 2022 DeepMind/EPFL magnetic control of tokamak plasmas on TCV)
  - `raw-material/frontier-sources/ames-2019-control-barrier-functions.md` (Ames et al. 2019 Control Barrier Functions for safety-set invariance)
  - `raw-material/frontier-sources/astrom-2000-control-performance-limitations.md` (Åström 2000 unstable-pole & actuator saturation limits)

---

**Why does a symmetric PID loop cycle violently when a pressurizer spray is 9x stronger than its heaters, and why must even learned fusion coil policies sit inside hard protection envelopes?**

## 1. Physics That Helps (PWR) vs. Physics That Bites (Tokamak & Asymmetric Pressurizer)

Volume 18 (`raw-material/auto-ingested/v18-nuclear-fusion.md`) contrasts two extremes of nuclear and fusion control inside non-negotiable **`boundary_constraint`** envelopes:

1. **Pressurized Water Reactor (PWR) Inherent Feedback:** When steam demand rises, primary coolant cools slightly and becomes denser, moderating neutrons more effectively. Because a PWR is engineered with a **negative moderator temperature coefficient**, core fission power rises *automatically* to follow steam demand even before control rods move! Control rods then trim average temperature and axial flux offset via velocity-limited stepping actuators.
2. **PWR Pressurizer Asymmetric Split-Range Control:** Holding primary loop pressure inside a tight safety band uses two radically asymmetric actuators on one controller output: electric **heaters** boil water slowly to raise pressure, whereas a cold-water **spray valve** condenses steam roughly **9x faster** to drop pressure. Using a single symmetric PID gain across both halves causes either sluggish under-pressurization recovery (if tuned for the fast spray) or violent pressure cycling/hunting when the spray opens (if tuned for the slow heaters). **Gain-scheduled split-range control** scales controller gain down by ~9x on the spray side and introduces a calm deadband at the handoff.
3. **Tokamak Magnetic Plasma Control:** In contrast to a self-stabilizing PWR, an elongated fusion plasma is **open-loop vertically unstable** on millisecond timescales and must be shaped across 10–20 coupled magnetic coils without touching the vessel wall or exceeding coil current/voltage limits.

## 2. Layered Safety: Learned/Optimal Control Inside Hard Protection Envelopes

In *Nature* (2022, `raw-material/frontier-sources/degrave-2022-tokamak-plasma-rl.md`), DeepMind and EPFL demonstrated that a deep RL policy trained in a high-fidelity physics simulator can command all magnetic coils on the real TCV tokamak to hold conventional, negative-triangularity, snowflake, and two-plasma "droplet" shapes. Crucially, the learned policy operates underneath hard physical coil limits and protection interlocks—providing the same boundary guarantee as Control Barrier Function (CBF) safety filters (Ames et al. 2019) and defense-in-depth nuclear reactor protection systems.

## 3. Three-Lens Synthesis & Gap Diagnosis

- **Academia:** Connects asymmetric gain-scheduled split-range stability, unstable-pole minimum bandwidth (Åström 2000), and provable safety invariance (Ames et al. 2019 CBFs).
- **Industrial Lab:** Degrave et al. (2022) show sim-to-real RL slashes manual coil-controller engineering effort for exotic tokamak shapes while still depending on accurate physics simulators and hard protection layers.
- **Industry Production Reality:** Nuclear fission plants enforce strict defense-in-depth separation between normal regulatory control (rods, pressurizer split-range) and independent safety-grade SCRAM protection systems; asymmetric actuator gains are a recurring source of limit-cycle wear if split-range tuning is not gain-matched.
- **Gap Diagnosis:** Symmetric controller assumptions break cleanly when one actuator is 9x faster than its partner (pressurizer spray vs. heater), and even the most advanced learned plasma controller cannot substitute for deterministic physical protection envelopes.
