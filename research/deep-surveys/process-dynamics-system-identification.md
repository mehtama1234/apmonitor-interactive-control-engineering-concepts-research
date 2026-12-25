# Multi-Level Excitation Across Operating Regimes Beats Passive Historian Data in System Identification

- **Slug:** `process-dynamics-system-identification`
- **Wave:** Wave 1 (Theme 1 of 8)
- **Fundamental Limit:** `sample_support`
- **review_status:** `draft_awaiting_meaning_review`
- **claims_allowed:** `false`
- **Primary Course Sources:**
  - `raw-material/auto-ingested/v01-dynamics-modeling.md` (Volume 1: Process Dynamics, Modeling, and Identification — Gravity-Drained Tank, TCLab, Grid Frequency, Hydro Governor, Flash Steam, Spent Fuel Pool)
  - `raw-material/auto-ingested/series-topics-index.md` (237-chapter cross-industry index)
- **Pinned Frontier Sources:**
  - `raw-material/frontier-sources/skogestad-2003-simc-pid-tuning.md` (Skogestad 2003 half-rule model reduction)
  - `raw-material/frontier-sources/beal-hedengren-2018-gekko-optimization-suite.md` (Beal, Hill, Martin & Hedengren 2018 GEKKO DAE modeling & parameter estimation)
  - `raw-material/frontier-sources/coulson-lygeros-dorfler-2019-deepc.md` (Coulson, Lygeros & Dörfler 2019 DeePC & Willems' Fundamental Lemma)
  - `raw-material/frontier-sources/desborough-miller-starr-bauer-industrial-loop-health.md` (Starr, Petersen & Bauer 2016 ABB LPM across >600,000 loops)

---

**Why do passive closed-loop logs yield the wrong sign for process gain, and why does a model fit at one tank height fail at 4x that height?**

## 1. First-Principles Mechanics: Balances, Linearization & Moving Time Constants

Every physical plant obeys conservation laws—mass, energy, and momentum balances—of the form:
$$\frac{d(\text{accumulation})}{dt} = \text{in} - \text{out} + \text{generation} - \text{consumption}$$

In Volume 1 (`raw-material/auto-ingested/v01-dynamics-modeling.md`), the flagship **Gravity-Drained Tank** illustrates why a single linear model never tells the whole story. A tank of cross-sectional area $A$ draining through a bottom valve has outflow $q_{\text{out}} = c\sqrt{h}$, giving:
$$A \frac{dh}{dt} = q_{\text{in}} - c\sqrt{h}$$

Linearizing around an operating level $h_0$ yields a First-Order Plus Time Delay (FOPDT) local model with process gain $K_p$ and time constant $\tau_p$:
$$K_p(h_0) = \frac{2\sqrt{h_0}}{c}, \qquad \tau_p(h_0) = \frac{2A\sqrt{h_0}}{c}$$

Both the gain and the time constant grow with $\sqrt{h_0}$. A tank at 4x the height responds twice as slowly and moves twice as far per unit inlet flow change. Identifying the plant at a single low level produces a model that is systematically wrong at high throughput.

## 2. Model Reduction & Identification From Data

Real plants have dozens of minor thermal, valve, and sensor lags. Skogestad (2003, `raw-material/frontier-sources/skogestad-2003-simc-pid-tuning.md`) introduced the **half rule** to collapse high-order transfer functions into FOPDT or SOPDT models: the largest neglected time constant is split evenly, adding half to the dominant lag and half to the effective dead time $\theta$.

When first-principles parameters (heat-transfer coefficients, valve constants, fouled surface area) are unknown, engineers fit FOPDT or DAE models from input-output data. Here the **fundamental limit of `sample_support`** bites immediately:
1. **Quiet steady-state data is uninformative:** If the valve barely moves (or only moves because a feedback controller is fighting an unmeasured disturbance), the data matrix is rank-deficient or confounded—regressors cannot separate process gain from disturbance correlation.
2. **Persistence of excitation:** Both classical parametric identification and modern non-parametric Data-Enabled Predictive Control (DeePC; Coulson et al. 2019, `raw-material/frontier-sources/coulson-lygeros-dorfler-2019-deepc.md`) mathematically require persistently exciting input signals that span the plant's dynamic modes.
3. **Operating-regime coverage:** For nonlinear plants (gravity tanks, quadratic aerodynamic drag, exothermic reactors), excitation around one operating point gives zero sample support for how $K_p$ and $\tau_p$ shift elsewhere.

## 3. Three-Lens Synthesis & Gap Diagnosis

- **Academia:** Provides sharp identifiability conditions (Fisher information, persistence of excitation, Willems' Fundamental Lemma) and analytic reduction rules (Skogestad's half rule).
- **Industrial Lab:** Tools like **GEKKO** (Beal et al. 2018, `raw-material/frontier-sources/beal-hedengren-2018-gekko-optimization-suite.md`) blend first-principles DAE structure with nonlinear parameter estimation so far fewer data samples are needed than black-box neural networks.
- **Industry Production Reality:** Across >600,000 monitored industrial loops (Starr, Petersen & Bauer 2016, `raw-material/frontier-sources/desborough-miller-starr-bauer-industrial-loop-health.md`), fouling, catalyst decay, and valve wear continuously drift plant dynamics—yet operators resist invasive open-loop step tests because they risk off-spec product.
- **Gap Diagnosis:** Many teams try to train black-box or linear models on passive historian "dark data" collected under tight feedback, then blame the optimizer when the identified gain has the wrong sign or magnitude. Physics-informed structure plus small, multi-level PRBS/step excitation across regimes is the only reliable escape from insufficient sample support.
