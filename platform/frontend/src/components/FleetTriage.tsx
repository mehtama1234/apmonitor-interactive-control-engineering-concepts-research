import { useEffect, useState } from "react";
import { request, snapshot } from "../lib/api";

type Loop = { id: string; classification: string; pv: number[]; output: number[] };
const checks: Record<string, string> = {
  healthy: "Confirm the trend stays within its operating tolerance.",
  manual_mode: "Check the operator's intent before assessing closed-loop response.",
  saturated: "Compare the requested output with the limit and selected command.",
  valve_stiction: "Check measured travel and instrument resolution before assigning friction.",
  oscillating_tuning: "Compare the controller configuration with upstream disturbance timing.",
  disturbance_coupled: "Check whether the upstream change precedes the process response.",
};

export function FleetTriage() {
  const [loops, setLoops] = useState<Loop[]>([]);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState("");
  const [source, setSource] = useState("Loading");
  useEffect(() => {
    let active = true;
    async function load() {
      let records: Loop[], origin: string;
      try {
        records = await request<Loop[]>("diagnose/fleet-demo");
        origin = "Diagnosis API";
      } catch {
        records = await snapshot<Loop[]>("fleet");
        origin = "Offline snapshot";
      }
      if (active) { setLoops(records); setSource(origin); }
    }
    load().catch(() => { if (active) setSource("Fleet unavailable"); });
    return () => { active = false; };
  }, []);
  const visible = loops.filter(loop => !filter || loop.classification === filter);
  const loop = visible.find(l => l.id === selected) ?? visible[0];
  return <section className="panel">
    <h2>Loop triage heatmap</h2>
    <p>{source} · {loops.length} simulated loops</p>
    <label>Filter by diagnosis{" "}
      <select value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">All loops</option>
        {Object.keys(checks).map(name => <option key={name} value={name}>{name.replaceAll("_", " ")}</option>)}
      </select>
    </label>
    <div className="fleet-map" aria-label="Simulated loop statuses">
      {visible.map(l => <button type="button" key={l.id} className={"fleet-cell " + l.classification}
        aria-pressed={l.id === loop?.id} onClick={() => setSelected(l.id)}
        aria-label={l.id + " " + l.classification.replaceAll("_", " ")}
        title={l.id + " · " + l.classification.replaceAll("_", " ")}>{l.id.slice(4)}</button>)}
    </div>
    {loop && <div aria-live="polite">
      <strong>{loop.id} · {loop.classification.replaceAll("_", " ")}</strong>
      <p>{checks[loop.classification]}</p>
      <p>{loop.pv.length} samples · PV {Math.min(...loop.pv).toFixed(1)}–{Math.max(...loop.pv).toFixed(1)} ·
        output {Math.min(...loop.output).toFixed(1)}–{Math.max(...loop.output).toFixed(1)}%</p>
    </div>}
  </section>;
}
