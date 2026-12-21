"use client";

/**
 * Bespoke 2.5D Isometric Physical Equipment Diagrams — Coffee Cream Signal-Desk Theme.
 * Every one of the 16 course units renders its own topic-specific 2.5D physical machine.
 * Plain everyday words only: zero jargon, zero buzzwords, zero analogies.
 */

type SceneMeta = {
  badge: string;
  flowLabel: string;
  guardLabel: string;
  caption: string;
  machineTag: string;
};

const SCENE_BY_SLUG: Record<string, SceneMeta> = {
  "process-dynamics-system-identification": {
    badge: "2.5D PHYSICAL VIEW · WATER TANK & PLANNED VALVE STEPS",
    machineTag: "CYLINDRICAL WATER TANK",
    flowLabel: "Independent valve steps reveal how the tank responds on its own",
    guardLabel: "Higher water level doubles both the tank sensitivity and response time",
    caption: "Quiet automatic records gave the wrong sign (-0.40); planned valve steps recovered the true response (+2.10 → +4.10).",
  },
  "practical-pid-anti-windup": {
    badge: "2.5D PHYSICAL VIEW · VALVE STOP & CONTROLLER MEMORY",
    machineTag: "VALVE AT 100% MECHANICAL STOP",
    flowLabel: "Controller memory stops piling up once the valve hits 100% open",
    guardLabel: "Valve closes right away when supply returns instead of unwinding debt",
    caption: "Unclamped memory piled up to 195.0 (22.24 surge); stopping memory at the wall held 84.3 (4.75 surge).",
  },
  "feedforward-cascade-disturbance-structure": {
    badge: "2.5D PHYSICAL VIEW · EARLY SENSOR & FAST INNER VALVE",
    machineTag: "EARLY SENSOR + INNER VALVE + VESSEL",
    flowLabel: "Measuring the incoming shock early lets the valve move before the vessel feels it",
    guardLabel: "A fast inner valve loop cancels supply pressure swings on the spot",
    caption: "Waiting for vessel error suffered 10.76 total error; early measurement plus a fast inner loop cut it to 0.53 (95.0% less).",
  },
  "override-constraint-safety-control": {
    badge: "2.5D PHYSICAL VIEW · SAFETY TAKEOVER & PRESSURE CEILING",
    machineTag: "PRESSURE VESSEL + SELECTOR GATE",
    flowLabel: "Pinning the waiting safety controller to the real valve position keeps it ready",
    guardLabel: "Safety controller takes over in 0.3 seconds instead of wasting 12.5 seconds",
    caption: "Without valve tracking, pressure hit 95.2 bar for 17.3s; with valve tracking, peak stayed at 76.0 bar (0.0s breach).",
  },
  "dead-time-slow-sensors-state-estimation": {
    badge: "2.5D PHYSICAL VIEW · LONG PIPE TRAVEL DELAY",
    machineTag: "LONG TRANSPORT PIPE & FLUID SLUG",
    flowLabel: "Fluid takes time to travel the pipe before the outlet sensor sees any change",
    guardLabel: "A 35% delay error broke delay cancellation (83% surge); a slower delay-safe rule held 5%",
    caption: "Exact delay cancellation cut error 21.85 → 11.71, but a 35% delay error spiked surges to 83%; the slower rule held 5%.",
  },
  "multivariable-coupling-plantwide-control": {
    badge: "2.5D PHYSICAL VIEW · TWO LOOPS & RETURN PIPE",
    machineTag: "TWIN COUPLED COLUMNS + RETURN PIPE",
    flowLabel: "Pairing each valve with the output it affects most stops two loops from fighting",
    guardLabel: "Unmanaged return flow turns a +15% feed step into a +40.4% circulating surge",
    caption: "Wrong pairing drifted to 20.99 error; right pairing settled cleanly to 0.001.",
  },
  "nonlinear-stability-batch-run-to-run": {
    badge: "2.5D PHYSICAL VIEW · BATCH CHECK & SMALL RECIPE STEPS",
    machineTag: "BATCH TANK + WEIGHTED RECIPE STEP",
    flowLabel: "Small weighted updates follow slow wear without chasing single-batch noise",
    guardLabel: "Full one-step correction makes recipe swings 4× larger (0.51 vs 0.13) and worsens error",
    caption: "Weighted updates (0.3) cut batch drift error 3.85 → 0.55 with 4× calmer recipe moves.",
  },
  "mpc-economic-optimization-frontier": {
    badge: "2.5D PHYSICAL VIEW · COLD ROOM & HOURLY POWER PRICE",
    machineTag: "INSULATED COLD ROOM + HOURLY TARIFF",
    flowLabel: "Runs the cooler harder during cheap hours and coasts during expensive peak hours",
    guardLabel: "Hard temperature walls protect food quality while cutting daily power cost 10.1%",
    caption: "Price-aware cooling lowered daily electricity cost $7.75 → $6.97 (-10.1%) inside strict temperature walls.",
  },
  "exothermic-runaway-nonlinear-stabilization": {
    badge: "2.5D PHYSICAL VIEW · SELF-HEATING VESSEL & COOLING",
    machineTag: "JACKETED SELF-HEATING VESSEL",
    flowLabel: "Cooling must react stronger and faster than the chemical heat release grows",
    guardLabel: "A slow sensor (1.4s delay) lets heat run away (+50.8°C) even with a strong cooler",
    caption: "Weak cooling (0.35) or slow readings (1.4s) caused runaway; fast cooling (1.5, 0.1s) held 0.0°C.",
  },
  "oil-gas-refining-petrochemical-control": {
    badge: "2.5D PHYSICAL VIEW · FOUR HEATER PIPES & CRUST",
    machineTag: "FOUR-PASS FIRED HEATER FURNACE",
    flowLabel: "Shifts feed off the crusted pipe so all four metal walls stay safely below 1050°C",
    guardLabel: "Forcing equal outlet temperatures overheats the crusted wall (+52.8°C spread)",
    caption: "Balancing pipe wall heat cut wall spread 52.8°C → 14.5°C and recovered +35.0% safe feed.",
  },
  "mining-metals-sparse-assay-control": {
    badge: "2.5D PHYSICAL VIEW · FAST FUEL & SLOW BASE FUEL",
    machineTag: "BLAST FURNACE DUAL-FUEL SHAFT",
    flowLabel: "Fast fuel catches sudden upsets while slow fuel takes over steady heating load",
    guardLabel: "Fast-only stays stuck at its limit 36.5 hours; load handoff cuts that to 5.75 hours",
    caption: "Keeping fast fuel off its stops cut final error 8.0°C → 0.34°C and second-upset error 137 → 12.1.",
  },
  "semiconductor-virtual-metrology-r2r": {
    badge: "2.5D PHYSICAL VIEW · ETCH CHAMBER & WEAR TRACKING",
    machineTag: "ETCH CHAMBER + SILICON WAFER",
    flowLabel: "Tracking both offset and wear speed keeps the recipe centered as the chamber ages",
    guardLabel: "Direct physical wafer checks replace software estimates right after cleaning",
    caption: "Single-offset tracking lagged by +0.262; tracking offset and speed cut steady lag to -0.001.",
  },
  "grid-energy-storage-dispatch-control": {
    badge: "2.5D PHYSICAL VIEW · GRID POWER & EMERGENCY RESERVE",
    machineTag: "GRID STORAGE BANK + 25% RESERVE",
    flowLabel: "Locks a fixed energy reserve aside before selling surplus power at peak prices",
    guardLabel: "Selling down to empty drops frequency to 58.98 Hz and trips protective breakers",
    caption: "Holding a hard reserve traded $300 revenue to keep 0.0 MWh shortfall and hold 59.88 Hz.",
  },
  "nuclear-fusion-protection-plasma-control": {
    badge: "2.5D PHYSICAL VIEW · SLOW HEATERS VS FAST SPRAY",
    machineTag: "PRESSURIZER: 1× HEATERS VS 9× SPRAY",
    flowLabel: "Lowers controller strength whenever switching from slow heaters to 9× stronger spray",
    guardLabel: "One fixed gain bangs back and forth (9 reversals); matching the 9:1 ratio cuts it to 3",
    caption: "Matching the 9:1 physical power difference stops back-and-forth valve hammering and metal stress.",
  },
  "biological-human-sparse-safety-control": {
    badge: "2.5D PHYSICAL VIEW · ACTIVE INSULIN & SAFE FLOOR",
    machineTag: "INFUSION PUMP + ACTIVE DOSE CURVE",
    flowLabel: "Counts insulin already working in the body before adding another dose",
    guardLabel: "Ignoring earlier doses stacks insulin and causes 40 minutes of dangerously low sugar",
    caption: "Counting active insulin cut total dose 40.5 → 22.1 units and held minimum sugar at 96.4 mg/dL (0 min low).",
  },
  "motion-robotics-contact-allocation": {
    badge: "2.5D PHYSICAL VIEW · SPEED-SCALED STEERING",
    machineTag: "ISOMETRIC VEHICLE + CURVED LANE",
    flowLabel: "Divides steering angle by forward speed so highway corrections stay smooth",
    guardLabel: "Fixed steering swings 10.05 meters off path at 25 m/s; speed-scaled steering holds 0.00m",
    caption: "Scaling steering angle with speed keeps the vehicle centered across a 5× speed range (5 → 25 m/s).",
  },
};

function isoCylinder(cx: number, baseY: number, rx: number, ry: number, h: number, bodyFill: string, topFill: string, liquidFraction?: number) {
  const topY = baseY - h;
  const liqH = liquidFraction ? h * liquidFraction : 0;
  const liqY = baseY - liqH;
  return (
    <g>
      <ellipse cx={cx} cy={baseY + 5} rx={rx + 4} ry={ry + 2} fill="var(--ink)" fillOpacity="0.10" />
      <path
        d={`M ${cx - rx} ${topY} L ${cx - rx} ${baseY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${baseY} L ${cx + rx} ${topY} Z`}
        fill={bodyFill}
        stroke="var(--ink)"
        strokeWidth="1.4"
      />
      {liquidFraction ? (
        <>
          <path
            d={`M ${cx - rx + 2} ${liqY} L ${cx - rx + 2} ${baseY - 1} A ${rx - 2} ${ry - 1} 0 0 0 ${cx + rx - 2} ${baseY - 1} L ${cx + rx - 2} ${liqY} Z`}
            fill="var(--rust)"
            fillOpacity="0.35"
          />
          <ellipse cx={cx} cy={liqY} rx={rx - 2} ry={ry - 1} fill="var(--peach)" stroke="var(--rust)" strokeWidth="1.2" />
        </>
      ) : null}
      <ellipse cx={cx} cy={topY} rx={rx} ry={ry} fill={topFill} stroke="var(--ink)" strokeWidth="1.4" />
    </g>
  );
}

function isoBox(x: number, y: number, w: number, d: number, h: number, top: string, left: string, right: string) {
  const dx = w * 0.866;
  const dy = w * 0.5;
  const rx = d * 0.866;
  const ry = d * 0.5;
  const pF = [x, y];
  const pL = [x - dx, y - dy];
  const pR = [x + rx, y - ry];
  const pB = [x - dx + rx, y - dy - ry];
  const tF = [pF[0], pF[1] - h];
  const tL = [pL[0], pL[1] - h];
  const tR = [pR[0], pR[1] - h];
  const tB = [pB[0], pB[1] - h];
  const pts = (arr: number[][]) => arr.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return (
    <g>
      <polygon points={pts([[pF[0], pF[1] + 5], [pL[0], pL[1] + 5], [pB[0], pB[1] + 5], [pR[0], pR[1] + 5]])} fill="var(--ink)" fillOpacity="0.10" />
      <polygon points={pts([pL, pF, tF, tL])} fill={left} stroke="var(--ink)" strokeWidth="1.25" strokeLinejoin="round" />
      <polygon points={pts([pF, pR, tR, tF])} fill={right} stroke="var(--ink)" strokeWidth="1.25" strokeLinejoin="round" />
      <polygon points={pts([tL, tF, tR, tB])} fill={top} stroke="var(--ink)" strokeWidth="1.35" strokeLinejoin="round" />
    </g>
  );
}

function renderBespokeMachine(slug: string) {
  switch (slug) {
    case "process-dynamics-system-identification":
      return (
        <g>
          {/* Inlet step valve on left */}
          {isoBox(155, 162, 34, 34, 28, "var(--peach)", "var(--rust)", "var(--rust-dark, var(--rust))")}
          <text x="155" y="122" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">STEP VALVE</text>
          <path d="M 188 134 L 288 134" stroke="var(--rust)" strokeWidth="4" strokeLinecap="round" />
          {/* Cylindrical water tank with liquid */}
          {isoCylinder(360, 186, 56, 20, 96, "var(--sand)", "var(--paper)", 0.62)}
          <text x="360" y="76" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">WATER TANK (+2.10 → +4.10)</text>
          {/* Step-response chart panel on right */}
          <rect x="478" y="88" width="166" height="96" rx="6" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.4" />
          <path d="M 494 166 L 520 166 L 520 144 L 564 144 L 564 114 L 626 114" fill="none" stroke="var(--rust)" strokeWidth="2.6" />
          <text x="561" y="106" textAnchor="middle" fill="var(--ink)" fontSize="10" fontWeight="700" fontFamily="var(--font-label)">PLANNED STEPS</text>
          <text x="561" y="178" textAnchor="middle" fill="var(--muted)" fontSize="9.5" fontFamily="var(--font-body)">True slope recovered</text>
        </g>
      );

    case "practical-pid-anti-windup":
      return (
        <g>
          {/* Memory sum bar */}
          {isoBox(162, 174, 46, 46, 54, "var(--paper)", "var(--sand)", "var(--page)")}
          <text x="162" y="108" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">MEMORY CLAMP</text>
          {/* Valve body hitting vertical mechanical stop wall */}
          {isoCylinder(344, 178, 42, 15, 58, "var(--peach)", "var(--paper)")}
          <rect x="394" y="84" width="14" height="106" rx="3" fill="var(--rust)" stroke="var(--ink)" strokeWidth="1.4" />
          <text x="362" y="76" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">100% MECHANICAL STOP</text>
          <path d="M 206 142 L 298 142" stroke="var(--rust)" strokeWidth="3.2" />
          {/* Surge comparison card */}
          <rect x="458" y="92" width="188" height="90" rx="6" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.4" />
          <path d="M 474 158 Q 520 96 570 150 T 632 146" fill="none" stroke="var(--ink)" strokeWidth="2" strokeDasharray="4 3" />
          <path d="M 474 158 Q 520 132 570 144 L 632 144" fill="none" stroke="var(--rust)" strokeWidth="2.8" />
          <text x="552" y="108" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10" fontWeight="700" fontFamily="var(--font-label)">78.7% LESS SURGE</text>
        </g>
      );

    case "feedforward-cascade-disturbance-structure":
      return (
        <g>
          {/* Upstream shock sensor */}
          {isoBox(136, 170, 38, 38, 40, "var(--peach)", "var(--rust)", "var(--rust-dark, var(--rust))")}
          <text x="136" y="118" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">EARLY SENSOR</text>
          {/* Fast inner valve */}
          {isoCylinder(324, 174, 34, 13, 52, "var(--peach)", "var(--paper)")}
          <text x="324" y="108" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">FAST INNER VALVE</text>
          {/* Main vessel */}
          {isoCylinder(536, 184, 52, 18, 86, "var(--sand)", "var(--paper)", 0.55)}
          <text x="536" y="84" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">MAIN VESSEL (-95% ERR)</text>
          {/* Feedforward top arc */}
          <path d="M 136 106 Q 230 58 324 98" fill="none" stroke="var(--rust)" strokeWidth="3" />
          <path d="M 176 150 L 286 150" stroke="var(--ink)" strokeWidth="2.4" />
          <path d="M 362 150 L 480 150" stroke="var(--ink)" strokeWidth="2.4" />
        </g>
      );

    case "override-constraint-safety-control":
      return (
        <g>
          {isoBox(150, 174, 44, 44, 44, "var(--paper)", "var(--sand)", "var(--page)")}
          <text x="150" y="116" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">NORMAL LOOP</text>
          {/* Selector diamond gate */}
          <polygon points="354,96 408,142 354,188 300,142" fill="var(--peach)" stroke="var(--ink)" strokeWidth="1.6" />
          <text x="354" y="139" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">SELECTOR</text>
          <text x="354" y="153" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="9.5" fontWeight="700" fontFamily="var(--font-label)">0.3s HANDOFF</text>
          {/* Pressure cylinder with red ceiling */}
          {isoCylinder(552, 184, 48, 17, 84, "var(--sand)", "var(--paper)", 0.78)}
          <line x1="490" y1="106" x2="614" y2="106" stroke="var(--rust)" strokeWidth="2.4" strokeDasharray="5 3" />
          <text x="552" y="88" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">80.0 BAR CEILING</text>
          <path d="M 196 142 L 296 142" stroke="var(--ink)" strokeWidth="2.4" />
          <path d="M 412 142 L 498 142" stroke="var(--rust)" strokeWidth="3" />
        </g>
      );

    case "dead-time-slow-sensors-state-estimation":
      return (
        <g>
          {/* Long horizontal isometric pipe with traveling fluid slug */}
          <rect x="112" y="122" width="440" height="36" rx="18" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.6" />
          <rect x="260" y="126" width="110" height="28" rx="14" fill="var(--rust)" fillOpacity="0.65" stroke="var(--rust-dark, var(--rust))" strokeWidth="1.4" />
          <text x="315" y="144" textAnchor="middle" fill="var(--paper)" fontSize="10" fontWeight="700" fontFamily="var(--font-label)">TRAVELING FLUID</text>
          <circle cx="112" cy="140" r="18" fill="var(--peach)" stroke="var(--ink)" strokeWidth="1.5" />
          <text x="112" y="106" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">VALVE IN</text>
          <circle cx="578" cy="140" r="24" fill="var(--paper)" stroke="var(--rust)" strokeWidth="2" />
          <text x="578" y="144" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10" fontWeight="700" fontFamily="var(--font-label)">LATE</text>
          <text x="578" y="106" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">OUTLET GAUGE</text>
          <text x="332" y="182" textAnchor="middle" fill="var(--muted)" fontSize="10.5" fontFamily="var(--font-body)">Fluid must cross full pipe length before outlet gauge sees a move</text>
        </g>
      );

    case "multivariable-coupling-plantwide-control":
      return (
        <g>
          {/* Twin coupled columns */}
          {isoCylinder(230, 184, 38, 14, 86, "var(--sand)", "var(--paper)", 0.55)}
          <text x="230" y="84" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">UNIT A</text>
          {isoCylinder(440, 184, 38, 14, 86, "var(--peach)", "var(--paper)", 0.65)}
          <text x="440" y="84" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">UNIT B</text>
          {/* Crossed coupling arrows */}
          <path d="M 268 126 L 402 158" stroke="var(--rust)" strokeWidth="2.6" />
          <path d="M 268 158 L 402 126" stroke="var(--ink)" strokeWidth="2.2" strokeDasharray="4 3" />
          {/* Return recycle pipe looping around */}
          <path d="M 478 142 Q 596 142 596 184 Q 596 208 335 208 Q 112 208 112 150 L 188 150" fill="none" stroke="var(--rust)" strokeWidth="2.8" />
          <text x="578" y="128" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10" fontWeight="700" fontFamily="var(--font-label)">RETURN PIPE (+40.4%)</text>
        </g>
      );

    case "nonlinear-stability-batch-run-to-run":
      return (
        <g>
          {isoCylinder(176, 184, 44, 15, 78, "var(--sand)", "var(--paper)", 0.5)}
          <text x="176" y="92" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">BATCH VESSEL</text>
          {/* Noisy dots -> calm weighted curve */}
          <rect x="278" y="84" width="356" height="106" rx="6" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.4" />
          <polyline points="296,154 338,118 380,162 422,126 464,152 506,120 548,144 590,128 618,136" fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeDasharray="4 3" />
          <polyline points="296,148 338,142 380,145 422,140 464,141 506,138 548,139 590,137 618,137" fill="none" stroke="var(--rust)" strokeWidth="3" />
          <text x="456" y="102" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">0.3 WEIGHTED STEP: 4× CALMER RECIPE</text>
          <text x="456" y="180" textAnchor="middle" fill="var(--muted)" fontSize="9.5" fontFamily="var(--font-body)">Dashed: 100% noise chasing · Solid: smooth wear tracking</text>
        </g>
      );

    case "mpc-economic-optimization-frontier":
      return (
        <g>
          {/* Hourly tariff bars */}
          <rect x="96" y="144" width="32" height="44" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.2" />
          <rect x="134" y="144" width="32" height="44" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.2" />
          <rect x="172" y="94" width="32" height="94" fill="var(--rust)" stroke="var(--ink)" strokeWidth="1.2" />
          <rect x="210" y="94" width="32" height="94" fill="var(--rust)" stroke="var(--ink)" strokeWidth="1.2" />
          <text x="168" y="84" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">HOURLY POWER PRICE</text>
          <text x="130" y="202" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Cheap</text>
          <text x="206" y="202" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="9.5" fontWeight="700">Peak</text>
          {/* Insulated Cold Room 2.5D box */}
          {isoBox(486, 188, 92, 74, 72, "var(--paper)", "var(--sand)", "var(--peach)")}
          <text x="486" y="94" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">COLD ROOM (-20.5°C to -16.1°C)</text>
          <path d="M 252 142 L 386 142" stroke="var(--rust)" strokeWidth="3" />
        </g>
      );

    case "exothermic-runaway-nonlinear-stabilization":
      return (
        <g>
          {/* Jacketed reactor with hot core */}
          {isoCylinder(310, 188, 62, 22, 96, "var(--sand)", "var(--paper)")}
          {isoCylinder(310, 174, 34, 12, 66, "var(--rust)", "var(--peach)")}
          <text x="310" y="76" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">SELF-HEATING CORE + COOLING JACKET</text>
          {/* Fast cooling inflow */}
          <path d="M 118 148 L 244 148" stroke="var(--ink)" strokeWidth="3.2" />
          <text x="166" y="136" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">FAST COOLING</text>
          {/* Runaway vs stabilized chart */}
          <rect x="434" y="92" width="206" height="94" rx="6" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.4" />
          <path d="M 450 170 Q 510 166 560 102" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeDasharray="4 3" />
          <path d="M 450 170 L 624 170" fill="none" stroke="var(--rust)" strokeWidth="3" />
          <text x="537" y="110" textAnchor="middle" fill="var(--ink)" fontSize="10" fontWeight="700" fontFamily="var(--font-label)">SLOW SENSOR: +50.8°C RUNAWAY</text>
          <text x="537" y="162" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="9.5" fontWeight="700" fontFamily="var(--font-label)">FAST 0.1s SENSOR: 0.0°C</text>
        </g>
      );

    case "oil-gas-refining-petrochemical-control":
      return (
        <g>
          {/* Four parallel furnace heater pipes */}
          {[148, 250, 352, 454].map((x, idx) => (
            <g key={x}>
              <rect
                x={x}
                y="90"
                width="30"
                height="94"
                rx="6"
                fill={idx === 2 ? "var(--rust)" : "var(--sand)"}
                stroke="var(--ink)"
                strokeWidth="1.5"
              />
              <text x={x + 15} y="198" textAnchor="middle" fill="var(--ink)" fontSize="9.5" fontWeight="700" fontFamily="var(--font-label)">
                {idx === 2 ? "CRUSTED" : `PASS ${idx + 1}`}
              </text>
            </g>
          ))}
          <line x1="120" y1="88" x2="510" y2="88" stroke="var(--rust)" strokeWidth="2.4" strokeDasharray="5 3" />
          <text x="315" y="78" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">1050°C METAL WALL CEILING</text>
          <rect x="524" y="102" width="134" height="72" rx="6" fill="var(--peach)" stroke="var(--ink)" strokeWidth="1.4" />
          <text x="591" y="132" textAnchor="middle" fill="var(--ink)" fontSize="12" fontWeight="700" fontFamily="var(--font-label)">+35.0% FEED</text>
          <text x="591" y="152" textAnchor="middle" fill="var(--muted)" fontSize="9.5" fontFamily="var(--font-body)">Wall spread 52.8→14.5°C</text>
        </g>
      );

    case "mining-metals-sparse-assay-control":
      return (
        <g>
          {/* Blast furnace tapered shaft */}
          <polygon points="318,74 402,74 432,188 288,188" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.6" />
          <polygon points="300,152 420,152 428,186 292,186" fill="var(--rust)" fillOpacity="0.55" />
          <text x="360" y="132" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">FURNACE HEARTH</text>
          {/* Slow top coke conveyor */}
          <path d="M 116 90 L 310 90" stroke="var(--ink)" strokeWidth="3.5" />
          <text x="196" y="80" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">SLOW BASE COKE (HOURS)</text>
          {/* Fast side coal lance */}
          <path d="M 596 168 L 432 168" stroke="var(--rust)" strokeWidth="3.5" />
          <text x="536" y="156" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">FAST COAL LANCE</text>
          <text x="536" y="186" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Stuck time 36.5h → 5.75h</text>
        </g>
      );

    case "semiconductor-virtual-metrology-r2r":
      return (
        <g>
          {/* Isometric Etch Chamber with Silicon Wafer Disc */}
          {isoCylinder(244, 186, 76, 24, 72, "var(--sand)", "var(--paper)")}
          <ellipse cx="244" cy="126" rx="52" ry="16" fill="var(--rust)" stroke="var(--ink)" strokeWidth="1.4" />
          <text x="244" y="130" textAnchor="middle" fill="var(--paper)" fontSize="9.5" fontWeight="700" fontFamily="var(--font-label)">SILICON WAFER</text>
          <text x="244" y="92" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">ETCH CHAMBER</text>
          {/* Dual offset + slope tracker card */}
          <rect x="376" y="88" width="268" height="98" rx="6" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.4" />
          <line x1="394" y1="158" x2="626" y2="112" stroke="var(--ink)" strokeWidth="2" strokeDasharray="4 3" />
          <line x1="394" y1="142" x2="626" y2="142" stroke="var(--rust)" strokeWidth="3" />
          <text x="510" y="106" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">OFFSET + WEAR SLOPE TRACKER</text>
          <text x="510" y="176" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Mean lag cut +0.262 → -0.001</text>
        </g>
      );

    case "grid-energy-storage-dispatch-control":
      return (
        <g>
          {/* Grid storage bank with 25% locked reserve stripe */}
          <rect x="128" y="84" width="168" height="106" rx="8" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.6" />
          <rect x="134" y="112" width="156" height="44" fill="var(--sand)" />
          <rect x="134" y="158" width="156" height="28" fill="var(--rust)" />
          <text x="212" y="102" textAnchor="middle" fill="var(--ink)" fontSize="10" fontWeight="700" fontFamily="var(--font-label)">STORAGE BANK</text>
          <text x="212" y="138" textAnchor="middle" fill="var(--ink)" fontSize="9.5">Peak trading band</text>
          <text x="212" y="176" textAnchor="middle" fill="var(--paper)" fontSize="9.5" fontWeight="700" fontFamily="var(--font-label)">LOCKED 25% RESERVE</text>
          {/* 60 Hz Grid Wave */}
          <rect x="352" y="88" width="280" height="98" rx="6" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.4" />
          <path d="M 368 122 L 450 122 Q 492 126 530 174 L 616 174" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeDasharray="4 3" />
          <path d="M 368 122 L 450 122 Q 492 134 530 128 L 616 124" fill="none" stroke="var(--rust)" strokeWidth="3" />
          <text x="492" y="106" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">HOLDS 59.88 Hz (NO TRIP)</text>
          <text x="492" y="178" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Empty bank drops to 58.98 Hz</text>
        </g>
      );

    case "nuclear-fusion-protection-plasma-control":
      return (
        <g>
          {/* Vertical Nuclear Pressurizer Vessel */}
          {isoCylinder(360, 194, 58, 18, 114, "var(--sand)", "var(--paper)", 0.45)}
          {/* Top 9x cold spray nozzle */}
          <path d="M 360 80 L 342 110 M 360 80 L 360 112 M 360 80 L 378 110" stroke="var(--rust)" strokeWidth="2.6" />
          <text x="536" y="106" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">9× FAST COLD SPRAY</text>
          <path d="M 456 102 L 388 102" stroke="var(--rust)" strokeWidth="2.4" />
          {/* Bottom 1x electric heaters */}
          <path d="M 332 178 L 388 178" stroke="var(--ink)" strokeWidth="3.5" strokeDasharray="6 3" />
          <text x="176" y="178" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">1× SLOW HEATERS</text>
          <path d="M 244 176 L 318 176" stroke="var(--ink)" strokeWidth="2.4" />
          <text x="536" y="176" textAnchor="middle" fill="var(--muted)" fontSize="10">Matched 9:1 gain: 9 → 3 flips</text>
        </g>
      );

    case "biological-human-sparse-safety-control":
      return (
        <g>
          {/* Infusion Pump Box */}
          {isoBox(162, 174, 48, 42, 60, "var(--paper)", "var(--peach)", "var(--sand)")}
          <text x="162" y="100" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">INSULIN PUMP</text>
          {/* Active dose decay + safe blood sugar floor */}
          <rect x="268" y="84" width="374" height="106" rx="6" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.4" />
          <line x1="286" y1="164" x2="626" y2="164" stroke="var(--rust)" strokeWidth="2.2" strokeDasharray="5 3" />
          <path d="M 286 114 Q 390 116 456 180 Q 530 184 620 150" fill="none" stroke="var(--ink)" strokeWidth="2" strokeDasharray="4 3" />
          <path d="M 286 114 Q 390 124 470 144 Q 550 146 620 142" fill="none" stroke="var(--rust)" strokeWidth="3" />
          <text x="456" y="104" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">ACTIVE DOSE COUNTED: 0 MIN LOW SUGAR</text>
          <text x="456" y="178" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Safe floor held (96.4 vs 68.8 mg/dL)</text>
        </g>
      );

    case "motion-robotics-contact-allocation":
      return (
        <g>
          {/* Isometric curved highway lane */}
          <path d="M 74 188 Q 360 116 646 138" fill="none" stroke="var(--sand)" strokeWidth="52" strokeLinecap="round" />
          <path d="M 74 188 Q 360 116 646 138" fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeDasharray="8 6" />
          {/* Vehicle chassis */}
          {isoBox(290, 152, 46, 26, 20, "var(--peach)", "var(--rust)", "var(--rust-dark, var(--rust))")}
          {/* Calm speed-scaled path vs diverging fixed path */}
          <path d="M 318 142 Q 460 126 620 136" fill="none" stroke="var(--rust)" strokeWidth="3" />
          <path d="M 318 142 Q 450 86 600 186" fill="none" stroke="var(--ink)" strokeWidth="2" strokeDasharray="4 3" />
          <text x="488" y="96" textAnchor="middle" fill="var(--ink)" fontSize="10" fontWeight="700" fontFamily="var(--font-label)">FIXED STEERING: 10.05m SWING</text>
          <text x="498" y="164" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">SPEED-SCALED: 0.00m AT 25 m/s</text>
        </g>
      );

    default:
      return (
        <g>
          {isoBox(210, 174, 54, 54, 48, "var(--paper)", "var(--sand)", "var(--page)")}
          {isoBox(360, 178, 62, 62, 62, "var(--peach)", "var(--rust)", "var(--rust-dark, var(--rust))")}
          {isoBox(510, 174, 54, 54, 50, "var(--paper)", "var(--peach)", "var(--sand)")}
        </g>
      );
  }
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
    machineTag: "PHYSICAL MACHINE",
    flowLabel: "Direct physical path from measurement through control move to machine",
    guardLabel: `Physical limit: ${limit.replaceAll("_", " ")}`,
    caption: `2.5D physical diagram for ${title}.`,
  };

  return (
    <figure className="sd-concept-fig" aria-label={`2.5D physical diagram for ${title}`}>
      <div className="sd-concept-fig__head">
        <small>{meta.badge}</small>
        <span>{meta.machineTag}</span>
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

        <polygon points="360,222 54,140 360,54 666,140" fill="var(--sand)" fillOpacity="0.38" stroke="var(--line-strong)" strokeWidth="1" />

        {renderBespokeMachine(slug)}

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
