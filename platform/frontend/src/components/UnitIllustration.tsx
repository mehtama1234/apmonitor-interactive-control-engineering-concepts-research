"use client";

export function UnitIllustration({
  limit,
  title,
  compact = false,
}: {
  limit: string;
  title: string;
  compact?: boolean;
}) {
  const height = compact ? 150 : 210;

  return (
    <figure className="sd-concept-fig" aria-label={`Conceptual diagram for ${title} (${limit.replaceAll("_", " ")})`}>
      <div className="sd-concept-fig__head">
        <small>FIRST-PRINCIPLES VISUAL · {limit.replaceAll("_", " ").toUpperCase()}</small>
        <span>Mechanism before math</span>
      </div>
      <svg
        viewBox="0 0 680 210"
        role="img"
        aria-label={`First-principles illustration of ${limit.replaceAll("_", " ")}`}
        style={{ width: "100%", height: `${height}px`, display: "block" }}
      >
        <rect x="0" y="0" width="680" height="210" rx="6" fill="var(--paper)" stroke="var(--line-strong)" />
        {limit === "boundary_constraint" && (
          <>
            <line x1="44" y1="54" x2="636" y2="54" stroke="var(--rust)" strokeDasharray="6 4" strokeWidth="2" />
            <text x="52" y="44" fill="var(--rust-dark, var(--rust))" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
              HARD PHYSICAL STOP / SAFETY CEILING (100% valve or pressure limit)
            </text>
            <path
              d="M 50 155 Q 160 148 240 62 Q 330 16 420 74 Q 510 135 620 112"
              fill="none"
              stroke="var(--ink)"
              strokeWidth="2.4"
              strokeDasharray="5 3"
            />
            <path
              d="M 50 155 Q 160 148 240 72 Q 320 62 410 110 Q 510 124 620 122"
              fill="none"
              stroke="var(--rust)"
              strokeWidth="2.8"
            />
            <rect x="242" y="54" width="150" height="120" fill="var(--peach)" fillOpacity="0.35" />
            <text x="252" y="166" fill="var(--ink)" fontSize="10.5" fontFamily="var(--font-label)">
              Unclamped memory keeps pushing
            </text>
            <circle cx="240" cy="72" r="5" fill="var(--rust)" />
            <text x="415" y="96" fill="var(--rust-dark, var(--rust))" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
              Clamped / CBF-QP: respects stop
            </text>
            <text x="52" y="194" fill="var(--muted)" fontSize="10.5" fontFamily="var(--font-body)">
              Espresso dashed: naive controller hits wall &amp; overshoots · Terracotta solid: anti-windup / safety guard stays inside limit
            </text>
          </>
        )}

        {limit === "feedback_or_delay" && (
          <>
            <rect x="44" y="80" width="110" height="48" rx="6" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="99" y="101" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
              UPSTREAM
            </text>
            <text x="99" y="117" textAnchor="middle" fill="var(--ink)" fontSize="10">
              Disturbance hits
            </text>

            <rect x="196" y="88" width="210" height="32" rx="16" fill="var(--page)" stroke="var(--muted)" strokeDasharray="4 3" />
            <text x="301" y="108" textAnchor="middle" fill="var(--muted)" fontSize="11" fontFamily="var(--font-label)">
              Dead-time pipe (blind wait: θ sec)
            </text>

            <rect x="448" y="80" width="116" height="48" rx="6" fill="var(--peach)" fillOpacity="0.55" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="506" y="101" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
              PROCESS OUT
            </text>
            <text x="506" y="117" textAnchor="middle" fill="var(--ink)" fontSize="10">
              Feedback sees late
            </text>

            <line x1="154" y1="104" x2="196" y2="104" stroke="var(--ink)" strokeWidth="2" />
            <line x1="406" y1="104" x2="448" y2="104" stroke="var(--ink)" strokeWidth="2" />

            <path d="M 99 80 L 99 36 L 506 36 L 506 80" fill="none" stroke="var(--rust)" strokeWidth="2.6" />
            <text x="302" y="28" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
              Feedforward / Cascade path: acts BEFORE the wave arrives
            </text>

            <path d="M 506 128 L 506 164 L 196 164" fill="none" stroke="var(--muted)" strokeWidth="1.6" strokeDasharray="4 3" />
            <text x="350" y="156" textAnchor="middle" fill="var(--muted)" fontSize="10.5">
              Feedback-only waits for error to travel the entire delay
            </text>
            <text x="44" y="194" fill="var(--muted)" fontSize="10.5">
              Key lesson: measure early disturbances or tighten inner loops instead of pushing feedback faster than delay allows
            </text>
          </>
        )}

        {limit === "sample_support" && (
          <>
            <line x1="60" y1="162" x2="310" y2="162" stroke="var(--ink)" strokeWidth="1.5" />
            <line x1="60" y1="162" x2="60" y2="38" stroke="var(--ink)" strokeWidth="1.5" />
            <text x="185" y="34" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
              Passive Closed-Loop Log (Confounded)
            </text>
            <circle cx="155" cy="94" r="4" fill="var(--ink)" />
            <circle cx="172" cy="106" r="4" fill="var(--ink)" />
            <circle cx="188" cy="112" r="4" fill="var(--ink)" />
            <circle cx="204" cy="124" r="4" fill="var(--ink)" />
            <line x1="138" y1="84" x2="222" y2="136" stroke="var(--ink)" strokeWidth="2.2" strokeDasharray="5 3" />
            <text x="185" y="152" textAnchor="middle" fill="var(--muted)" fontSize="10">
              Apparent gain: negative / wrong sign!
            </text>

            <line x1="370" y1="162" x2="625" y2="162" stroke="var(--ink)" strokeWidth="1.5" />
            <line x1="370" y1="162" x2="370" y2="38" stroke="var(--ink)" strokeWidth="1.5" />
            <text x="498" y="34" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
              Planned Multi-Level Steps (Supported)
            </text>
            <circle cx="405" cy="138" r="4.5" fill="var(--rust)" />
            <circle cx="465" cy="112" r="4.5" fill="var(--rust)" />
            <circle cx="530" cy="84" r="4.5" fill="var(--rust)" />
            <circle cx="595" cy="56" r="4.5" fill="var(--rust)" />
            <line x1="395" y1="142" x2="605" y2="52" stroke="var(--rust)" strokeWidth="2.6" />
            <text x="498" y="152" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10" fontWeight="600">
              True physical slope &amp; regime shift recovered
            </text>
            <text x="60" y="194" fill="var(--muted)" fontSize="10.5">
              Never fit a new controller from quiet, unexcited data — verify excitation support first
            </text>
          </>
        )}

        {limit === "waiting_or_movement" && (
          <>
            <rect x="64" y="42" width="120" height="44" rx="6" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="124" y="68" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="600" fontFamily="var(--font-label)">
              Valve u₁ (Loop 1)
            </text>
            <rect x="64" y="118" width="120" height="44" rx="6" fill="var(--peach)" fillOpacity="0.55" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="124" y="144" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="600" fontFamily="var(--font-label)">
              Valve u₂ (Loop 2)
            </text>

            <rect x="330" y="42" width="120" height="44" rx="6" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="390" y="68" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="600" fontFamily="var(--font-label)">
              Output y₁
            </text>
            <rect x="330" y="118" width="120" height="44" rx="6" fill="var(--peach)" fillOpacity="0.55" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="390" y="144" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="600" fontFamily="var(--font-label)">
              Output y₂
            </text>

            <line x1="184" y1="64" x2="330" y2="140" stroke="var(--rust)" strokeWidth="2.4" />
            <line x1="184" y1="140" x2="330" y2="64" stroke="var(--rust)" strokeWidth="2.4" />
            <line x1="184" y1="64" x2="330" y2="64" stroke="var(--ink)" strokeWidth="1.6" strokeDasharray="5 3" />
            <line x1="184" y1="140" x2="330" y2="140" stroke="var(--ink)" strokeWidth="1.6" strokeDasharray="5 3" />

            <path d="M 450 64 Q 610 64 610 102 Q 610 140 450 140" fill="none" stroke="var(--rust)" strokeWidth="2.2" />
            <text x="536" y="106" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
              Recycle
            </text>
            <text x="536" y="121" textAnchor="middle" fill="var(--muted)" fontSize="10">
              amplifies surge
            </text>
            <text x="64" y="194" fill="var(--muted)" fontSize="10.5">
              Solid terracotta: positive RGA pairing converges · Dashed espresso: negative RGA fights itself · Recycle multiplies disturbances
            </text>
          </>
        )}

        {limit === "information" && (
          <>
            <path
              d="M 54 132 L 210 100 L 210 124 L 390 82 L 390 118 L 570 74 L 570 112 L 630 100"
              fill="none"
              stroke="var(--rust)"
              strokeWidth="2.6"
            />
            <path
              d="M 54 132 Q 140 120 210 72 Q 300 54 390 48 Q 480 42 570 38"
              fill="none"
              stroke="var(--ink)"
              strokeWidth="2"
              strokeDasharray="5 3"
            />
            <circle cx="210" cy="124" r="6" fill="var(--rust)" />
            <circle cx="390" cy="118" r="6" fill="var(--rust)" />
            <circle cx="570" cy="112" r="6" fill="var(--rust)" />
            <text x="210" y="148" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10" fontWeight="600" fontFamily="var(--font-label)">
              Lab assay #1
            </text>
            <text x="390" y="148" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10" fontWeight="600" fontFamily="var(--font-label)">
              Lab assay #2
            </text>
            <text x="570" y="148" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="10" fontWeight="600" fontFamily="var(--font-label)">
              Lab assay #3
            </text>
            <text x="390" y="34" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
              Unchecked virtual model drifts silently during blind gap
            </text>
            <text x="54" y="194" fill="var(--muted)" fontSize="10.5">
              Terracotta dots: sparse physical checks reset estimator drift · Never trust virtual sensors beyond their calibration horizon
            </text>
          </>
        )}

        {limit === "incentive_or_proxy_gap" && (
          <>
            <line x1="48" y1="140" x2="632" y2="140" stroke="var(--rust)" strokeDasharray="6 4" strokeWidth="2" />
            <text x="56" y="132" fill="var(--rust-dark, var(--rust))" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
              PHYSICAL RESERVE FLOOR (must survive sudden grid or plant trip)
            </text>
            <path
              d="M 54 68 Q 180 54 290 112 Q 390 168 480 174 L 620 154"
              fill="none"
              stroke="var(--ink)"
              strokeWidth="2.3"
              strokeDasharray="5 3"
            />
            <path
              d="M 54 68 Q 180 54 290 98 Q 390 124 480 128 L 620 96"
              fill="none"
              stroke="var(--rust)"
              strokeWidth="2.8"
            />
            <line x1="410" y1="26" x2="410" y2="176" stroke="var(--muted)" strokeDasharray="3 3" strokeWidth="1.5" />
            <text x="418" y="42" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
              Sudden contingency trip
            </text>
            <text x="488" y="166" fill="var(--ink)" fontSize="10.5">
              Profit-only drains below floor
            </text>
            <text x="488" y="88" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">
              Layer C shielded: survives trip
            </text>
            <text x="54" y="194" fill="var(--muted)" fontSize="10.5">
              Economic optimization captures price spreads only inside hard physical safety and reserve envelopes
            </text>
          </>
        )}
      </svg>
    </figure>
  );
}
