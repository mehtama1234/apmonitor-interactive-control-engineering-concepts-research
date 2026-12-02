# North Star Product 04: Sparse-Metrology Drift Guardian

- **One-Line North Star:** *An inter-run and batch safety guardian for processes that run blind between late lab checks—eliminating linear drift lag, noise over-adjustment, and hidden reagent accumulation in semiconductor fabs, bioreactors, and batch plants.*
- **Fundamental Limits Addressed:** `information`, `sample_support`
- **Grounded Themes:** Themes 7, 12, 15 (Volumes 8, 14, 19)
- **Key SOTA Papers:** Moyne, Del Castillo & Hurwitz (2000/2018, Semiconductor Run-to-Run EWMA & Virtual Metrology), Beal et al. (2018, GEKKO estimation)

---

## 1. The Industry Pain Point
In semiconductor etch/CMP/lithography chambers, wafers are processed in seconds and measured an hour later; in specialty batch reactors, cold dosing can hold temperature flat while unreacted reagent piles up invisibly. Single-EWMA Run-to-Run controllers retain a permanent `delta / lambda` lag under linear chamber wear, aggressive `lambda=1.0` tuning doubles wafer-to-wafer noise, and un-gated Virtual Metrology (VM) models silently fail after chamber wet-cleans.

## 2. Core SOTA Capabilities
1. **Context-Thread Isolation & Confidence-Gated VM (`Layer A`):** Partitions drift memory cleanly by `tool + chamber + recipe + product` thread, bridges multi-wafer metrology queues with Virtual Metrology inferred from live RF/gas/optical traces, and automatically gates VM off when chamber traces leave calibration bounds (e.g., post wet-clean).
2. **Double-EWMA Predictor-Corrector (`Layer B`):** Tracks both current intercept offset and per-wafer drift slope (`lab12`: cuts linear-drift mean bias from `+0.262` to `-0.001` and lowers RMSE `0.370` → `0.276`), while tuned blending avoids `lambda=1.0` noise amplification (`lab07`: `3.9x` calmer recipe moves).
3. **Accumulation & Recipe Clamp Guard (`Layer C`):** Tracks estimated unreacted reagent inventory in semi-batch reactors (capping dosing rate, not just temperature) and enforces hard recipe bounds on every wafer update.

## 3. Disproof / Success Metric
Zero steady-state ramp lag under linear tool wear, lower wafer-to-wafer Cpk variance than single-EWMA, and automatic safe fallback to physical metrology whenever VM confidence drops post-maintenance.
