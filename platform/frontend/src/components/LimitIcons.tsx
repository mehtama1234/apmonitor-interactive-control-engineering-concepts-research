"use client";

/**
 * Custom Coffee-Cream Editorial SVG Icons & Big-Picture 6-Limit Diagram.
 * Uses native Signal-Desk tokens (--paper, --page, --sand, --peach, --rust, --ink, --muted, --line-strong).
 */

export function LimitIcon({ limit, size = 28 }: { limit: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, display: "block" }}
    >
      <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="var(--page)" stroke="var(--line-strong)" strokeWidth="1.2" />
      {limit === "sample_support" && (
        <>
          <path d="M6 22 H11 V15 H17 V10 H26" stroke="var(--rust)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="11" cy="15" r="2.2" fill="var(--ink)" />
          <circle cx="17" cy="10" r="2.2" fill="var(--ink)" />
        </>
      )}
      {limit === "information" && (
        <>
          <path d="M5 16 C9 10, 23 10, 27 16 C23 22, 9 22, 5 16 Z" stroke="var(--ink)" strokeWidth="1.8" fill="var(--peach)" fillOpacity="0.45" />
          <circle cx="16" cy="16" r="3.4" fill="var(--rust)" />
          <line x1="8" y1="24" x2="24" y2="8" stroke="var(--ink)" strokeWidth="1.6" strokeDasharray="3 2" />
        </>
      )}
      {limit === "boundary_constraint" && (
        <>
          <line x1="22" y1="6" x2="22" y2="26" stroke="var(--rust)" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M6 21 C11 20, 15 11, 21 11" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="21,11 16,8.5 16,13.5" fill="var(--ink)" />
        </>
      )}
      {limit === "feedback_or_delay" && (
        <>
          <rect x="6" y="12" width="20" height="8" rx="4" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.6" />
          <path d="M10 16 H18" stroke="var(--rust)" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="21,16 17,13.5 17,18.5" fill="var(--rust)" />
        </>
      )}
      {limit === "waiting_or_movement" && (
        <>
          <path d="M7 12 H22" stroke="var(--rust)" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="25,12 20,9.5 20,14.5" fill="var(--rust)" />
          <path d="M25 20 H10" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="7,20 12,17.5 12,22.5" fill="var(--ink)" />
        </>
      )}
      {limit === "incentive_or_proxy_gap" && (
        <>
          <path d="M16 7 L24 11 V17 C24 21.5 20.5 24.5 16 26 C11.5 24.5 8 21.5 8 17 V11 L16 7 Z" fill="var(--peach)" fillOpacity="0.55" stroke="var(--ink)" strokeWidth="1.7" />
          <path d="M12.5 16.5 L15 19 L20 13.5" stroke="var(--rust)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

const SIX_ROWS = [
  { id: "sample_support", title: "1. Missing Test Movement", symptom: "Quiet records show the wrong direction", fix: "Make planned, independent moves first" },
  { id: "information", title: "2. Missing or Late Readings", symptom: "Machine drifts while sensors stay blind", fix: "Track active state & check real parts" },
  { id: "boundary_constraint", title: "3. Hard Physical Stops", symptom: "Valve hits 100% and surges afterward", fix: "Stop controller memory at the real stop" },
  { id: "feedback_or_delay", title: "4. Waiting & Travel Time", symptom: "Error arrives too late to react calmly", fix: "Measure shocks early or slow down to match delay" },
  { id: "waiting_or_movement", title: "5. Two Moves Pulling Together", symptom: "Loops fight each other or amplify surges", fix: "Pair cleanly & hand steady load to slow parts" },
  { id: "incentive_or_proxy_gap", title: "6. Wrong Goal", symptom: "Chasing short-term money empties safety margin", fix: "Lock a hard safety reserve before chasing price" },
];

export function SixLimitsMapDiagram() {
  return (
    <figure className="sd-concept-fig" aria-label="Big-picture map of the six physical limits">
      <div className="sd-concept-fig__head">
        <small>THE BIG PICTURE · SIX PHYSICAL LIMITS MAP</small>
        <span>What you see → Why it happens → What fixes it</span>
      </div>
      <svg
        viewBox="0 0 720 310"
        role="img"
        aria-label="Diagram mapping all six physical limits from symptom to physical fix"
        style={{ width: "100%", height: "auto", display: "block" }}
      >
        <rect x="0" y="0" width="720" height="310" rx="8" fill="var(--paper)" stroke="var(--line-strong)" />
        {/* Column Headers */}
        <rect x="16" y="14" width="208" height="24" rx="4" fill="var(--sand)" />
        <text x="26" y="30" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">
          PHYSICAL LIMIT
        </text>
        <rect x="236" y="14" width="228" height="24" rx="4" fill="var(--page)" stroke="var(--line)" />
        <text x="246" y="30" fill="var(--muted)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">
          WHAT GOES WRONG ON THE MACHINE
        </text>
        <rect x="476" y="14" width="228" height="24" rx="4" fill="var(--peach)" fillOpacity="0.6" />
        <text x="486" y="30" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">
          DIRECT PHYSICAL FIX
        </text>

        {SIX_ROWS.map((row, idx) => {
          const y = 48 + idx * 42;
          return (
            <g key={row.id}>
              <rect x="16" y={y} width="208" height="34" rx="5" fill="var(--page)" stroke="var(--line-strong)" />
              <text x="26" y={y + 21} fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
                {row.title}
              </text>

              <line x1="224" y1={y + 17} x2="236" y2={y + 17} stroke="var(--ink)" strokeWidth="1.6" />

              <rect x="236" y={y} width="228" height="34" rx="5" fill="var(--paper)" stroke="var(--line)" />
              <text x="246" y={y + 21} fill="var(--muted)" fontSize="10.5" fontFamily="var(--font-body)">
                {row.symptom}
              </text>

              <line x1="464" y1={y + 17} x2="476" y2={y + 17} stroke="var(--rust)" strokeWidth="1.8" />

              <rect x="476" y={y} width="228" height="34" rx="5" fill="var(--peach)" fillOpacity="0.32" stroke="var(--rust)" strokeOpacity="0.5" />
              <text x="486" y={y + 21} fill="var(--ink)" fontSize="10.5" fontWeight="600" fontFamily="var(--font-body)">
                {row.fix}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
