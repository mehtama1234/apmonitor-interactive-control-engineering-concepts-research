import { useEffect, useMemo, useState } from "react";
import { AlarmList, NetworkPath, type Alarm, type AlarmPriority } from "@mehtama1234/signal-desk-ui/industrial";
import { request, snapshot } from "../lib/api";
import { generateShiftHandoverBrief, runDropzoneBatchTriage } from "../lib/caseVaultClient";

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
type ShiftHandoverBrief = {
  schema: string;
  shift_label: string;
  unit_name: string;
  brief_sha256: string;
  summary: {
    total_loops: number;
    actionable_count: number;
    low_excitation_hold_count: number;
    manual_deferred_count: number;
    healthy_count: number;
  };
  markdown: string;
};
const checks: Record<string, string> = {
  healthy: "Confirm the trend stays within its operating tolerance.",
  manual_mode: "Check the operator's intent before assessing closed-loop response.",
  saturated: "Compare the requested output with the limit and selected command.",
  valve_stiction: "Check measured travel and instrument resolution before assigning friction.",
  oscillating_tuning: "Compare the controller configuration with upstream disturbance timing.",
  disturbance_coupled: "Check whether the upstream change precedes the process response.",
};

function priorityForClass(cls: string): AlarmPriority {
  if (cls === "saturated" || cls === "valve_stiction") return 1;
  if (cls === "oscillating_tuning" || cls === "disturbance_coupled") return 2;
  return 3;
}

export function FleetTriage() {
  const [loops, setLoops] = useState<Loop[]>([]);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState("");
  const [source, setSource] = useState("Loading");
  const [batchReport, setBatchReport] = useState<BatchTriageReport | null>(null);
  const [batchError, setBatchError] = useState("");
  const [batchBusy, setBatchBusy] = useState(false);
  const [handoverBrief, setHandoverBrief] = useState<ShiftHandoverBrief | null>(null);
  const [handoverBusy, setHandoverBusy] = useState(false);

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

  async function runShiftHandover() {
    if (!loops.length) return;
    setHandoverBusy(true);
    setBatchError("");
    try {
      const sampleLoops = loops.slice(0, 12).map((l) => {
        const spVal = l.pv.length ? l.pv.reduce((a, b) => a + b, 0) / l.pv.length : 50;
        return {
          tag: l.id,
          pv: l.pv,
          sp: l.pv.map(() => spVal),
          op: l.output,
          manual: l.classification === "manual_mode",
        };
      });
      const brief = (await generateShiftHandoverBrief({
        shift_label: "Day-to-Night Shift Handover",
        unit_name: "Simulated Plant Fleet",
        loops: sampleLoops,
      })) as ShiftHandoverBrief;
      setHandoverBrief(brief);
    } catch (e) {
      setHandoverBrief(null);
      setBatchError(e instanceof Error ? e.message : String(e));
    } finally {
      setHandoverBusy(false);
    }
  }

  const visible = loops.filter(loop => !filter || loop.classification === filter);
  const loop = visible.find(l => l.id === selected) ?? visible[0];

  const fleetAlarms = useMemo<Alarm[]>(() => {
    const abnormal = loops.filter((l) => l.classification !== "healthy").slice(0, 8);
    return abnormal.map((l) => ({
      id: `alm-${l.id}`,
      priority: priorityForClass(l.classification),
      what: `${l.id}: ${l.classification.replaceAll("_", " ")}`,
      where: `Simulated fleet · ${source}`,
      raised: "Live",
      state: "active",
      example: true,
    }));
  }, [loops, source]);

  const apiUp = source === "Diagnosis API";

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
    <div style={{ marginTop: "1rem", borderTop: "1px solid var(--line)", paddingTop: "0.75rem" }}>
      <small>READ-ONLY HISTORIAN CONNECTOR · BATCH TRIAGE &amp; SHIFT HANDOVER</small>
      <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap", marginTop: "0.35rem" }}>
        <button type="button" onClick={() => void runConnectorTriage()} disabled={batchBusy}>
          {batchBusy ? "Scanning connector…" : "Run read-only connector triage"}
        </button>
        <button type="button" onClick={() => void runShiftHandover()} disabled={handoverBusy || !loops.length}>
          {handoverBusy ? "Drafting brief…" : "Generate Shift-Handover Brief"}
        </button>
        <small>Scans dropzone tags via <code>/api/v1/ingest/dropzone-triage</code> or seals a shift brief via <code>/api/v1/ingest/shift-handover</code>.</small>
      </div>
      {batchError && <p role="alert">{batchError}</p>}
      {handoverBrief && (
        <div style={{ marginTop: "0.65rem", padding: "0.75rem", border: "1px solid var(--line)", borderRadius: "8px" }}>
          <div className="chips" style={{ marginBottom: "0.45rem" }}>
            <span>Schema · {handoverBrief.schema}</span>
            <span>SHA-256 · {handoverBrief.brief_sha256.slice(0, 12)}</span>
            <span>Actionable · {handoverBrief.summary.actionable_count}</span>
            <span>Healthy · {handoverBrief.summary.healthy_count}</span>
          </div>
          <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: "0.82rem" }}>{handoverBrief.markdown}</pre>
        </div>
      )}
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
    <div style={{ marginTop: "1.25rem", borderTop: "1px solid var(--line)", paddingTop: "1rem" }}>
      <NetworkPath
        title="Read-only Control OS telemetry & governance path"
        columns={["Historian", "Kernel", "Site Vault", "Operator"]}
        nodes={[
          { id: "HIST-RO", kind: "CSV / PI Web API", column: 0 },
          { id: "KERNEL", kind: apiUp ? "FastAPI Kernel" : "Browser TS Kernel", column: 1 },
          { id: "VAULT", kind: "SQLite RBAC Vault", column: 2 },
          { id: "STUDIO", kind: "Human Review", column: 3 },
        ]}
        links={[
          { from: "HIST-RO", to: "KERNEL", state: batchReport ? "up" : apiUp ? "up" : "slow", delay: batchReport ? "SHA-256 verified" : "offline snapshot" },
          { from: "KERNEL", to: "VAULT", state: apiUp ? "up" : "slow", delay: apiUp ? "append-only" : "local storage" },
          { from: "VAULT", to: "STUDIO", state: "up", delay: "read-only" },
        ]}
        initial="HIST-RO"
      />
    </div>
    {fleetAlarms.length > 0 && (
      <div style={{ marginTop: "1.25rem", borderTop: "1px solid var(--line)", paddingTop: "1rem" }}>
        <AlarmList
          title="Prioritized fleet triage alerts (simulated)"
          alarms={fleetAlarms}
          role="Control engineer"
          now="Session"
          shelveReasons={["Scheduled maintenance", "Upstream disturbance active", "Instrument check pending"]}
          shelveUntil={["Next shift", "2 hours", "After turnaround"]}
        />
      </div>
    )}
  </section>;
}
