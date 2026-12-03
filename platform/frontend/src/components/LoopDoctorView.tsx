import { useState } from "react";
import { Run } from "../lib/api";
import { FleetTriage } from "./FleetTriage";
import { UnitCrossLoop } from "./UnitCrossLoop";
export function LoopDoctorView({ run }: { run: Run }) {
  const [g, setG] = useState([1, 2, 2, 1]),
    [feed, setFeed] = useState(15);
  const det = g[0] * g[3] - g[1] * g[2],
    diag = (g[0] * g[3]) / det;
  return (
    <>
      <FleetTriage />
      <UnitCrossLoop />
      <section className="panel grid2">
        <div>
          <h2>Gain pairing</h2>
          <div className="matrix">
            {g.map((v, i) => (
              <input
                aria-label={"Gain " + (i + 1)}
                key={i}
                type="number"
                value={v}
                onChange={(e) =>
                  setG(g.map((n, j) => (j === i ? Number(e.target.value) : n)))
                }
              />
            ))}
          </div>
        </div>
        <div>
          <h2>Relative gain array</h2>
          {det ? (
            <div className="matrix">
              {[diag, 1 - diag, 1 - diag, diag].map((v, i) => (
                <b className={v < 0 ? "bad" : "good"} key={i}>
                  {v.toFixed(2)}
                </b>
              ))}
            </div>
          ) : (
            <p>Singular gain matrix</p>
          )}
        </div>
        <label>
          Fresh feed step · {feed}%{" "}
          <input
            type="range"
            value={feed}
            min="0"
            max="35"
            onChange={(e) => setFeed(+e.target.value)}
          />
        </label>
        <p>
          Recycle surge at 17% conversion ·{" "}
          {((((1 + feed / 100) * 0.83) / 0.17 / 4 - 1) * 100).toFixed(1)}%
        </p>
      </section>
      {run.channels.passive_input && (
        <section className="panel">
          <h2>Passive log and planned step</h2>
          <svg
            viewBox="0 0 360 125"
            role="img"
            aria-label="Input change versus level change"
          >
            <path d="M20 100H340 M160 112V8" stroke="#74858a" />
            {run.channels.passive_input.map((u, i) =>
              i % 3 ? null : (
                <circle
                  key={i}
                  cx={160 + u * 650}
                  cy={100 - (run.naive_series[i] || 0) * 290}
                  r="1.5"
                  fill="#e69c71"
                />
              ),
            )}
            <line
              x1="160"
              y1="100"
              x2={160 + run.experiment.value * 650}
              y2={100 - (run.control_os_series.at(-1) || 0) * 290}
              stroke="#5ce4bf"
            />
          </svg>
        </section>
      )}
    </>
  );
}
