import { Run } from "../lib/api";
export function Chart({ run }: { run: Run }) {
  const {
    naive_series: a,
    control_os_series: b,
    limit_line: c,
    t,
    experiment: e,
  } = run;
  const values = [...a, ...b, ...c].filter((v): v is number => v !== null);
  const low = Math.min(...values),
    high = Math.max(...values),
    span = high - low || 1;
  const x = (i: number) => 50 + (650 * i) / Math.max(1, t.length - 1);
  const y = (v: number) => 172 - (148 * (v - low)) / span;
  const points = (s: (number | null)[]) =>
    s.map((v, i) => (v === null ? "" : x(i) + "," + y(v))).join(" ");
  return (
    <section className="panel">
      <header>
        <div>
          <small>COUNTERFACTUAL REPLAY</small>
          <h2>{e.signal}</h2>
        </div>
        <div className="legend">
          ● Control OS <i>● Naive</i>
        </div>
      </header>
      <svg
        className="plot"
        viewBox="0 0 720 210"
        role="img"
        aria-label={e.signal + " versus " + e.axis}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line
              x1="50"
              x2="700"
              y1={y(low + f * span)}
              y2={y(low + f * span)}
              stroke="#2b4148"
            />
            <text x="2" y={y(low + f * span) + 4}>
              {(low + f * span).toFixed(1)}
            </text>
          </g>
        ))}
        <polyline points={points(c)} stroke="#bcad71" strokeDasharray="5 5" />
        <polyline points={points(a)} stroke="#e69c71" />
        <polyline points={points(b)} stroke="#5ce4bf" />
        <text x="50" y="202">
          {t[0]}
        </text>
        <text x="370" y="202">
          {e.axis}
        </text>
        <text x="675" y="202">
          {t.at(-1)}
        </text>
      </svg>
      {c[0] != null && <small>Dashed reference · {c[0]}</small>}
    </section>
  );
}
