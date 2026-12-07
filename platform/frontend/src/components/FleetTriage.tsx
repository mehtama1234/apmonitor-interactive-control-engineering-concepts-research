import { useEffect, useState } from "react";
import { request, snapshot } from "../lib/api";
import { runDropzoneBatchTriage } from "../lib/caseVaultClient";

type Loop = { id: string; classification: string; pv: number[]; output: number[] };
type BatchTriageLoop = {
  tag: string;
  lpm: string;
  triage_bucket: string;
  tracking_mae: number;
  first_check: string;
  source_sha256?: string;
};
type BatchTriageReport = {
  connector: string;
  read_only: boolean;
  total_loops: number;
  actionable_count: number;
  manual_deferred_count: number;
  low_excitation_hold_count: number;
  healthy_count: number;
  loops: BatchTriageLoop[];
};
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
  const [batchReport, setBatchReport] = useState<BatchTriageReport | null>(null);
  const [batchError, setBatchError] = useState("");
  const [batchBusy, setBatchBusy] = useState(false);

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

  async function runConnectorTriage() {
    setBatchBusy(true);
    setBatchError("");
    try {
      const report = (await runDropzoneBatchTriage()) as BatchTriageReport;
      setBatchReport(report);
    } catch (e) {
      setBatchReport(null);
      setBatchError(e instanceof Error ? e.message : String(e));
    } finally {
      setBatchBusy(false);
    }
  }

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
    <div style={{ marginTop: "1rem", borderTop: "1px solid #2c4449", paddingTop: "0.75rem" }}>
      <small>READ-ONLY HISTORIAN CONNECTOR · BATCH TRIAGE</small>
      <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap", marginTop: "0.35rem" }}>
        <button type="button" onClick={() => void runConnectorTriage()} disabled={batchBusy}>
          {batchBusy ? "Scanning connector…" : "Run read-only connector triage"}
        </button>
        <small>Scans configured dropzone tags via <code>/api/v1/ingest/dropzone-triage</code> with SHA-256 pinning.</small>
      </div>
      {batchError && <p role="alert">{batchError}</p>}
      {batchReport && (
        <div style={{ marginTop: "0.5rem" }}>
          <div className="chips">
            <span>Connector · {batchReport.connector} (read-only)</span>
            <span>Actionable · {batchReport.actionable_count}</span>
            <span>Manual deferred · {batchReport.manual_deferred_count}</span>
            <span>Low-excitation hold · {batchReport.low_excitation_hold_count}</span>
            <span>Healthy · {batchReport.healthy_count}</span>
          </div>
          <ul>
            {batchReport.loops.slice(0, 6).map((item) => (
              <li key={item.tag}>
                <strong>{item.tag}</strong> [{item.triage_bucket} · {item.lpm.replaceAll("_", " ")}] MAE {item.tracking_mae.toFixed(2)} — {item.first_check}
                {item.source_sha256 ? <> · <code>{item.source_sha256.slice(0, 12)}</code></> : null}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  </section>;
}
