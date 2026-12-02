import { Tick, Run } from "../lib/api";

export function SafetyShieldView({
  frames,
  run,
}: {
  frames: Tick[];
  run: Run;
}) {
  const frame = frames.at(-1);
  const state = frame?.state.soc ?? 0.5,
    floor = frame?.state.reserve_floor ?? 0.25;
  const nominal = frame?.u_nom ?? -0.3,
    selected = frame?.u_safe ?? -0.3;
  const x = (s: number) => 40 + 420 * s,
    y = (u: number) => 85 - 120 * u;
  const states = Array.from({ length: 101 }, (_, i) => i / 100).filter(
    (s) => s >= floor - 0.05,
  );
  const upper = (s: number) => Math.min(0.5, (1 - s) * 10);
  const lower = (s: number) => Math.max(-0.5, (floor - s) * 10);
  const edge = [
    ...states.map((s) => [x(s), y(upper(s))]),
    ...states
      .slice()
      .reverse()
      .map((s) => [x(s), y(lower(s))]),
  ];
  return (
    <section className="panel">
      <small>{frame ? "LIVE STORAGE TWIN" : "REFERENCE STORAGE TWIN"}</small>
      <h2>Safety envelope</h2>
      <svg
        viewBox="0 0 500 180"
        role="img"
        aria-label="State of charge versus admissible command"
      >
        <polygon
          points={edge.map((p) => p.join(",")).join(" ")}
          fill="#173d37"
          stroke="#4a947f"
        />
        <line x1="40" x2="460" y1="85" y2="85" stroke="#486269" />
        <polyline
          points={frames
            .map((f) => x(f.state.soc) + "," + y(f.u_safe))
            .join(" ")}
          fill="none"
          stroke="#6eaa9b"
        />
        <line
          x1={x(state)}
          x2={x(state)}
          y1={y(nominal)}
          y2={y(selected)}
          stroke="#f2bd91"
        />
        <circle
          cx={x(state)}
          cy={y(nominal)}
          r="7"
          fill="none"
          stroke="#eda780"
        />
        <circle cx={x(state)} cy={y(selected)} r="3" fill="#5ce4bf" />
        <text x="40" y="168" fill="#92a9ad" fontSize="11">
          0% SOC
        </text>
        <text x="409" y="168" fill="#92a9ad" fontSize="11">
          100% SOC
        </text>
      </svg>
      <div className="chips">
        <span>Layer B · {nominal.toFixed(3)}</span>
        <span>Layer C · {selected.toFixed(3)}</span>
        <span>{frame?.clamped ? "Clamped" : "Within envelope"}</span>
      </div>
      {run.lab_id.startsWith("lab10") && (
        <>
          <h3>TMT headroom by pass</h3>
          {run.control_os_series.map((v, i) => (
            <div key={i}>
              Pass {i + 1}{" "}
              <meter min="0" max="80" value={run.experiment.value - (v || 0)} />{" "}
              {(run.experiment.value - (v || 0)).toFixed(1)} °C
            </div>
          ))}
        </>
      )}
    </section>
  );
}
