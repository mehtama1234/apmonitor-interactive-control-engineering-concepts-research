"use client";

/**
 * Custom 2.5D Isometric Engineering Illustration Engine.
 * Renders topic-specific isometric physical plants (depth planes, shaded top/left/right faces,
 * directional flow paths, and callouts) keyed by course unit slug & fundamental limit.
 */

type SceneMeta = {
  badge: string;
  leftBlock: { label: string; sub: string; accent: string };
  centerBlock: { label: string; sub: string; accent: string };
  rightBlock: { label: string; sub: string; accent: string };
  flowLabel: string;
  guardLabel: string;
  caption: string;
};

const SCENE_BY_SLUG: Record<string, SceneMeta> = {
  "process-dynamics-system-identification": {
    badge: "2.5D ISOMETRIC · GRAVITY TANK & STEP EXCITATION",
    leftBlock: { label: "INFLOW VALVE", sub: "Planned steps u(t)", accent: "#5ce4bf" },
    centerBlock: { label: "NONLINEAR TANK", sub: "Gain Kp scales √h", accent: "#eda780" },
    rightBlock: { label: "LEVEL SENSOR", sub: "Unconfounded y(t)", accent: "#6eb6ff" },
    flowLabel: "Independent step moves break closed-loop feedback correlation",
    guardLabel: "Operating height h shifts both gain (2×) and time constant (2×)",
    caption: "Passive closed-loop logs invert the apparent sign (-0.40); planned multi-level steps recover true gain (+2.10 → +4.10).",
  },
  "practical-pid-anti-windup": {
    badge: "2.5D ISOMETRIC · CLAMPED VALVE & INTEGRATOR MEMORY",
    leftBlock: { label: "PID MEMORY", sub: "Back-calc clamped", accent: "#5ce4bf" },
    centerBlock: { label: "VALVE STOP", sub: "Hard ceiling 100%", accent: "#e86f68" },
    rightBlock: { label: "PROCESS PLANT", sub: "Overshoot -78.7%", accent: "#6eb6ff" },
    flowLabel: "Tracking error stops winding up once actuator hits physical stop",
    guardLabel: "Anti-windup releases valve immediately when error reverses",
    caption: "Naive PID winds integrator to 195.0 (22.24 overshoot); clamped anti-windup holds 84.3 (4.75 overshoot).",
  },
  "feedforward-cascade-disturbance-structure": {
    badge: "2.5D ISOMETRIC · FEEDFORWARD + INNER CASCADE LOOP",
    leftBlock: { label: "UPSTREAM METER", sub: "Measures disturbance", accent: "#5ce4bf" },
    centerBlock: { label: "INNER CASCADE", sub: "Fast flow loop", accent: "#eda780" },
    rightBlock: { label: "MAIN VESSEL", sub: "IAE cut 95.0%", accent: "#6eb6ff" },
    flowLabel: "Feedforward acts before the disturbance wave reaches the main vessel",
    guardLabel: "Fast inner valve loop rejects supply pressure swings locally",
    caption: "Feedback-only suffers 10.76 IAE; feedforward + cascade cuts integrated error to 0.53 (95.0% reduction).",
  },
  "override-constraint-safety-control": {
    badge: "2.5D ISOMETRIC · HIGH-SELECT OVERRIDE & EXTERNAL RESET",
    leftBlock: { label: "FLOW LOOP", sub: "Tracks external u", accent: "#6eb6ff" },
    centerBlock: { label: "MIN/MAX SELECT", sub: "0.3s bumpless grab", accent: "#5ce4bf" },
    rightBlock: { label: "PRESSURE WALL", sub: "80.0 bar ceiling", accent: "#e86f68" },
    flowLabel: "External reset feedback pins the inactive controller to actual valve position",
    guardLabel: "Safety override takes valve authority in 0.3s instead of 12.5s",
    caption: "Without external reset, pressure breaches 95.2 bar for 17.3s; with reset, peak stays at 76.0 bar (0.0s violation).",
  },
  "dead-time-slow-sensors-state-estimation": {
    badge: "2.5D ISOMETRIC · TRANSPORT PIPE & MODEL OBSERVER",
    leftBlock: { label: "ACTUATOR", sub: "Move enters pipe", accent: "#6eb6ff" },
    centerBlock: { label: "DEAD-TIME PIPE", sub: "Blind delay θ sec", accent: "#eda780" },
    rightBlock: { label: "SMITH / SIMC", sub: "Delay-aware loop", accent: "#5ce4bf" },
    flowLabel: "Internal model predicts undelayed response while real fluid travels",
    guardLabel: "35% delay mismatch destabilizes Smith predictor (83% overshoot) — SIMC stays calm",
    caption: "Exact Smith cuts IAE 21.85 → 11.71, but 35% mismatch spikes overshoot to 83%; delay-safe SIMC holds 5%.",
  },
  "multivariable-coupling-plantwide-control": {
    badge: "2.5D ISOMETRIC · 2×2 COUPLED UNIT & RECYCLE LOOP",
    leftBlock: { label: "RGA PAIRING", sub: "λ12 = +1.33 safe", accent: "#5ce4bf" },
    centerBlock: { label: "COUPLED MATRIX", sub: "Cross-loop paths", accent: "#eda780" },
    rightBlock: { label: "RECYCLE STREAM", sub: "Snowball +40.4%", accent: "#e86f68" },
    flowLabel: "Positive RGA pairing prevents two loops from fighting each other",
    guardLabel: "Recycle inventory control stops a +15% feed step from snowballing +40.4%",
    caption: "Negative-RGA pairing drifts to 20.99 final error; positive-RGA pairing settles cleanly to 0.001.",
  },
  "nonlinear-stability-batch-run-to-run": {
    badge: "2.5D ISOMETRIC · BATCH REACTOR & EWMA RUN-TO-RUN",
    leftBlock: { label: "BATCH N-1", sub: "End-of-run assay", accent: "#6eb6ff" },
    centerBlock: { label: "EWMA FILTER", sub: "λ = 0.30 damped", accent: "#5ce4bf" },
    rightBlock: { label: "BATCH N RECIPE", sub: "RMSE 3.85 → 0.55", accent: "#eda780" },
    flowLabel: "Exponentially weighted updates track slow drift without chasing single-batch noise",
    guardLabel: "Aggressive λ = 1.0 multiplies actuator wear 4× (0.51 vs 0.13) and worsens RMSE",
    caption: "Tuned EWMA (λ=0.3) cuts batch drift RMSE from 3.85 to 0.55 with 4× less recipe chatter than deadbeat control.",
  },
  "mpc-economic-optimization-frontier": {
    badge: "2.5D ISOMETRIC · THERMAL STORAGE & ECONOMIC MPC",
    leftBlock: { label: "TOU TARIFF", sub: "Peak vs off-peak", accent: "#eda780" },
    centerBlock: { label: "EMPC SOLVER", sub: "Pre-cools early", accent: "#5ce4bf" },
    rightBlock: { label: "COLD VAULT", sub: "-20.5°C to -16.1°C", accent: "#6eb6ff" },
    flowLabel: "Shifts chiller load into cheap off-peak hours using thermal mass as a battery",
    guardLabel: "Hard temperature box constraints prevent spoilage while cutting daily cost 10.1%",
    caption: "Economic MPC lowers daily energy cost $7.75 → $6.97 (-10.1%) while holding strict cold-storage bounds.",
  },
  "exothermic-runaway-nonlinear-stabilization": {
    badge: "2.5D ISOMETRIC · EXOTHERMIC CSTR & STABILITY WINDOW",
    leftBlock: { label: "COOLING JACKET", sub: "Finite heat sink", accent: "#6eb6ff" },
    centerBlock: { label: "EXOTHERMIC CSTR", sub: "Unstable pole p=0.5", accent: "#e86f68" },
    rightBlock: { label: "DELAY WINDOW", sub: "Must satisfy θ < 2/p", accent: "#5ce4bf" },
    flowLabel: "Controller gain must be high enough to beat exponential heat generation",
    guardLabel: "Excess sensor delay (1.4s) triggers runaway (+50.8°C) even with sufficient gain",
    caption: "Too-slow gain (Kc=0.35) or long delay (1.4s) causes thermal runaway; fast cooling (Kc=1.5, θ=0.1s) stabilizes to 0.0.",
  },
  "oil-gas-refining-petrochemical-control": {
    badge: "2.5D ISOMETRIC · FIRED HEATER MULTI-PASS BALANCING",
    leftBlock: { label: "FEED SPLITTER", sub: "4 parallel passes", accent: "#6eb6ff" },
    centerBlock: { label: "COKED TUBE", sub: "TMT wall 1050°C", accent: "#e86f68" },
    rightBlock: { label: "TMT BALANCER", sub: "Throughput +35.0%", accent: "#5ce4bf" },
    flowLabel: "Shifts feed off the fouled pass so all tubes approach the metallurgy ceiling together",
    guardLabel: "Equal-outlet-temperature control overheats the fouled pass (+52.8°C spread)",
    caption: "TMT-balanced pass control cuts tube temperature spread 52.8°C → 14.5°C and unlocks +35.0% safe feed throughput.",
  },
  "mining-metals-sparse-assay-control": {
    badge: "2.5D ISOMETRIC · DUAL-FUEL FURNACE MID-RANGING",
    leftBlock: { label: "FAST COAL", sub: "Quick trim, saturates", accent: "#eda780" },
    centerBlock: { label: "MID-RANGER", sub: "Handoff to coke", accent: "#5ce4bf" },
    rightBlock: { label: "SLOW COKE", sub: "Deep thermal base", accent: "#6eb6ff" },
    flowLabel: "Fast actuator handles sudden upsets while slow base actuator restores headroom",
    guardLabel: "Coal-only saturates 36.5 hrs; mid-ranging cuts saturation to 5.75 hrs & IAE 137 → 12.1",
    caption: "Mid-ranging preserves fast headroom for the second upset, cutting final temperature error 8.0°C → 0.34°C.",
  },
  "semiconductor-virtual-metrology-r2r": {
    badge: "2.5D ISOMETRIC · FAB CHAMBER & DOUBLE-EWMA R2R",
    leftBlock: { label: "CHAMBER DRIFT", sub: "Linear etch ramp", accent: "#eda780" },
    centerBlock: { label: "DOUBLE-EWMA", sub: "Tracks slope + bias", accent: "#5ce4bf" },
    rightBlock: { label: "WAFER SPEC", sub: "Zero steady lag", accent: "#6eb6ff" },
    flowLabel: "Second integrator estimates drift rate so recipe stays centered under tool aging",
    guardLabel: "Physical metrology gate overrides virtual metrology immediately after wet cleans",
    caption: "Single-EWMA lags a ramping tool by +0.262; Double-EWMA eliminates bias (-0.001) and lowers RMSE 0.37 → 0.28.",
  },
  "grid-energy-storage-dispatch-control": {
    badge: "2.5D ISOMETRIC · GRID BESS ARBITRAGE VS RESERVE",
    leftBlock: { label: "PRICE SIGNAL", sub: "Peak arbitrage", accent: "#eda780" },
    centerBlock: { label: "SOC RESERVE", sub: "Hard SoC floor", accent: "#5ce4bf" },
    rightBlock: { label: "GRID 60 Hz", sub: "Nadir 59.88 Hz", accent: "#6eb6ff" },
    flowLabel: "Reserves state-of-charge headroom for unexpected generator trips",
    guardLabel: "Arbitrage-only drains battery and trips under-frequency relay at 58.98 Hz",
    caption: "Buffered dispatch trades $300 revenue to guarantee 0.0 MWh shortfall and hold grid frequency at 59.88 Hz.",
  },
  "nuclear-fusion-protection-plasma-control": {
    badge: "2.5D ISOMETRIC · PRESSURIZER ASYMMETRIC GAIN SCHEDULE",
    leftBlock: { label: "HEATER BANK", sub: "1× slow authority", accent: "#6eb6ff" },
    centerBlock: { label: "GAIN SCHEDULE", sub: "9:1 ratio matched", accent: "#5ce4bf" },
    rightBlock: { label: "SPRAY VALVE", sub: "9× fast authority", accent: "#e86f68" },
    flowLabel: "Scales controller gain down when switching from heaters to high-gain spray",
    guardLabel: "Symmetric PID bangs between spray and heater (9 reversals); gain schedule cuts to 3",
    caption: "Matching the 9:1 physical actuator asymmetry eliminates limit-cycle chatter and protects vessel thermal fatigue.",
  },
  "biological-human-sparse-safety-control": {
    badge: "2.5D ISOMETRIC · INSULIN-ON-BOARD SAFETY GUARD",
    leftBlock: { label: "CGM SENSOR", sub: "Delayed interstitial", accent: "#6eb6ff" },
    centerBlock: { label: "IOB GUARD", sub: "Tracks active insulin", accent: "#5ce4bf" },
    rightBlock: { label: "SAFE BAND", sub: "0 min hypoglycemia", accent: "#e86f68" },
    flowLabel: "Accounts for already-injected insulin still absorbing before dosing more",
    guardLabel: "Naive dosing stacks insulin under 3.2× sensitivity (40 min hypoglycemia < 70 mg/dL)",
    caption: "IOB-aware guard cuts total insulin 40.5 → 22.1 units and holds minimum glucose at 96.4 mg/dL (0 min low).",
  },
  "motion-robotics-contact-allocation": {
    badge: "2.5D ISOMETRIC · SPEED-ADAPTIVE STANLEY STEERING",
    leftBlock: { label: "PATH ERROR", sub: "Cross-track + yaw", accent: "#6eb6ff" },
    centerBlock: { label: "STANLEY LAW", sub: "atan(k·e / v)", accent: "#5ce4bf" },
    rightBlock: { label: "TIRE CONTACT", sub: "Stable at 25 m/s", accent: "#eda780" },
    flowLabel: "Divides steering correction by speed so high-speed maneuvers stay smooth",
    guardLabel: "Fixed-gain steering diverges to 10.05m off-track at 25 m/s; Stanley holds 0.00m",
    caption: "Velocity-normalized geometry prevents lateral oscillation across a 5× speed envelope (5 m/s → 25 m/s).",
  },
};

function isoPrism(x: number, y: number, w: number, d: number, h: number, topFill: string, leftFill: string, rightFill: string, stroke: string) {
  // 2.5D isometric prism helper anchored at bottom-front vertex (x, y)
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
      {/* Ground shadow */}
      <polygon
        points={pts([
          [pFront[0], pFront[1] + 6],
          [pLeft[0], pLeft[1] + 6],
          [pBack[0], pBack[1] + 6],
          [pRight[0], pRight[1] + 6],
        ])}
        fill="rgba(0,0,0,0.35)"
      />
      {/* Left face */}
      <polygon points={pts([pLeft, pFront, tFront, tLeft])} fill={leftFill} stroke={stroke} strokeWidth="1.2" />
      {/* Right face */}
      <polygon points={pts([pFront, pRight, tRight, tFront])} fill={rightFill} stroke={stroke} strokeWidth="1.2" />
      {/* Top face */}
      <polygon points={pts([tLeft, tFront, tRight, tBack])} fill={topFill} stroke={stroke} strokeWidth="1.4" />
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
    leftBlock: { label: "INPUT / SENSOR", sub: "Measured signal", accent: "#6eb6ff" },
    centerBlock: { label: "CONTROL LAW", sub: "First-principles", accent: "#5ce4bf" },
    rightBlock: { label: "PHYSICAL PLANT", sub: "Bounded state", accent: "#eda780" },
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
          <linearGradient id={`bg-${slug}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0b171b" />
            <stop offset="100%" stopColor="#13262c" />
          </linearGradient>
          <pattern id={`iso-grid-${slug}`} width="40" height="23.1" patternUnits="userSpaceOnUse">
            <path d="M 0 11.55 L 20 0 L 40 11.55 L 20 23.1 Z" fill="none" stroke="rgba(92,228,191,0.06)" strokeWidth="0.8" />
          </pattern>
        </defs>

        <rect x="0" y="0" width="720" height="265" rx="8" fill={`url(#bg-${slug})`} stroke="#294248" />
        <rect x="0" y="0" width="720" height="265" rx="8" fill={`url(#iso-grid-${slug})`} />

        {/* Isometric platform floor plane */}
        <polygon points="360,224 66,140 360,56 654,140" fill="rgba(22,45,52,0.45)" stroke="#2c4950" strokeWidth="1" />

        {/* Left 2.5D Stage Prism */}
        {isoPrism(168, 166, 62, 62, 46, "#1f3c44", "#132930", "#18333b", meta.leftBlock.accent)}
        <text x="168" y="96" textAnchor="middle" fill={meta.leftBlock.accent} fontSize="11" fontWeight="700">
          {meta.leftBlock.label}
        </text>
        <text x="168" y="111" textAnchor="middle" fill="#d9e7ea" fontSize="10">
          {meta.leftBlock.sub}
        </text>

        {/* Center 2.5D Core Mechanism Prism (taller focal block) */}
        {isoPrism(360, 174, 72, 72, 66, "#234650", "#142c33", "#1b3a43", meta.centerBlock.accent)}
        <text x="360" y="80" textAnchor="middle" fill={meta.centerBlock.accent} fontSize="11.5" fontWeight="700">
          {meta.centerBlock.label}
        </text>
        <text x="360" y="95" textAnchor="middle" fill="#e6f2f4" fontSize="10">
          {meta.centerBlock.sub}
        </text>

        {/* Right 2.5D Plant / Safety Outcome Prism */}
        {isoPrism(552, 166, 62, 62, 52, "#1f3c44", "#132930", "#18333b", meta.rightBlock.accent)}
        <text x="552" y="90" textAnchor="middle" fill={meta.rightBlock.accent} fontSize="11" fontWeight="700">
          {meta.rightBlock.label}
        </text>
        <text x="552" y="105" textAnchor="middle" fill="#d9e7ea" fontSize="10">
          {meta.rightBlock.sub}
        </text>

        {/* Elevated 2.5D Flow Pipes */}
        <path d="M 218 124 C 254 114, 272 114, 302 120" fill="none" stroke="#5ce4bf" strokeWidth="3" />
        <polygon points="304,120 295,115 296,125" fill="#5ce4bf" />

        <path d="M 418 120 C 448 114, 466 114, 502 124" fill="none" stroke="#eda780" strokeWidth="3" />
        <polygon points="504,124 495,118 496,128" fill="#eda780" />

        {/* Return feedback / guard arc */}
        <path
          d="M 552 178 C 470 218, 250 218, 168 178"
          fill="none"
          stroke="#6eb6ff"
          strokeWidth="2"
          strokeDasharray="6 4"
        />
        <polygon points="166,177 175,176 172,185" fill="#6eb6ff" />

        {/* Callout pills */}
        <rect x="24" y="16" width="672" height="24" rx="5" fill="rgba(12,24,28,0.82)" stroke="#2c4449" />
        <text x="360" y="32" textAnchor="middle" fill="#5ce4bf" fontSize="10.8" fontWeight="600">
          → {meta.flowLabel}
        </text>

        <rect x="24" y="226" width="672" height="26" rx="5" fill="rgba(12,24,28,0.86)" stroke="#2c4449" />
        <text x="360" y="243" textAnchor="middle" fill="#d9e7ea" fontSize="10.5">
          {meta.guardLabel}
        </text>
      </svg>
      <figcaption style={{ marginTop: "0.45rem", fontSize: "0.85rem", color: "var(--muted)" }}>
        {meta.caption}
      </figcaption>
    </figure>
  );
}
