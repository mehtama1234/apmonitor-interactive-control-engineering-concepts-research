import { Tick } from "../lib/api";
export function EconomicTwinView({
  frame,
  inject,
}: {
  frame?: Tick;
  inject: (s: string) => void;
}) {
  return (
    <section className="panel">
      <small>CONTINGENCY SIMULATOR</small>
      <h2>Dispatch & reserve</h2>
      <p>
        Generator trip draws on stored energy. A delay shift changes the model
        delay by 35%.
      </p>
      <div className="chips">
        <button disabled={!frame} onClick={() => inject("generator_trip")}>
          Simulate generator trip
        </button>
        <button disabled={!frame} onClick={() => inject("delay_shift")}>
          Simulate delay shift
        </button>
      </div>
      <p>
        {frame
          ? "Active fault · " + frame.state.fault
          : "Connect the backend to inject a live contingency."}
      </p>
    </section>
  );
}
