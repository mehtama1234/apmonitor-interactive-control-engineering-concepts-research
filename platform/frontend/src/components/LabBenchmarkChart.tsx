"use client";

/**
 * Custom SVG Quantitative Benchmark Chart — Coffee Cream Signal-Desk Theme.
 * Displays exact verified numbers from data/exports/lab-verification-results.json.
 */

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
  const rowH = 34;
  const chartH = numericEntries.length * rowH + 36;

  return (
    <figure className="sd-concept-fig" aria-label={`Quantitative lab benchmark chart for ${title}`}>
      <div className="sd-concept-fig__head">
        <small>ZERO-GPU LAB VERIFICATION · MEASURED METRICS</small>
        <span>Deterministic Python output</span>
      </div>
      <svg
        viewBox={`0 0 680 ${chartH}`}
        role="img"
        aria-label={`Measured metrics bar chart for ${title}`}
        style={{ width: "100%", height: `${chartH}px`, display: "block" }}
      >
        <rect x="0" y="0" width="680" height={chartH} rx="6" fill="var(--paper)" stroke="var(--line-strong)" />
        {numericEntries.map(([key, val], idx) => {
          const y = 18 + idx * rowH;
          const barMaxW = 300;
          const barW = Math.max(6, (Math.abs(val) / maxAbs) * barMaxW);
          const isBaseline =
            key.includes("naive") ||
            key.includes("no_reset") ||
            key.includes("mismatch") ||
            key.includes("too_slow") ||
            key.includes("arb_only") ||
            key.includes("fixed_") ||
            key.includes("negative_") ||
            val < 0;
          const fill = isBaseline ? "var(--espresso, var(--ink))" : "var(--rust)";
          const label = key.replaceAll("_", " ");
          const displayVal = Number.isInteger(val) ? String(val) : val.toFixed(3);

          return (
            <g key={key}>
              <text x="16" y={y + 16} fill="var(--ink)" fontSize="11" fontWeight="500" fontFamily="var(--font-label)">
                {label.length > 32 ? `${label.slice(0, 31)}…` : label}
              </text>
              <rect x="260" y={y + 5} width={barMaxW} height="14" rx="4" fill="var(--sand)" />
              <rect x="260" y={y + 5} width={barW} height="14" rx="4" fill={fill} />
              <text x={268 + barW} y={y + 16} fill={fill} fontSize="11" fontWeight="700" fontFamily="var(--font-mono)">
                {displayVal}
              </text>
            </g>
          );
        })}
        <text x="16" y={chartH - 8} fill="var(--muted)" fontSize="10" fontFamily="var(--font-label)">
          Espresso bars: naive / unguarded / mismatch baseline · Terracotta rust bars: first-principles mechanism / bounded result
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
