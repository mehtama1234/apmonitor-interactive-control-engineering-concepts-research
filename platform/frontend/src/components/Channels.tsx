import { Run } from "../lib/api";
export function Channels({ run }: { run: Run }) {
  const channels = Object.entries(run.channels).filter(
    ([k]) => !["passive_input", "step_input"].includes(k),
  );
  if (!channels.length) return null;
  const colors = ["#79c7fa", "#e8b46a", "#66ddbc", "#d9a6ee"];
  const values = channels.flatMap(([, a]) => a),
    lo = Math.min(...values),
    hi = Math.max(...values);
  return (
    <section className="panel">
      <h2>
        {channels[0][0] === "tariff"
          ? "Hourly tariff"
          : run.lab_id.startsWith("lab04")
            ? "Selector and reset tracking"
            : "Chamber metrology & prediction"}
      </h2>
      <svg
        viewBox="0 0 650 116"
        role="img"
        aria-label="Additional measured simulation channels"
      >
        <path d="M20 6V98H640" stroke="#597075" fill="none" />
        {channels.map(([k, a], j) => (
          <polyline
            key={k}
            fill="none"
            stroke={colors[j % 4]}
            strokeWidth="2"
            points={a
              .map(
                (v, i) =>
                  20 +
                  (620 * i) / Math.max(1, a.length - 1) +
                  "," +
                  (97 - (86 * (v - lo)) / (hi - lo || 1)),
              )
              .join(" ")}
          />
        ))}
      </svg>
      <div className="chips">
        {channels.map(([k], j) => (
          <small key={k} style={{ color: colors[j % 4] }}>
            {k.replaceAll("_", " ")}
          </small>
        ))}
      </div>
      <small>
        Range · {lo.toFixed(2)} to {hi.toFixed(2)}{" "}
        {channels[0][0] === "tariff"
          ? run.lab_id.startsWith("lab13")
            ? "USD/MWh"
            : "USD/kWh"
          : ""}
      </small>
    </section>
  );
}
