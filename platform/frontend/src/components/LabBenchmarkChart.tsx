"use client";

/**
 * Custom SVG Quantitative Benchmark Chart — Coffee Cream Signal-Desk Theme.
 * Renders clean, presentation-ready horizontal bars with plain-English labels.
 */

function humanizeMetricKey(raw: string): string {
  return raw
    .replaceAll("_", " ")
    .replace(/\bpct\b/gi, "(%)")
    .replace(/\busd\b/gi, "($)")
    .replace(/\bmin\b/gi, "min")
    .replace(/\bmax\b/gi, "peak")
    .replace(/\biae\b/gi, "total error")
    .replace(/\brmse\b/gi, "avg error")
    .replace(/\bpid\b/gi, "controller")
    .replace(/\bempc\b/gi, "price-aware plan")
    .replace(/\biob\b/gi, "active-dose")
    .replace(/\bkp\b/gi, "response size")
    .replace(/\btau\b/gi, "response time")
    .replace(/\brga\b/gi, "pairing")
    .replace(/\btmt\b/gi, "wall heat")
    .replace(/\bcot\b/gi, "outlet heat")
    .replace(/\bsimc\b/gi, "delay-safe")
    .replace(/\bewma\b/gi, "weighted update")
    .replace(/\b\w/, (c) => c.toUpperCase());
}

export function LabBenchmarkChart({
  title,
  metrics,
  takeaway,
}: {
  title: string;
  metrics: Record<string, number | string | boolean>;
  takeaway?: string;
}) {
  const numericEntries = Object.entries(metrics)
    .filter(([, v]) => typeof v === "number" && Number.isFinite(v))
    .slice(0, 6) as Array<[string, number]>;

  if (!numericEntries.length) return null;

  const maxAbs = Math.max(...numericEntries.map(([, v]) => Math.abs(v)), 1e-6);
  const rowH = 38;
  const chartH = numericEntries.length * rowH + 46;

  return (
    <figure className="sd-concept-fig" aria-label={`Measured test results chart for ${title}`}>
      <div className="sd-concept-fig__head">
        <small>MEASURED TEST RESULTS · {title.toUpperCase()}</small>
        <span>Repeatable computer test</span>
      </div>
      <svg
        viewBox={`0 0 700 ${chartH}`}
        role="img"
        aria-label={`Measured bar chart for ${title}`}
        style={{ width: "100%", height: `${chartH}px`, display: "block" }}
      >
        <rect x="0" y="0" width="700" height={chartH} rx="8" fill="var(--paper)" stroke="var(--line-strong)" />

        {/* Subtle vertical reference gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const gx = 285 + frac * 315;
          return (
            <line
              key={frac}
              x1={gx}
              y1="14"
              x2={gx}
              y2={chartH - 26}
              stroke="var(--sand)"
              strokeWidth="1"
            />
          );
        })}

        {numericEntries.map(([key, val], idx) => {
          const y = 20 + idx * rowH;
          const barMaxW = 315;
          const barW = val === 0 ? 4 : Math.max(8, (Math.abs(val) / maxAbs) * barMaxW);
          const isBaseline =
            key.includes("naive") ||
            key.includes("no_reset") ||
            key.includes("mismatch") ||
            key.includes("too_slow") ||
            key.includes("arb_only") ||
            key.includes("fixed_") ||
            key.includes("negative_") ||
            val < 0;
          const isFocalHighlight = !isBaseline && idx === numericEntries.length - 1;
          const fill = isFocalHighlight
            ? "var(--rust)"
            : isBaseline
              ? "var(--sand)"
              : "var(--espresso, var(--ink))";
          const stroke = isBaseline ? "var(--ink)" : "none";
          const textFill = isFocalHighlight ? "var(--rust-dark, var(--rust))" : "var(--ink)";
          const label = humanizeMetricKey(key);
          const displayVal = Number.isInteger(val) ? String(val) : val.toFixed(2);

          return (
            <g key={key}>
              <text x="16" y={y + 17} fill="var(--ink)" fontSize="11.2" fontWeight="600" fontFamily="var(--font-label)">
                {label.length > 36 ? `${label.slice(0, 35)}…` : label}
              </text>
              <rect x="285" y={y + 5} width={barMaxW} height="16" rx="5" fill="var(--page)" stroke="var(--line)" />
              <rect x="285" y={y + 5} width={barW} height="16" rx="5" fill={fill} stroke={stroke} strokeWidth={isBaseline ? "1.2" : "0"} />
              <text x={293 + barW} y={y + 17} fill={textFill} fontSize="11.5" fontWeight="700" fontFamily="var(--font-mono)">
                {displayVal}
              </text>
            </g>
          );
        })}

        <text x="16" y={chartH - 8} fill="var(--muted)" fontSize="10.2" fontFamily="var(--font-label)">
          Cream bars: unguarded baseline · Espresso bars: improved physical result · Rust accent: final focal metric
        </text>
      </svg>
      {takeaway && (
        <figcaption style={{ marginTop: "0.45rem", fontSize: "0.86rem", color: "var(--muted)" }}>
          {takeaway}
        </figcaption>
      )}
    </figure>
  );
}
