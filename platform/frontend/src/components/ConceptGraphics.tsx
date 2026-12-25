"use client";

/**
 * Handcrafted First-Principles Communication Graphics & Custom Icons.
 * Strict Palette: Coffee Cream (--page, --paper, --sand) + Espresso (--ink, --muted),
 * with occasional Rust (--rust) reserved for one focal highlight per graphic.
 * Plain everyday words only: zero jargon, zero clichés, zero analogies.
 */

export function StartupDomainIcon({ area, size = 28 }: { area: "plant" | "safety" | "grid" | "fab"; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label={`${area} domain icon`} style={{ flexShrink: 0 }}>
      <rect x="1.5" y="1.5" width="29" height="29" rx="6" fill="var(--page)" stroke="var(--ink)" strokeWidth="1.4" />
      {area === "plant" && (
        <>
          <line x1="6" y1="18" x2="26" y2="18" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
          <polygon points="11,13 16,18 11,23" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="21,13 16,18 21,23" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.4" strokeLinejoin="round" />
          <line x1="16" y1="18" x2="16" y2="9" stroke="var(--ink)" strokeWidth="1.6" />
          <circle cx="16" cy="8.5" r="2.6" fill="var(--rust)" />
        </>
      )}
      {area === "safety" && (
        <>
          <path d="M 16 6 L 24 9.5 V 16.5 C 24 21 20.4 24.4 16 26 C 11.6 24.4 8 21 8 16.5 V 9.5 Z" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" />
          <line x1="11.5" y1="16" x2="20.5" y2="16" stroke="var(--rust)" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="16" cy="12" r="2" fill="var(--ink)" />
        </>
      )}
      {area === "grid" && (
        <>
          <rect x="8" y="8" width="16" height="17" rx="2.5" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.5" />
          <rect x="12.5" y="5.5" width="7" height="2.5" rx="1" fill="var(--ink)" />
          <rect x="10" y="19.5" width="12" height="3.5" fill="var(--rust)" />
          <path d="M 16.5 10.5 L 13.5 15 H 16.5 L 15 18.5" fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {area === "fab" && (
        <>
          <circle cx="16" cy="16" r="9" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.5" />
          <line x1="10" y1="13" x2="22" y2="13" stroke="var(--ink)" strokeWidth="1.1" />
          <line x1="10" y1="19" x2="22" y2="19" stroke="var(--ink)" strokeWidth="1.1" />
          <line x1="13" y1="10" x2="13" y2="22" stroke="var(--ink)" strokeWidth="1.1" />
          <line x1="19" y1="10" x2="19" y2="22" stroke="var(--ink)" strokeWidth="1.1" />
          <circle cx="19" cy="13" r="2.2" fill="var(--rust)" />
        </>
      )}
    </svg>
  );
}

export function ThreeStepLoopDiagram() {
  return (
    <figure className="sd-concept-fig" aria-label="Three-step automatic control loop diagram">
      <div className="sd-concept-fig__head">
        <small>HOW EVERY AUTOMATIC CONTROLLER WORKS</small>
        <span>Three repeating steps</span>
      </div>
      <svg viewBox="0 0 740 185" role="img" aria-label="Read, Compare, Move loop diagram" style={{ width: "100%", height: "auto", display: "block" }}>
        <rect x="0" y="0" width="740" height="185" rx="8" fill="var(--paper)" stroke="var(--line-strong)" />

        {/* Step 1: Read */}
        <rect x="34" y="34" width="188" height="92" rx="8" fill="var(--page)" stroke="var(--ink)" strokeWidth="1.5" />
        <circle cx="58" cy="58" r="11" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.3" />
        <text x="58" y="62" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-mono)">1</text>
        <text x="80" y="62" fill="var(--ink)" fontSize="13" fontWeight="700" fontFamily="var(--font-label)">READ</text>
        <text x="48" y="88" fill="var(--muted)" fontSize="11">Measure temperature,</text>
        <text x="48" y="106" fill="var(--muted)" fontSize="11">level, speed, or pressure.</text>

        {/* Arrow 1 -> 2 */}
        <line x1="222" y1="80" x2="266" y2="80" stroke="var(--ink)" strokeWidth="2" />
        <polygon points="270,80 261,75 261,85" fill="var(--ink)" />

        {/* Step 2: Compare (single rust accent) */}
        <rect x="274" y="34" width="192" height="92" rx="8" fill="var(--sand)" fillOpacity="0.55" stroke="var(--ink)" strokeWidth="1.6" />
        <circle cx="298" cy="58" r="11" fill="var(--rust)" />
        <text x="298" y="62" textAnchor="middle" fill="var(--paper)" fontSize="11" fontWeight="700" fontFamily="var(--font-mono)">2</text>
        <text x="320" y="62" fill="var(--ink)" fontSize="13" fontWeight="700" fontFamily="var(--font-label)">COMPARE</text>
        <text x="288" y="88" fill="var(--ink)" fontSize="11">Find the gap between</text>
        <text x="288" y="106" fill="var(--ink)" fontSize="11">measured value and target.</text>

        {/* Arrow 2 -> 3 */}
        <line x1="466" y1="80" x2="510" y2="80" stroke="var(--ink)" strokeWidth="2" />
        <polygon points="514,80 505,75 505,85" fill="var(--ink)" />

        {/* Step 3: Move */}
        <rect x="518" y="34" width="188" height="92" rx="8" fill="var(--page)" stroke="var(--ink)" strokeWidth="1.5" />
        <circle cx="542" cy="58" r="11" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.3" />
        <text x="542" y="62" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-mono)">3</text>
        <text x="564" y="62" fill="var(--ink)" fontSize="13" fontWeight="700" fontFamily="var(--font-label)">MOVE</text>
        <text x="532" y="88" fill="var(--muted)" fontSize="11">Adjust a valve, heater,</text>
        <text x="532" y="106" fill="var(--muted)" fontSize="11">pump, or steering wheel.</text>

        {/* Return loop path */}
        <path d="M 612 126 V 156 H 128 V 131" fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeDasharray="5 4" />
        <polygon points="128,126 123,135 133,135" fill="var(--ink)" />
        <text x="370" y="172" textAnchor="middle" fill="var(--muted)" fontSize="10.8" fontFamily="var(--font-body)">
          This loop repeats every second — failures happen whenever one of the six physical limits blocks a step.
        </text>
      </svg>
    </figure>
  );
}

export function FiveWhyChainDiagram() {
  const steps = [
    { n: "1", title: "What changed?", sub: "Exact valve, sensor, or rule" },
    { n: "2", title: "Physical cause", sub: "No empty result words" },
    { n: "3", title: "Physical limit", sub: "One of the six walls" },
    { n: "4", title: "What moves", sub: "Fluid, heat, force, or delay" },
    { n: "5", title: "Disproof test", sub: "What breaks the claim", accent: true },
  ];
  return (
    <figure className="sd-concept-fig" aria-label="Five plain why questions chain diagram">
      <div className="sd-concept-fig__head">
        <small>FIVE PLAIN WHY QUESTIONS</small>
        <span>How every explanation stays honest</span>
      </div>
      <svg viewBox="0 0 740 132" role="img" aria-label="Five-step plain why verification chain" style={{ width: "100%", height: "auto", display: "block" }}>
        <rect x="0" y="0" width="740" height="132" rx="8" fill="var(--paper)" stroke="var(--line-strong)" />
        {steps.map((st, idx) => {
          const x = 18 + idx * 144;
          return (
            <g key={st.n}>
              <rect
                x={x}
                y="22"
                width="128"
                height="86"
                rx="7"
                fill={st.accent ? "var(--sand)" : "var(--page)"}
                stroke={st.accent ? "var(--rust)" : "var(--ink)"}
                strokeWidth={st.accent ? "1.8" : "1.3"}
              />
              <circle cx={x + 20} cy="42" r="10" fill={st.accent ? "var(--rust)" : "var(--ink)"} />
              <text x={x + 20} y="46" textAnchor="middle" fill="var(--paper)" fontSize="10" fontWeight="700" fontFamily="var(--font-mono)">
                {st.n}
              </text>
              <text x={x + 12} y="70" fill="var(--ink)" fontSize="11.5" fontWeight="700" fontFamily="var(--font-label)">
                {st.title}
              </text>
              <text x={x + 12} y="90" fill="var(--muted)" fontSize="9.8" fontFamily="var(--font-body)">
                {st.sub}
              </text>
              {idx < steps.length - 1 && (
                <>
                  <line x1={x + 128} y1="65" x2={x + 141} y2="65" stroke="var(--ink)" strokeWidth="1.6" />
                  <polygon points={`${x + 144},65 ${x + 137},61 ${x + 137},69`} fill="var(--ink)" />
                </>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

export function ReadOnlyBoundaryDiagram() {
  return (
    <figure className="sd-concept-fig" aria-label="Strictly read-only plant boundary architecture diagram">
      <div className="sd-concept-fig__head">
        <small>STRICTLY READ-ONLY ARCHITECTURE</small>
        <span>Zero plant-write paths</span>
      </div>
      <svg viewBox="0 0 740 164" role="img" aria-label="One-way read-only plant data flow diagram" style={{ width: "100%", height: "auto", display: "block" }}>
        <rect x="0" y="0" width="740" height="164" rx="8" fill="var(--paper)" stroke="var(--line-strong)" />

        {/* Live plant */}
        <rect x="24" y="34" width="150" height="84" rx="8" fill="var(--page)" stroke="var(--ink)" strokeWidth="1.5" />
        <text x="99" y="64" textAnchor="middle" fill="var(--ink)" fontSize="12" fontWeight="700" fontFamily="var(--font-label)">PLANT RECORDS</text>
        <text x="99" y="84" textAnchor="middle" fill="var(--muted)" fontSize="10.2">CSV files or live</text>
        <text x="99" y="100" textAnchor="middle" fill="var(--muted)" fontSize="10.2">read-only feeds</text>

        {/* One-way glass barrier */}
        <line x1="214" y1="22" x2="214" y2="132" stroke="var(--rust)" strokeWidth="2.4" strokeDasharray="5 3" />
        <text x="214" y="148" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10" fontWeight="700" fontFamily="var(--font-label)">
          ONE-WAY READ GLASS · ZERO WRITES BACK
        </text>

        <line x1="174" y1="76" x2="254" y2="76" stroke="var(--ink)" strokeWidth="2.2" />
        <polygon points="258,76 249,71 249,81" fill="var(--ink)" />

        {/* Physics checks */}
        <rect x="262" y="34" width="204" height="84" rx="8" fill="var(--sand)" fillOpacity="0.6" stroke="var(--ink)" strokeWidth="1.5" />
        <text x="364" y="62" textAnchor="middle" fill="var(--ink)" fontSize="12" fontWeight="700" fontFamily="var(--font-label)">CONTROL OS CHECKS</text>
        <text x="364" y="82" textAnchor="middle" fill="var(--ink)" fontSize="10.2">Checks 6 physical limits</text>
        <text x="364" y="98" textAnchor="middle" fill="var(--muted)" fontSize="10.2">Saves SHA-256 case trail</text>

        <line x1="466" y1="76" x2="534" y2="76" stroke="var(--ink)" strokeWidth="2.2" />
        <polygon points="538,76 529,71 529,81" fill="var(--ink)" />

        {/* Human engineer */}
        <rect x="542" y="34" width="174" height="84" rx="8" fill="var(--page)" stroke="var(--ink)" strokeWidth="1.6" />
        <text x="629" y="62" textAnchor="middle" fill="var(--ink)" fontSize="12" fontWeight="700" fontFamily="var(--font-label)">HUMAN ENGINEER</text>
        <text x="629" y="82" textAnchor="middle" fill="var(--ink)" fontSize="10.2">Reviews plain evidence</text>
        <text x="629" y="98" textAnchor="middle" fill="var(--muted)" fontSize="10.2">Decides any real move</text>
      </svg>
    </figure>
  );
}
