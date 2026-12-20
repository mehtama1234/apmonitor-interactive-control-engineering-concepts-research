"use client";

/**
 * Custom 2.5D Isometric Engineering Illustration Engine — Coffee Cream Signal-Desk Theme.
 * Uses native CSS custom properties (--paper, --sand, --peach, --rust, --ink, --espresso, --muted, --line)
 * so illustrations stay warm coffee-cream in research-light and adapt cleanly to research-dark and pitch.
 */

type SceneMeta = {
  badge: string;
  leftBlock: { label: string; sub: string; tone: "sand" | "peach" | "rust" };
  centerBlock: { label: string; sub: string; tone: "sand" | "peach" | "rust" };
  rightBlock: { label: string; sub: string; tone: "sand" | "peach" | "rust" };
  flowLabel: string;
  guardLabel: string;
  caption: string;
};

const SCENE_BY_SLUG: Record<string, SceneMeta> = {
  "process-dynamics-system-identification": {
    badge: "2.5D ISOMETRIC · GRAVITY TANK & STEP EXCITATION",
    leftBlock: { label: "INFLOW VALVE", sub: "Planned steps u(t)", tone: "rust" },
    centerBlock: { label: "NONLINEAR TANK", sub: "Gain Kp scales √h", tone: "peach" },
    rightBlock: { label: "LEVEL SENSOR", sub: "Unconfounded y(t)", tone: "sand" },
    flowLabel: "Independent step moves break closed-loop feedback correlation",
    guardLabel: "Operating height h shifts both gain (2×) and time constant (2×)",
    caption: "Passive closed-loop logs invert the apparent sign (-0.40); planned multi-level steps recover true gain (+2.10 → +4.10).",
  },
  "practical-pid-anti-windup": {
    badge: "2.5D ISOMETRIC · CLAMPED VALVE & INTEGRATOR MEMORY",
    leftBlock: { label: "PID MEMORY", sub: "Back-calc clamped", tone: "sand" },
    centerBlock: { label: "VALVE STOP", sub: "Hard ceiling 100%", tone: "rust" },
    rightBlock: { label: "PROCESS PLANT", sub: "Overshoot -78.7%", tone: "peach" },
    flowLabel: "Tracking error stops winding up once actuator hits physical stop",
    guardLabel: "Anti-windup releases valve immediately when error reverses",
    caption: "Naive PID winds integrator to 195.0 (22.24 overshoot); clamped anti-windup holds 84.3 (4.75 overshoot).",
  },
  "feedforward-cascade-disturbance-structure": {
    badge: "2.5D ISOMETRIC · FEEDFORWARD + INNER CASCADE LOOP",
    leftBlock: { label: "UPSTREAM METER", sub: "Measures disturbance", tone: "rust" },
    centerBlock: { label: "INNER CASCADE", sub: "Fast flow loop", tone: "peach" },
    rightBlock: { label: "MAIN VESSEL", sub: "IAE cut 95.0%", tone: "sand" },
    flowLabel: "Feedforward acts before the disturbance wave reaches the main vessel",
    guardLabel: "Fast inner valve loop rejects supply pressure swings locally",
    caption: "Feedback-only suffers 10.76 IAE; feedforward + cascade cuts integrated error to 0.53 (95.0% reduction).",
  },
  "override-constraint-safety-control": {
    badge: "2.5D ISOMETRIC · HIGH-SELECT OVERRIDE & EXTERNAL RESET",
    leftBlock: { label: "FLOW LOOP", sub: "Tracks external u", tone: "sand" },
    centerBlock: { label: "MIN/MAX SELECT", sub: "0.3s bumpless grab", tone: "peach" },
    rightBlock: { label: "PRESSURE WALL", sub: "80.0 bar ceiling", tone: "rust" },
    flowLabel: "External reset feedback pins the inactive controller to actual valve position",
    guardLabel: "Safety override takes valve authority in 0.3s instead of 12.5s",
    caption: "Without external reset, pressure breaches 95.2 bar for 17.3s; with reset, peak stays at 76.0 bar (0.0s violation).",
  },
  "dead-time-slow-sensors-state-estimation": {
    badge: "2.5D ISOMETRIC · TRANSPORT PIPE & MODEL OBSERVER",
    leftBlock: { label: "ACTUATOR", sub: "Move enters pipe", tone: "sand" },
    centerBlock: { label: "DEAD-TIME PIPE", sub: "Blind delay θ sec", tone: "rust" },
    rightBlock: { label: "SMITH / SIMC", sub: "Delay-aware loop", tone: "peach" },
    flowLabel: "Internal model predicts undelayed response while real fluid travels",
    guardLabel: "35% delay mismatch destabilizes Smith predictor (83% overshoot) — SIMC stays calm",
    caption: "Exact Smith cuts IAE 21.85 → 11.71, but 35% mismatch spikes overshoot to 83%; delay-safe SIMC holds 5%.",
  },
  "multivariable-coupling-plantwide-control": {
    badge: "2.5D ISOMETRIC · 2×2 COUPLED UNIT & RECYCLE LOOP",
    leftBlock: { label: "RGA PAIRING", sub: "λ12 = +1.33 safe", tone: "sand" },
    centerBlock: { label: "COUPLED MATRIX", sub: "Cross-loop paths", tone: "peach" },
    rightBlock: { label: "RECYCLE STREAM", sub: "Snowball +40.4%", tone: "rust" },
    flowLabel: "Positive RGA pairing prevents two loops from fighting each other",
    guardLabel: "Recycle inventory control stops a +15% feed step from snowballing +40.4%",
    caption: "Negative-RGA pairing drifts to 20.99 final error; positive-RGA pairing settles cleanly to 0.001.",
  },
  "nonlinear-stability-batch-run-to-run": {
    badge: "2.5D ISOMETRIC · BATCH REACTOR & EWMA RUN-TO-RUN",
    leftBlock: { label: "BATCH N-1", sub: "End-of-run assay", tone: "sand" },
    centerBlock: { label: "EWMA FILTER", sub: "λ = 0.30 damped", tone: "rust" },
    rightBlock: { label: "BATCH N RECIPE", sub: "RMSE 3.85 → 0.55", tone: "peach" },
    flowLabel: "Exponentially weighted updates track slow drift without chasing single-batch noise",
    guardLabel: "Aggressive λ = 1.0 multiplies actuator wear 4× (0.51 vs 0.13) and worsens RMSE",
    caption: "Tuned EWMA (λ=0.3) cuts batch drift RMSE from 3.85 to 0.55 with 4× less recipe chatter than deadbeat control.",
  },
  "mpc-economic-optimization-frontier": {
    badge: "2.5D ISOMETRIC · THERMAL STORAGE & ECONOMIC MPC",
    leftBlock: { label: "TOU TARIFF", sub: "Peak vs off-peak", tone: "peach" },
    centerBlock: { label: "EMPC SOLVER", sub: "Pre-cools early", tone: "rust" },
    rightBlock: { label: "COLD VAULT", sub: "-20.5°C to -16.1°C", tone: "sand" },
    flowLabel: "Shifts chiller load into cheap off-peak hours using thermal mass as a battery",
    guardLabel: "Hard temperature box constraints prevent spoilage while cutting daily cost 10.1%",
    caption: "Economic MPC lowers daily energy cost $7.75 → $6.97 (-10.1%) while holding strict cold-storage bounds.",
  },
  "exothermic-runaway-nonlinear-stabilization": {
    badge: "2.5D ISOMETRIC · EXOTHERMIC CSTR & STABILITY WINDOW",
    leftBlock: { label: "COOLING JACKET", sub: "Finite heat sink", tone: "sand" },
    centerBlock: { label: "EXOTHERMIC CSTR", sub: "Unstable pole p=0.5", tone: "rust" },
    rightBlock: { label: "DELAY WINDOW", sub: "Must satisfy θ < 2/p", tone: "peach" },
    flowLabel: "Controller gain must be high enough to beat exponential heat generation",
    guardLabel: "Excess sensor delay (1.4s) triggers runaway (+50.8°C) even with sufficient gain",
    caption: "Too-slow gain (Kc=0.35) or long delay (1.4s) causes thermal runaway; fast cooling (Kc=1.5, θ=0.1s) stabilizes to 0.0.",
  },
  "oil-gas-refining-petrochemical-control": {
    badge: "2.5D ISOMETRIC · FIRED HEATER MULTI-PASS BALANCING",
    leftBlock: { label: "FEED SPLITTER", sub: "4 parallel passes", tone: "sand" },
    centerBlock: { label: "COKED TUBE", sub: "TMT wall 1050°C", tone: "rust" },
    rightBlock: { label: "TMT BALANCER", sub: "Throughput +35.0%", tone: "peach" },
    flowLabel: "Shifts feed off the fouled pass so all tubes approach the metallurgy ceiling together",
    guardLabel: "Equal-outlet-temperature control overheats the fouled pass (+52.8°C spread)",
    caption: "TMT-balanced pass control cuts tube temperature spread 52.8°C → 14.5°C and unlocks +35.0% safe feed throughput.",
  },
  "mining-metals-sparse-assay-control": {
    badge: "2.5D ISOMETRIC · DUAL-FUEL FURNACE MID-RANGING",
    leftBlock: { label: "FAST COAL", sub: "Quick trim, saturates", tone: "peach" },
    centerBlock: { label: "MID-RANGER", sub: "Handoff to coke", tone: "rust" },
    rightBlock: { label: "SLOW COKE", sub: "Deep thermal base", tone: "sand" },
    flowLabel: "Fast actuator handles sudden upsets while slow base actuator restores headroom",
    guardLabel: "Coal-only saturates 36.5 hrs; mid-ranging cuts saturation to 5.75 hrs & IAE 137 → 12.1",
    caption: "Mid-ranging preserves fast headroom for the second upset, cutting final temperature error 8.0°C → 0.34°C.",
  },
  "semiconductor-virtual-metrology-r2r": {
    badge: "2.5D ISOMETRIC · FAB CHAMBER & DOUBLE-EWMA R2R",
    leftBlock: { label: "CHAMBER DRIFT", sub: "Linear etch ramp", tone: "peach" },
    centerBlock: { label: "DOUBLE-EWMA", sub: "Tracks slope + bias", tone: "rust" },
    rightBlock: { label: "WAFER SPEC", sub: "Zero steady lag", tone: "sand" },
    flowLabel: "Second integrator estimates drift rate so recipe stays centered under tool aging",
    guardLabel: "Physical metrology gate overrides virtual metrology immediately after wet cleans",
    caption: "Single-EWMA lags a ramping tool by +0.262; Double-EWMA eliminates bias (-0.001) and lowers RMSE 0.37 → 0.28.",
  },
  "grid-energy-storage-dispatch-control": {
    badge: "2.5D ISOMETRIC · GRID BESS ARBITRAGE VS RESERVE",
    leftBlock: { label: "PRICE SIGNAL", sub: "Peak arbitrage", tone: "peach" },
    centerBlock: { label: "SOC RESERVE", sub: "Hard SoC floor", tone: "rust" },
    rightBlock: { label: "GRID 60 Hz", sub: "Nadir 59.88 Hz", tone: "sand" },
    flowLabel: "Reserves state-of-charge headroom for unexpected generator trips",
    guardLabel: "Arbitrage-only drains battery and trips under-frequency relay at 58.98 Hz",
    caption: "Buffered dispatch trades $300 revenue to guarantee 0.0 MWh shortfall and hold grid frequency at 59.88 Hz.",
  },
  "nuclear-fusion-protection-plasma-control": {
    badge: "2.5D ISOMETRIC · PRESSURIZER ASYMMETRIC GAIN SCHEDULE",
    leftBlock: { label: "HEATER BANK", sub: "1× slow authority", tone: "sand" },
    centerBlock: { label: "GAIN SCHEDULE", sub: "9:1 ratio matched", tone: "peach" },
    rightBlock: { label: "SPRAY VALVE", sub: "9× fast authority", tone: "rust" },
    flowLabel: "Scales controller gain down when switching from heaters to high-gain spray",
    guardLabel: "Symmetric PID bangs between spray and heater (9 reversals); gain schedule cuts to 3",
    caption: "Matching the 9:1 physical actuator asymmetry eliminates limit-cycle chatter and protects vessel thermal fatigue.",
  },
  "biological-human-sparse-safety-control": {
    badge: "2.5D ISOMETRIC · INSULIN-ON-BOARD SAFETY GUARD",
    leftBlock: { label: "CGM SENSOR", sub: "Delayed interstitial", tone: "sand" },
    centerBlock: { label: "IOB GUARD", sub: "Tracks active insulin", tone: "rust" },
    rightBlock: { label: "SAFE BAND", sub: "0 min hypoglycemia", tone: "peach" },
    flowLabel: "Accounts for already-injected insulin still absorbing before dosing more",
    guardLabel: "Naive dosing stacks insulin under 3.2× sensitivity (40 min hypoglycemia < 70 mg/dL)",
    caption: "IOB-aware guard cuts total insulin 40.5 → 22.1 units and holds minimum glucose at 96.4 mg/dL (0 min low).",
  },
  "motion-robotics-contact-allocation": {
    badge: "2.5D ISOMETRIC · SPEED-ADAPTIVE STANLEY STEERING",
    leftBlock: { label: "PATH ERROR", sub: "Cross-track + yaw", tone: "sand" },
    centerBlock: { label: "STANLEY LAW", sub: "atan(k·e / v)", tone: "rust" },
    rightBlock: { label: "TIRE CONTACT", sub: "Stable at 25 m/s", tone: "peach" },
    flowLabel: "Divides steering correction by speed so high-speed maneuvers stay smooth",
    guardLabel: "Fixed-gain steering diverges to 10.05m off-track at 25 m/s; Stanley holds 0.00m",
    caption: "Velocity-normalized geometry prevents lateral oscillation across a 5× speed envelope (5 m/s → 25 m/s).",
  },
};

function toneFills(tone: "sand" | "peach" | "rust") {
  if (tone === "rust") {
    return {
      top: "var(--peach)",
      left: "var(--rust)",
      right: "var(--rust-dark, var(--rust))",
      stroke: "var(--ink)",
      labelColor: "var(--rust-dark, var(--rust))",
    };
  }
  if (tone === "peach") {
    return {
      top: "var(--paper)",
      left: "var(--peach)",
      right: "var(--sand)",
      stroke: "var(--ink)",
      labelColor: "var(--ink)",
    };
  }
  return {
    top: "var(--paper)",
    left: "var(--sand)",
    right: "var(--page)",
    stroke: "var(--ink)",
    labelColor: "var(--ink)",
  };
}

function isoPrism(x: number, y: number, w: number, d: number, h: number, tone: "sand" | "peach" | "rust") {
  const f = toneFills(tone);
  const dx = w * 0.866;
  const dy = w * 0.5;
  const rx = d * 0.866;
  const ry = d * 0.5;

  const pFront = [x, y];
  const pLeft = [x - dx, y - dy];
  const pRight = [x + rx, y - ry];
  const pBack = [x - dx + rx, y - dy - ry];

  const tFront = [pFront[0], pFront[1] - h];
  const tLeft = [pLeft[0], pLeft[1] - h];
  const tRight = [pRight[0], pRight[1] - h];
  const tBack = [pBack[0], pBack[1] - h];

  const pts = (arr: number[][]) => arr.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

  return (
    <g>
      <polygon
        points={pts([
          [pFront[0], pFront[1] + 6],
          [pLeft[0], pLeft[1] + 6],
          [pBack[0], pBack[1] + 6],
          [pRight[0], pRight[1] + 6],
        ])}
        fill="var(--ink)"
        fillOpacity="0.10"
      />
      <polygon points={pts([pLeft, pFront, tFront, tLeft])} fill={f.left} stroke={f.stroke} strokeWidth="1.25" strokeLinejoin="round" />
      <polygon points={pts([pFront, pRight, tRight, tFront])} fill={f.right} stroke={f.stroke} strokeWidth="1.25" strokeLinejoin="round" />
      <polygon points={pts([tLeft, tFront, tRight, tBack])} fill={f.top} stroke={f.stroke} strokeWidth="1.4" strokeLinejoin="round" />
    </g>
  );
}

export function UnitIsometricIllustration({
  slug,
  title,
  limit,
  compact = false,
}: {
  slug: string;
  title: string;
  limit: string;
  compact?: boolean;
}) {
  const meta: SceneMeta = SCENE_BY_SLUG[slug] ?? {
    badge: `2.5D ISOMETRIC · ${limit.replaceAll("_", " ").toUpperCase()}`,
    leftBlock: { label: "INPUT / SENSOR", sub: "Measured signal", tone: "sand" },
    centerBlock: { label: "CONTROL LAW", sub: "First-principles", tone: "rust" },
    rightBlock: { label: "PHYSICAL PLANT", sub: "Bounded state", tone: "peach" },
    flowLabel: "Causal physical flow from measurement through control law to bounded plant",
    guardLabel: `Fundamental limit: ${limit.replaceAll("_", " ")}`,
    caption: `2.5D isometric architecture for ${title}.`,
  };

  return (
    <figure className="sd-concept-fig" aria-label={`2.5D isometric illustration for ${title}`}>
      <div className="sd-concept-fig__head">
        <small>{meta.badge}</small>
        <span>2.5D Physical Architecture</span>
      </div>
      <svg
        viewBox="0 0 720 265"
        role="img"
        aria-label={`2.5D isometric physical diagram of ${title}`}
        style={{ width: "100%", height: compact ? "200px" : "265px", display: "block" }}
      >
        <defs>
          <pattern id={`iso-grid-${slug}`} width="40" height="23.1" patternUnits="userSpaceOnUse">
            <path d="M 0 11.55 L 20 0 L 40 11.55 L 20 23.1 Z" fill="none" stroke="var(--line)" strokeWidth="0.9" />
          </pattern>
        </defs>

        <rect x="0" y="0" width="720" height="265" rx="8" fill="var(--paper)" stroke="var(--line-strong)" />
        <rect x="0" y="0" width="720" height="265" rx="8" fill={`url(#iso-grid-${slug})`} />

        {/* Warm Coffee-Cream Isometric Platform Plane */}
        <polygon points="360,224 66,140 360,56 654,140" fill="var(--sand)" fillOpacity="0.45" stroke="var(--line-strong)" strokeWidth="1" />

        {/* Left 2.5D Stage Prism */}
        {isoPrism(168, 166, 60, 60, 44, meta.leftBlock.tone)}
        <text x="168" y="96" textAnchor="middle" fill={toneFills(meta.leftBlock.tone).labelColor} fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
          {meta.leftBlock.label}
        </text>
        <text x="168" y="111" textAnchor="middle" fill="var(--muted)" fontSize="10" fontFamily="var(--font-body)">
          {meta.leftBlock.sub}
        </text>

        {/* Center 2.5D Core Mechanism Prism */}
        {isoPrism(360, 174, 70, 70, 64, meta.centerBlock.tone)}
        <text x="360" y="80" textAnchor="middle" fill={toneFills(meta.centerBlock.tone).labelColor} fontSize="11.5" fontWeight="700" fontFamily="var(--font-label)">
          {meta.centerBlock.label}
        </text>
        <text x="360" y="95" textAnchor="middle" fill="var(--ink)" fontSize="10" fontFamily="var(--font-body)">
          {meta.centerBlock.sub}
        </text>

        {/* Right 2.5D Plant / Safety Outcome Prism */}
        {isoPrism(552, 166, 60, 60, 50, meta.rightBlock.tone)}
        <text x="552" y="90" textAnchor="middle" fill={toneFills(meta.rightBlock.tone).labelColor} fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
          {meta.rightBlock.label}
        </text>
        <text x="552" y="105" textAnchor="middle" fill="var(--muted)" fontSize="10" fontFamily="var(--font-body)">
          {meta.rightBlock.sub}
        </text>

        {/* Elevated 2.5D Flow Pipes (Terracotta Rust & Espresso Ink) */}
        <path d="M 218 124 C 254 114, 272 114, 302 120" fill="none" stroke="var(--rust)" strokeWidth="3" strokeLinecap="round" />
        <polygon points="304,120 295,115 296,125" fill="var(--rust)" />

        <path d="M 418 120 C 448 114, 466 114, 502 124" fill="none" stroke="var(--ink)" strokeWidth="2.8" strokeLinecap="round" />
        <polygon points="504,124 495,118 496,128" fill="var(--ink)" />

        {/* Return feedback / guard arc */}
        <path
          d="M 552 178 C 470 218, 250 218, 168 178"
          fill="none"
          stroke="var(--rust)"
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        <polygon points="166,177 175,176 172,185" fill="var(--rust)" />

        {/* Callout pills */}
        <rect x="24" y="14" width="672" height="25" rx="5" fill="var(--page)" stroke="var(--line-strong)" />
        <text x="360" y="30" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10.8" fontWeight="600" fontFamily="var(--font-label)">
          → {meta.flowLabel}
        </text>

        <rect x="24" y="226" width="672" height="26" rx="5" fill="var(--page)" stroke="var(--line-strong)" />
        <text x="360" y="243" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontFamily="var(--font-body)">
          {meta.guardLabel}
        </text>
      </svg>
      <figcaption style={{ marginTop: "0.45rem", fontSize: "0.85rem", color: "var(--muted)" }}>
        {meta.caption}
      </figcaption>
    </figure>
  );
}
