import { Tick } from "../lib/api";
export function DriftGuardianView({
  frame,
  inject,
}: {
  frame?: Tick;
  inject: (s: string) => void;
}) {
  return (
    <section className="panel">
      <small>WAFER METROLOGY</small>
      <h2>VM confidence gate</h2>
      <p>{frame?.state.vm_gate ?? "Reference · VM enabled"}</p>
      <meter
        min="0"
        max="6"
        high={3}
        optimum={0}
        value={frame?.state.mahalanobis ?? 0}
      />{" "}
      <span>
        Mahalanobis distance · {frame?.state.mahalanobis.toFixed(2) ?? "—"} /
        threshold 3
      </span>
      <p>
        <button disabled={!frame} onClick={() => inject("wet_clean")}>
          Simulate wet clean
        </button>
      </p>
    </section>
  );
}
