"use client";

/**
 * Custom 2.5D Isometric Physical Diagrams — Coffee Cream Signal-Desk Theme.
 * Plain everyday words only: zero jargon, zero buzzwords, zero analogies.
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
    badge: "2.5D PHYSICAL VIEW · WATER TANK & PLANNED VALVE STEPS",
    leftBlock: { label: "INLET VALVE", sub: "Planned steps", tone: "rust" },
    centerBlock: { label: "WATER TANK", sub: "Response doubles", tone: "peach" },
    rightBlock: { label: "LEVEL GAUGE", sub: "True tank move", tone: "sand" },
    flowLabel: "Independent valve steps reveal how the tank truly responds",
    guardLabel: "Higher water level doubles both the tank gain and response time",
    caption: "Quiet closed-loop records gave the wrong sign (-0.40); planned valve steps recovered the true gain (+2.10 → +4.10).",
  },
  "practical-pid-anti-windup": {
    badge: "2.5D PHYSICAL VIEW · VALVE STOP & CONTROLLER MEMORY",
    leftBlock: { label: "MEMORY SUM", sub: "Stops at wall", tone: "sand" },
    centerBlock: { label: "VALVE STOP", sub: "Max 100% open", tone: "rust" },
    rightBlock: { label: "FLOW OUTPUT", sub: "78.7% less surge", tone: "peach" },
    flowLabel: "Controller memory stops piling up once the valve hits 100% open",
    guardLabel: "Valve closes right away when supply returns instead of unwinding debt",
    caption: "Unclamped memory piled up to 195.0 (22.24 surge); stopping memory at the wall held 84.3 (4.75 surge).",
  },
  "feedforward-cascade-disturbance-structure": {
    badge: "2.5D PHYSICAL VIEW · EARLY SENSOR & FAST INNER VALVE",
    leftBlock: { label: "INCOMING FLOW", sub: "Measured early", tone: "rust" },
    centerBlock: { label: "FAST VALVE", sub: "Cancels shock", tone: "peach" },
    rightBlock: { label: "MAIN VESSEL", sub: "95.0% less error", tone: "sand" },
    flowLabel: "Measuring the incoming shock early lets the valve move before the vessel feels it",
    guardLabel: "A fast inner valve loop cancels supply pressure swings on the spot",
    caption: "Waiting for vessel error suffered 10.76 total error; early measurement plus a fast inner loop cut it to 0.53 (95.0% less).",
  },
  "override-constraint-safety-control": {
    badge: "2.5D PHYSICAL VIEW · SAFETY TAKEOVER & PRESSURE CEILING",
    leftBlock: { label: "NORMAL LOOP", sub: "Drives valve now", tone: "sand" },
    centerBlock: { label: "SELECTOR", sub: "0.3s takeover", tone: "peach" },
    rightBlock: { label: "PRESSURE WALL", sub: "80.0 bar ceiling", tone: "rust" },
    flowLabel: "Pinning the waiting safety controller to the real valve position keeps it ready",
    guardLabel: "Safety controller takes over in 0.3 seconds instead of wasting 12.5 seconds",
    caption: "Without valve tracking, pressure hit 95.2 bar for 17.3s; with valve tracking, peak stayed at 76.0 bar (0.0s breach).",
  },
  "dead-time-slow-sensors-state-estimation": {
    badge: "2.5D PHYSICAL VIEW · LONG PIPE TRAVEL DELAY",
    leftBlock: { label: "VALVE MOVE", sub: "Enters pipe", tone: "sand" },
    centerBlock: { label: "LONG PIPE", sub: "Travel wait", tone: "rust" },
    rightBlock: { label: "OUTLET GAUGE", sub: "Sees move late", tone: "peach" },
    flowLabel: "Fluid takes time to travel the pipe before the outlet sensor sees any change",
    guardLabel: "A 35% delay error broke delay cancellation (83% surge); a slower delay-safe rule held 5%",
    caption: "Exact delay cancellation cut error 21.85 → 11.71, but a 35% delay error spiked surges to 83%; the slower rule held 5%.",
  },
  "multivariable-coupling-plantwide-control": {
    badge: "2.5D PHYSICAL VIEW · TWO LOOPS & RETURN PIPE",
    leftBlock: { label: "VALVE PAIRING", sub: "Matched paths", tone: "sand" },
    centerBlock: { label: "SHARED UNIT", sub: "Cross-effects", tone: "peach" },
    rightBlock: { label: "RETURN PIPE", sub: "+40.4% surge", tone: "rust" },
    flowLabel: "Pairing each valve with the output it affects most stops two loops from fighting",
    guardLabel: "Unmanaged return flow turns a +15% feed step into a +40.4% circulating surge",
    caption: "Wrong pairing drifted to 20.99 error; right pairing settled cleanly to 0.001.",
  },
  "nonlinear-stability-batch-run-to-run": {
    badge: "2.5D PHYSICAL VIEW · BATCH CHECK & SMALL RECIPE STEPS",
    leftBlock: { label: "LAST BATCH", sub: "Noisy check", tone: "sand" },
    centerBlock: { label: "WEIGHTED STEP", sub: "0.3 step weight", tone: "rust" },
    rightBlock: { label: "NEXT RECIPE", sub: "Error 3.85 → 0.55", tone: "peach" },
    flowLabel: "Small weighted updates follow slow wear without chasing single-batch noise",
    guardLabel: "Full one-step correction makes recipe swings 4× larger (0.51 vs 0.13) and worsens error",
    caption: "Weighted updates (0.3) cut batch drift error 3.85 → 0.55 with 4× calmer recipe moves.",
  },
  "mpc-economic-optimization-frontier": {
    badge: "2.5D PHYSICAL VIEW · COLD ROOM & HOURLY POWER PRICE",
    leftBlock: { label: "POWER PRICE", sub: "Cheap vs peak", tone: "peach" },
    centerBlock: { label: "COOLING PLAN", sub: "Pre-cools early", tone: "rust" },
    rightBlock: { label: "COLD ROOM", sub: "-20.5°C to -16.1°C", tone: "sand" },
    flowLabel: "Runs the cooler harder during cheap hours and coasts during expensive peak hours",
    guardLabel: "Hard temperature walls protect food quality while cutting daily power cost 10.1%",
    caption: "Price-aware cooling lowered daily electricity cost $7.75 → $6.97 (-10.1%) inside strict temperature walls.",
  },
  "exothermic-runaway-nonlinear-stabilization": {
    badge: "2.5D PHYSICAL VIEW · SELF-HEATING VESSEL & COOLING",
    leftBlock: { label: "COOLING FLOW", sub: "Removes heat", tone: "sand" },
    centerBlock: { label: "HOT VESSEL", sub: "Heat builds fast", tone: "rust" },
    rightBlock: { label: "SPEED LIMIT", sub: "Fast sensor", tone: "peach" },
    flowLabel: "Cooling must react stronger and faster than the chemical heat release grows",
    guardLabel: "A slow sensor (1.4s delay) lets heat run away (+50.8°C) even with a strong cooler",
    caption: "Weak cooling (0.35) or slow readings (1.4s) caused runaway; fast cooling (1.5, 0.1s) held 0.0°C.",
  },
  "oil-gas-refining-petrochemical-control": {
    badge: "2.5D PHYSICAL VIEW · FOUR HEATER PIPES & CRUST",
    leftBlock: { label: "FEED SPLIT", sub: "4 parallel pipes", tone: "sand" },
    centerBlock: { label: "CRUSTED PIPE", sub: "1050°C wall max", tone: "rust" },
    rightBlock: { label: "WALL BALANCE", sub: "+35.0% safe feed", tone: "peach" },
    flowLabel: "Shifts feed off the crusted pipe so all four metal walls stay safely below 1050°C",
    guardLabel: "Forcing equal outlet temperatures overheats the crusted wall (+52.8°C spread)",
    caption: "Balancing pipe wall heat cut wall spread 52.8°C → 14.5°C and recovered +35.0% safe feed.",
  },
  "mining-metals-sparse-assay-control": {
    badge: "2.5D PHYSICAL VIEW · FAST FUEL & SLOW BASE FUEL",
    leftBlock: { label: "FAST FUEL", sub: "Catches shocks", tone: "peach" },
    centerBlock: { label: "LOAD HANDOFF", sub: "Shifts to slow", tone: "rust" },
    rightBlock: { label: "SLOW FUEL", sub: "Carries base", tone: "sand" },
    flowLabel: "Fast fuel catches sudden upsets while slow fuel takes over steady heating load",
    guardLabel: "Fast-only stays stuck at its limit 36.5 hours; load handoff cuts that to 5.75 hours",
    caption: "Keeping fast fuel off its stops cut final error 8.0°C → 0.34°C and second-upset error 137 → 12.1.",
  },
  "semiconductor-virtual-metrology-r2r": {
    badge: "2.5D PHYSICAL VIEW · ETCH CHAMBER & WEAR TRACKING",
    leftBlock: { label: "CHAMBER WEAR", sub: "Steady ramp", tone: "peach" },
    centerBlock: { label: "DUAL TRACKER", sub: "Offset + speed", tone: "rust" },
    rightBlock: { label: "WAFER CHECK", sub: "Zero steady lag", tone: "sand" },
    flowLabel: "Tracking both offset and wear speed keeps the recipe centered as the chamber ages",
    guardLabel: "Direct physical wafer checks replace software estimates right after cleaning",
    caption: "Single-offset tracking lagged by +0.262; tracking offset and speed cut steady lag to -0.001.",
  },
  "grid-energy-storage-dispatch-control": {
    badge: "2.5D PHYSICAL VIEW · GRID POWER & EMERGENCY RESERVE",
    leftBlock: { label: "PRICE SPREAD", sub: "Peak selling", tone: "peach" },
    centerBlock: { label: "HARD RESERVE", sub: "Energy floor", tone: "rust" },
    rightBlock: { label: "GRID 60 Hz", sub: "Holds 59.88 Hz", tone: "sand" },
    flowLabel: "Locks a fixed energy reserve aside before selling surplus power at peak prices",
    guardLabel: "Selling down to empty drops frequency to 58.98 Hz and trips protective breakers",
    caption: "Holding a hard reserve traded $300 revenue to keep 0.0 MWh shortfall and hold 59.88 Hz.",
  },
  "nuclear-fusion-protection-plasma-control": {
    badge: "2.5D PHYSICAL VIEW · SLOW HEATERS VS FAST SPRAY",
    leftBlock: { label: "HEATERS", sub: "1× slow power", tone: "sand" },
    centerBlock: { label: "POWER MATCH", sub: "9:1 ratio scaled", tone: "peach" },
    rightBlock: { label: "COLD SPRAY", sub: "9× fast power", tone: "rust" },
    flowLabel: "Lowers controller strength whenever switching from slow heaters to 9× stronger spray",
    guardLabel: "One fixed gain bangs back and forth (9 reversals); matching the 9:1 ratio cuts it to 3",
    caption: "Matching the 9:1 physical power difference stops back-and-forth valve hammering and metal stress.",
  },
  "biological-human-sparse-safety-control": {
    badge: "2.5D PHYSICAL VIEW · ACTIVE INSULIN & SAFE FLOOR",
    leftBlock: { label: "SUGAR SENSOR", sub: "Delayed reading", tone: "sand" },
    centerBlock: { label: "ACTIVE DOSE", sub: "Counts prior shot", tone: "rust" },
    rightBlock: { label: "SAFE BAND", sub: "0 min too low", tone: "peach" },
    flowLabel: "Counts insulin already working in the body before adding another dose",
    guardLabel: "Ignoring earlier doses stacks insulin and causes 40 minutes of dangerously low sugar",
    caption: "Counting active insulin cut total dose 40.5 → 22.1 units and held minimum sugar at 96.4 mg/dL (0 min low).",
  },
  "motion-robotics-contact-allocation": {
    badge: "2.5D PHYSICAL VIEW · SPEED-SCALED STEERING",
    leftBlock: { label: "PATH OFFSET", sub: "Side distance", tone: "sand" },
    centerBlock: { label: "SPEED RULE", sub: "Smaller at speed", tone: "rust" },
    rightBlock: { label: "TIRE PATH", sub: "Calm at 25 m/s", tone: "peach" },
    flowLabel: "Divides steering angle by forward speed so highway corrections stay smooth",
    guardLabel: "Fixed steering swings 10.05 meters off path at 25 m/s; speed-scaled steering holds 0.00m",
    caption: "Scaling steering angle with speed keeps the vehicle centered across a 5× speed range (5 → 25 m/s).",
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
    badge: `2.5D PHYSICAL VIEW · ${limit.replaceAll("_", " ").toUpperCase()}`,
    leftBlock: { label: "MEASUREMENT", sub: "Sensor reading", tone: "sand" },
    centerBlock: { label: "CONTROLLER", sub: "Physical rule", tone: "rust" },
    rightBlock: { label: "MACHINE", sub: "Safe bounds", tone: "peach" },
    flowLabel: "Direct physical path from measurement through control move to machine",
    guardLabel: `Physical limit: ${limit.replaceAll("_", " ")}`,
    caption: `2.5D physical diagram for ${title}.`,
  };

  return (
    <figure className="sd-concept-fig" aria-label={`2.5D physical diagram for ${title}`}>
      <div className="sd-concept-fig__head">
        <small>{meta.badge}</small>
        <span>2.5D Physical View</span>
      </div>
      <svg
        viewBox="0 0 720 265"
        role="img"
        aria-label={`2.5D physical diagram of ${title}`}
        style={{ width: "100%", height: compact ? "200px" : "265px", display: "block" }}
      >
        <defs>
          <pattern id={`iso-grid-${slug}`} width="40" height="23.1" patternUnits="userSpaceOnUse">
            <path d="M 0 11.55 L 20 0 L 40 11.55 L 20 23.1 Z" fill="none" stroke="var(--line)" strokeWidth="0.9" />
          </pattern>
        </defs>

        <rect x="0" y="0" width="720" height="265" rx="8" fill="var(--paper)" stroke="var(--line-strong)" />
        <rect x="0" y="0" width="720" height="265" rx="8" fill={`url(#iso-grid-${slug})`} />

        <polygon points="360,224 66,140 360,56 654,140" fill="var(--sand)" fillOpacity="0.45" stroke="var(--line-strong)" strokeWidth="1" />

        {isoPrism(168, 166, 60, 60, 44, meta.leftBlock.tone)}
        <text x="168" y="96" textAnchor="middle" fill={toneFills(meta.leftBlock.tone).labelColor} fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
          {meta.leftBlock.label}
        </text>
        <text x="168" y="111" textAnchor="middle" fill="var(--muted)" fontSize="10" fontFamily="var(--font-body)">
          {meta.leftBlock.sub}
        </text>

        {isoPrism(360, 174, 70, 70, 64, meta.centerBlock.tone)}
        <text x="360" y="80" textAnchor="middle" fill={toneFills(meta.centerBlock.tone).labelColor} fontSize="11.5" fontWeight="700" fontFamily="var(--font-label)">
          {meta.centerBlock.label}
        </text>
        <text x="360" y="95" textAnchor="middle" fill="var(--ink)" fontSize="10" fontFamily="var(--font-body)">
          {meta.centerBlock.sub}
        </text>

        {isoPrism(552, 166, 60, 60, 50, meta.rightBlock.tone)}
        <text x="552" y="90" textAnchor="middle" fill={toneFills(meta.rightBlock.tone).labelColor} fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
          {meta.rightBlock.label}
        </text>
        <text x="552" y="105" textAnchor="middle" fill="var(--muted)" fontSize="10" fontFamily="var(--font-body)">
          {meta.rightBlock.sub}
        </text>

        <path d="M 218 124 C 254 114, 272 114, 302 120" fill="none" stroke="var(--rust)" strokeWidth="3" strokeLinecap="round" />
        <polygon points="304,120 295,115 296,125" fill="var(--rust)" />

        <path d="M 418 120 C 448 114, 466 114, 502 124" fill="none" stroke="var(--ink)" strokeWidth="2.8" strokeLinecap="round" />
        <polygon points="504,124 495,118 496,128" fill="var(--ink)" />

        <path
          d="M 552 178 C 470 218, 250 218, 168 178"
          fill="none"
          stroke="var(--rust)"
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        <polygon points="166,177 175,176 172,185" fill="var(--rust)" />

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
