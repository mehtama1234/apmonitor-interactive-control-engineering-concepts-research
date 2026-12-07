"use client";
import { useState } from "react";

export type TrendSeries = {
  label: string;
  values: number[];
  color: string;
  dashed?: boolean;
  strokeWidth?: number;
};

export function InteractiveTrendChart({
  ariaLabel,
  series,
  ceiling,
  ceilingLabel,
  markerIndex,
  markerLabel,
  highlightIndices = [],
  highlightLabel,
  yMin,
  yMax,
  unit = "",
}: {
  ariaLabel: string;
  series: TrendSeries[];
  ceiling?: number | null;
  ceilingLabel?: string;
  markerIndex?: number | null;
  markerLabel?: string;
  highlightIndices?: number[];
  highlightLabel?: string;
  yMin?: number;
  yMax?: number;
  unit?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const length = Math.max(...series.map((s) => s.values.length), 1);
  const allVals = [
    ...series.flatMap((s) => s.values),
    ...(ceiling !== null && ceiling !== undefined && Number.isFinite(ceiling) ? [ceiling] : []),
  ];
  const rawMin = yMin ?? Math.min(...allVals);
  const rawMax = yMax ?? Math.max(...allVals);
  const pad = yMin !== undefined && yMax !== undefined ? 0 : Math.max((rawMax - rawMin) * 0.12, 0.25);
  const lo = rawMin - pad;
  const hi = rawMax + pad || lo + 1;

  const w = 660;
  const h = 200;
  const plotLeft = 48;
  const plotRight = w - 16;
  const plotTop = 18;
  const plotBottom = h - 28;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const x = (i: number) => plotLeft + (i / Math.max(length - 1, 1)) * plotW;
  const y = (v: number) => plotBottom - ((v - lo) / (hi - lo)) * plotH;
  const pathOf = (arr: number[]) =>
    arr.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  function handlePointerMove(e: React.MouseEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * w;
    const clamped = Math.max(plotLeft, Math.min(plotRight, relX));
    const idx = Math.round(((clamped - plotLeft) / plotW) * Math.max(length - 1, 1));
    setHoverIdx(Math.max(0, Math.min(length - 1, idx)));
  }

  const activeIdx = hoverIdx ?? length - 1;
  const bandW = Math.max(plotW / Math.max(length, 1), 3);

  return (
    <div className="trend-inspector">
      <div className="trend-readout" aria-live="polite">
        <strong>Sample #{activeIdx}</strong>
        {series.map((s) => (
          <span key={s.label} style={{ color: s.color }}>
            ● {s.label}: {Number.isFinite(s.values[activeIdx]) ? s.values[activeIdx].toFixed(2) : "—"}
            {unit}
          </span>
        ))}
        {ceiling !== null && ceiling !== undefined && Number.isFinite(ceiling) && (
          <span style={{ color: "#e86f68" }}>
            — {ceilingLabel ?? "Limit"}: {ceiling.toFixed(2)}
            {unit}
          </span>
        )}
        {highlightIndices.includes(activeIdx) && highlightLabel && (
          <span className="sd-tag sd-tag--proposal">{highlightLabel}</span>
        )}
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={ariaLabel}
        onMouseMove={handlePointerMove}
        onMouseLeave={() => setHoverIdx(null)}
        style={{ width: "100%", maxWidth: "700px", display: "block", cursor: "crosshair" }}
      >
        <rect x={plotLeft} y={plotTop} width={plotW} height={plotH} fill="#0e1b1e" stroke="#2c4449" />
        {highlightIndices.map((idx) => (
          <rect
            key={idx}
            x={Math.max(plotLeft, x(idx) - bandW / 2)}
            y={plotTop}
            width={bandW}
            height={plotH}
            fill="rgba(232, 111, 104, 0.16)"
          />
        ))}
        {ceiling !== null && ceiling !== undefined && Number.isFinite(ceiling) && (
          <>
            <line
              x1={plotLeft}
              x2={plotRight}
              y1={y(ceiling)}
              y2={y(ceiling)}
              stroke="#e86f68"
              strokeDasharray="5 4"
              strokeWidth="1.5"
            />
            <text x={plotLeft + 6} y={Math.max(plotTop + 12, y(ceiling) - 4)} fill="#e86f68" fontSize="10">
              {ceilingLabel ?? "Limit"} ({ceiling.toFixed(2)}{unit})
            </text>
          </>
        )}
        {markerIndex !== null && markerIndex !== undefined && markerIndex >= 0 && markerIndex < length && (
          <>
            <line
              x1={x(markerIndex)}
              x2={x(markerIndex)}
              y1={plotTop}
              y2={plotBottom}
              stroke="#f2bd91"
              strokeDasharray="3 3"
              strokeWidth="1.2"
            />
            {markerLabel && (
              <text x={Math.min(plotRight - 130, x(markerIndex) + 4)} y={plotTop + 12} fill="#f2bd91" fontSize="10">
                {markerLabel}
              </text>
            )}
          </>
        )}
        {series.map((s) => (
          <polyline
            key={s.label}
            points={pathOf(s.values)}
            fill="none"
            stroke={s.color}
            strokeDasharray={s.dashed ? "4 3" : undefined}
            strokeWidth={s.strokeWidth ?? 1.8}
          />
        ))}
        {hoverIdx !== null && (
          <>
            <line
              x1={x(hoverIdx)}
              x2={x(hoverIdx)}
              y1={plotTop}
              y2={plotBottom}
              stroke="#92a9ad"
              strokeDasharray="2 2"
              strokeWidth="1"
            />
            {series.map((s) =>
              Number.isFinite(s.values[hoverIdx]) ? (
                <circle
                  key={s.label}
                  cx={x(hoverIdx)}
                  cy={y(s.values[hoverIdx])}
                  r="3.2"
                  fill={s.color}
                />
              ) : null,
            )}
          </>
        )}
        <text x="4" y={plotTop + 6} fill="#92a9ad" fontSize="10">
          {hi.toFixed(1)}
        </text>
        <text x="4" y={plotBottom} fill="#92a9ad" fontSize="10">
          {lo.toFixed(1)}
        </text>
        <text x={plotLeft + 4} y={h - 6} fill="#92a9ad" fontSize="10">
          Hover chart for synchronized sample readout{highlightIndices.length > 0 ? ` · Shaded: ${highlightLabel ?? "Layer C active"}` : ""}
        </text>
      </svg>
    </div>
  );
}
