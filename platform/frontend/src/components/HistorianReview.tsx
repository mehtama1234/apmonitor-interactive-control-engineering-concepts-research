"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  assess,
  autoMap,
  explain,
  fields,
  labels,
  maxExportBytes,
  maxWindowSamples,
  parseCsv,
  selectWindow,
  required,
  summarize,
} from "../lib/historian";
import type { Csv, Mapping, WindowSummary } from "../lib/historian";

import { observations, revise } from "../lib/investigation";
import { shadowStudyExposureCsv } from "../lib/shadowStudyCsv";
import { shadowExposureBasisSha256 } from "../lib/shadowExposureBasis";
import type { Finding, Observation } from "../lib/investigation";
import {
  assertPlantCaseBundleSize,
  assertPlantCaseHistorySize,
  appendPlantCaseCorrection,
  canonicalPlantCaseJson,
  createPlantCaseHistory,
  createPlantCaseBundle,
  parsePlantCaseHistory,
  parsePlantCaseBundle,
  plantCaseHandoff,
} from "../lib/plantCase";
import {
  createPlantCasebook,
  maxPlantCasebookBytes,
  parsePlantCasebook,
} from "../lib/plantCasebook";
import type { PlantCasebookItem } from "../lib/plantCasebook";
import {
  beginLocalCaseDeletion,
  caseHistoryStorageKey,
  clearLocalCaseDeletion,
  getActivePlantCase,
  isLocalCaseDeleted,
  restoreWorkspaceRecordsUnderLock,
  setActivePlantCase,
  recoverPlantCaseLifecycleTransactions,
  readWorkspaceEvents,
  withPlantCaseHistoryLock,
  withPlantCaseLifecycleTransaction,
  withPlantCasebookLifecycleTransaction,
  workspaceEventOrderForCase,
  workspaceRecordsForCase,
} from "../lib/caseWorkspaceStore";
import type { WorkspaceEvent } from "../lib/caseWorkspaceStore";
import type { CaseWorkspace, PlantCaseBundle, PlantCaseHistory, WorkspaceRecord } from "../lib/plantCase";
import type { DriftAuditResult } from "../lib/driftAudit";

type RecordedFinding = Finding & { interpretation: string };
type Evidence = {
  name: string;
  sha256: string;
  mapping: Mapping;
  requestInPercent?: boolean;
  unit: string;
  loadUnit: string;
  window: WindowSummary;
  firstSample?: number;
  lastSample?: number;
  sourceSampleCount?: number;
};
type Action = {
  owner: string;
  finding: string;
  taken: string;
  time: number;
  target: number;
};
type ReviewEvent = {
  id: string;
  kind: "baseline_imported" | "independent_check" | "observation_recorded" | "action_recorded" | "followup_recorded";
  recordedAt: string;
  actor?: string;
  detail: string;
  sourceSha256: string[];
};
type DriftLink = {
  caseId: string;
  recordedAt: string;
  execution: "fastapi" | "offline-kernel";
  fallbackReason?: "remote-consent-disabled" | "insecure-remote-api" | "request-not-allowlisted" | "api-unavailable" | "api-error" | "incompatible-response";
  apiHostClass?: "local" | "remote";
  apiRequestAttempted?: boolean;
  engine?: string;
  engineVersion?: string;
  engineRevision?: string;
  engineMetadataSource?: "frontend-package" | "configured-api-headers";
  baselineSha256: string;
  currentSha256: string;
  result: DriftAuditResult;
};
type Review = {
  id: string;
  shadow?: {
    frozenAt: string;
    independent?: { reviewer: string; reviewerShift?: string; firstCheck: string; startedAt?: string; recordedAt: string; elapsedSeconds?: number; activeSeconds: number; exposureBasisSha256?: string };
  };
  baseline: Evidence;
  advice: ReturnType<typeof explain>;
  findings?: RecordedFinding[];
  action?: Action;
  events?: ReviewEvent[];
  checks: {
    evidence: Evidence;
    outcome: ReturnType<typeof assess>;
    observation: string;
    driftAudit?: DriftLink;
  }[];
};

function matchingDriftAudit(caseId: string, baseline: Evidence, current: Evidence): DriftLink | undefined {
  try {
    const value = JSON.parse(localStorage.getItem("control-os.latest-drift-audit.v1") || "null");
    const coversFullWindows = baseline.firstSample === 1 && current.firstSample === 1 &&
      baseline.lastSample === baseline.sourceSampleCount && current.lastSample === current.sourceSampleCount &&
      value?.result?.sampleCountBaseline === baseline.window.count &&
      value?.result?.sampleCountCurrent === current.window.count;
    if (value?.schema !== "control-os.drift-audit.v1" ||
        value.caseId !== caseId ||
        value.baselineSha256 !== baseline.sha256 || value.currentSha256 !== current.sha256 ||
        (value.loopId && value.loopId !== baseline.window.loop) ||
        baseline.window.loop !== current.window.loop ||
        !coversFullWindows || typeof value.result?.comparable !== "boolean") return undefined;
    return {
      caseId: value.caseId,
      recordedAt: value.recordedAt,
      execution: value.execution === "fastapi" ? "fastapi" : "offline-kernel",
      engine: typeof value.engine === "string" ? value.engine : undefined,
      engineVersion: typeof value.engineVersion === "string" ? value.engineVersion : undefined,
      engineRevision: typeof value.engineRevision === "string" ? value.engineRevision : undefined,
      engineMetadataSource: value.engineMetadataSource === "frontend-package" || value.engineMetadataSource === "configured-api-headers" ? value.engineMetadataSource : undefined,
      fallbackReason: typeof value.fallbackReason === "string" && ["remote-consent-disabled", "insecure-remote-api", "request-not-allowlisted", "api-unavailable", "api-error", "incompatible-response"].includes(value.fallbackReason)
        ? value.fallbackReason as DriftLink["fallbackReason"] : undefined,
      apiHostClass: value.apiHostClass === "local" || value.apiHostClass === "remote" ? value.apiHostClass : undefined,
      apiRequestAttempted: typeof value.apiRequestAttempted === "boolean" ? value.apiRequestAttempted : undefined,
      baselineSha256: value.baselineSha256,
      currentSha256: value.currentSha256,
      result: value.result as DriftAuditResult,
    };
  } catch {
    return undefined;
  }
}

const utc = (t: number) => new Date(t).toISOString();
function reviewEvent(kind: ReviewEvent["kind"], detail: string, actor?: string, sourceSha256: string[] = []): ReviewEvent {
  return { id: crypto.randomUUID(), kind, recordedAt: new Date().toISOString(), actor, detail, sourceSha256 };
}
const display = (n: number | null) =>
  n === null ? "Unavailable" : n.toFixed(3);

function shiftHandoff(c: Review): string {
  const { baseline: e, action, shadow } = c;
  const w = e.window;
  const lines = [
    "Shift handoff · " + w.loop, "Case " + c.id,
    e.name + " · samples " + (e.firstSample ?? 1) + "–" + (e.lastSample ?? w.count),
    w.sampleOrder ? "Elapsed time unavailable." : utc(w.start) + " through " + utc(w.end),
    "Baseline SHA-256 " + e.sha256, "",
    "Operating constraints and signal coverage",
    ...(["request", "selected", "stem", "mode", "quality"] as const)
      .map(f => labels[f] + " · " + (e.mapping[f] || "unmapped")),
    w.autoCount + " usable AUTO samples of " + w.count + ".",
    "", "Competing explanations",
    ...c.advice.hypotheses.map(h => h.name + " · " + h.evidence + " " + h.test),
    "", "Suggested first check", c.advice.action, ...(c.advice.firstCheckDetail ? [c.advice.firstCheckDetail] : []),
    "Independent first check · " + (shadow?.independent
      ? shadow.independent.reviewer + " · " + shadow.independent.firstCheck : "unrecorded"),
  ];
  for (const finding of c.findings ?? []) {
    lines.push("", "Investigation observation", observations[finding.observation],
      finding.reviewer + " · " + finding.recordedAt, finding.source, finding.interpretation);
  }
  if (action) {
    lines.push("", "Engineering disposition", action.owner + " · " + utc(action.time),
      action.finding, action.taken, "Target · " + action.target + "% reduction in mean absolute tracking error.");
    if (shadow?.independent && action.time < Date.parse(shadow.independent.recordedAt))
      lines.push("Historical replay · action preceded the recorded independent review.");
  } else lines.push("", "Open · awaiting the engineering disposition.");
  if (action && !c.checks.length) lines.push("Open · awaiting a comparable follow-up.");
  for (const check of c.checks) {
    lines.push("", check.evidence.name + " · " + check.outcome.status, check.outcome.reason,
      "Follow-up SHA-256 " + check.evidence.sha256,
      "Source samples " + (check.evidence.firstSample ?? 1) + "–" +
        (check.evidence.lastSample ?? check.evidence.window.count));
    if (check.driftAudit) lines.push(
      "Drift comparability · " + (check.driftAudit.result.comparable ? "comparable" : "non-comparable"),
      check.driftAudit.result.plainExplanation,
      "Drift audit recorded · " + check.driftAudit.recordedAt,
    );
    if (check.outcome.change !== null) lines.push("Observed reduction · " + check.outcome.change.toFixed(1) + "%");
    if (check.observation) lines.push("Shift observation · " + check.observation);
  }
  return lines.join("\n") + "\n";
}

type TrendWindow = { csv: Csv; first: number; last: number; choose?: (at: number) => void };

function SignalPlot({csv, first, last, choose, left, right, title, units}: TrendWindow & {
  left?: string; right?: string; title: string; units: string;
}) {
  const series = useMemo(() => [left, ...(right ? [right] : [])].map(header => {
    const col = csv.headers.indexOf(header ?? "");
    const buckets = Array.from({length: Math.min(240, csv.rows.length)}, () => ({
      min: Infinity, max: -Infinity, missing: false,
    }));
    let low = Infinity, high = -Infinity;
    csv.rows.forEach((row, i) => {
      const raw = row[col]?.trim(), n = Number(raw?.replace(",", "."));
      const bucket = buckets[Math.floor(i * buckets.length / csv.rows.length)];
      if (!raw || !Number.isFinite(n)) { bucket.missing = true; return; }
      bucket.min = Math.min(bucket.min, n); bucket.max = Math.max(bucket.max, n);
      low = Math.min(low, n); high = Math.max(high, n);
    });
    return { buckets, low, high };
  }), [csv, left, right]);
  const low = Math.min(...series.map(s => s.low)), high = Math.max(...series.map(s => s.high));
  const traces = series.map(({ buckets }) => {
    const y = (n: number) => high === low ? 30 : 58 - 56 * (n-low)/(high-low);
    let previous = false;
    return buckets.map((b, i) => {
      if (b.missing || !Number.isFinite(b.min)) {previous = false; return "";}
      const x = 239 * i / Math.max(1, buckets.length - 1);
      const segment = (previous ? "L" : "M") + x + " " + y(b.min) + "L" + x + " " + y(b.max);
      previous = true; return segment;
    }).join(" ");
  });
  return <figure>
    <svg viewBox="0 0 240 60" width="100%" height="90" preserveAspectRatio="none"
      aria-label={title + " across the recording"} role="img"
      onClick={choose ? event => {
        const rect = event.currentTarget.getBoundingClientRect();
        choose(1 + Math.round((event.clientX - rect.left) / rect.width * (csv.rows.length - 1)));
      } : undefined}>
      {choose && <rect x={240*(first-1)/csv.rows.length} width={240*Math.max(0,last-first+1)/csv.rows.length}
        height="60" fill="currentColor" opacity=".12"/>}
      {traces.map((d,i) => <path key={i} d={d} fill="none" stroke={i ? "#c77422" : "#168a98"}
        strokeWidth="1.5" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>)}
    </svg>
    <figcaption>{left || "Unmapped"} (teal){right ? " and " + right + " (orange)" : ""}, range {Number.isFinite(low) ? low + " to " + high : "unavailable"}{units}.
      {" "}Horizontal axis shows sample order. Missing readings leave breaks.
      {choose && " Click to center the selected window or enter sample numbers below."}</figcaption>
  </figure>;
}

function WindowOverview({ map, ...window }: TrendWindow & { map: Mapping }) {
  const [view, setView] = useState("process");
  const hasTravel = Boolean(map.selected && map.stem);
  const travel = view === "travel" && hasTravel;
  const command = view === "command" && Boolean(map.request);
  return <section>
    <label>Trend channels <select value={travel ? "travel" : command ? "command" : "process"}
      onChange={e => setView(e.target.value)}>
      <option value="process">Process value and setpoint</option>
      <option value="command" disabled={!map.request}>Process trend and controller output</option>
      <option value="travel" disabled={!hasTravel}>Selected output and measured travel (%)</option>
    </select></label>
    {!hasTravel && <p>Comparing actuator travel requires both selected output and measured position in percent of span.</p>}
    {travel
      ? <SignalPlot {...window} left={map.selected} right={map.stem} title="Selected output and measured travel" units="% of span"/>
      : <SignalPlot {...window} left={map.pv} right={map.sp} title="Process value and setpoint" units=""/>}
    {command && <SignalPlot {...window} left={map.request} title="Controller output" units=" (controller output source units)"/>}
  </section>;
}

function ReopenBaseline({ evidence }: { evidence: Evidence }) {
  const [csv, setCsv] = useState<Csv>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const first = evidence.firstSample ?? 1;
  const last = evidence.lastSample ?? first + evidence.window.count - 1;
  async function reopen(file: File) {
    setCsv(undefined); setError(""); setBusy(true);
    try {
      if (file.size > maxExportBytes) throw Error("Use an export under 32 MB.");
      const bytes = await file.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
      if (sha !== evidence.sha256) throw Error("This file differs from the recorded baseline. Choose the original export.");
      const parsed = parseCsv(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      setCsv(selectWindow(parsed, first, last));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  return <section>
    <label>Reopen baseline trend <input type="file" accept=".csv,text/csv" disabled={busy}
      onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void reopen(f); }} /></label>
    {error && <p role="alert">{error}</p>}
    {csv && <><p>Verified original export · samples {first}–{last}.</p>
      <WindowOverview csv={csv} map={evidence.mapping} first={1} last={csv.rows.length} />
      <button onClick={() => setCsv(undefined)}>Close baseline trend</button></>}
  </section>;
}

function ImportWindow({
  follow,
  pilot = false,
  initial,
  onImport,
}: {
  follow: boolean;
  pilot?: boolean;
  initial?: Evidence;
  onImport: (e: Evidence, observation: string) => void;
}) {
  const [file, setFile] = useState<{
      name: string;
      sha256: string;
      csv: Csv;
    } | null>(null),
    [map, setMap] = useState<Mapping>({});
  const [requestInPercent, setRequestInPercent] = useState(false);
  const [first, setFirst] = useState(1), [last, setLast] = useState(1);
  const [unit, setUnit] = useState(initial?.unit || ""),
    [loadUnit, setLoadUnit] = useState(initial?.loadUnit || ""),
    [observation, setObservation] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function load(bytes: ArrayBuffer, name: string) {
    setError("");
    setFile(null);
    const csv = parseCsv(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    );
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    const mapping = autoMap(csv.headers);
    for (const f of fields) {
      const saved = initial?.mapping[f];
      if (saved && csv.headers.includes(saved)) mapping[f] = saved;
    }
    setFile({
      name,
      csv,
      sha256: Array.from(new Uint8Array(hash), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join(""),
    });
    setMap(mapping);
    setRequestInPercent(false);
    setFirst(1);
    setLast(Math.min(csv.rows.length, maxWindowSamples));
  }
  async function select(file?: File, example = false) {
    if (!file && !example) return;
    setBusy(true);
    setFile(null);
    setError("");
    try {
      if (file && file.size > maxExportBytes)
        throw Error("Use an export under 32 MB.");
      const name = follow ? "follow-up.csv" : "baseline.csv";
      if (example) {
        const r = await fetch("./examples/loop-doctor/" + name);
        if (!r.ok) throw Error("Example unavailable.");
        await load(await r.arrayBuffer(), "Example " + name);
        setRequestInPercent(true);
        setUnit("kPa");
        setLoadUnit("t/h");
      } else if (file) await load(await file.arrayBuffer(), file.name);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="historian-import">
      <h3>{follow ? "Follow-up export" : "Baseline export"}</h3>
      <p>
        Upload one loop with time, PV and setpoint. Map output and feedback when available. Commas,
        semicolons and tabs are supported. Relative or local clocks allow
        sample-order review. Outcome comparison needs timezone-qualified time,
        loop identity and matching engineering units.
      </p>
      <label>
        {follow ? "Upload follow-up CSV" : "Upload baseline CSV"}{" "}
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={busy}
          onChange={(e) => {
            void select(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {!pilot && <button disabled={busy} onClick={() => void select(undefined, true)}>
        Load example {follow ? "follow-up" : "baseline"}
      </button>}
      {file && (
        <>
          <p>
            {file.name} · {file.csv.rows.length} samples
          </p>
          <fieldset>
            <legend>Event window</legend>
            <WindowOverview csv={file.csv} map={map} first={first} last={last} choose={at => {
              const width = Math.min(file.csv.rows.length, maxWindowSamples, Math.max(2, last-first+1));
              const start = Math.max(1, Math.min(file.csv.rows.length-width+1, at-Math.floor(width/2)));
              setFirst(start); setLast(start+width-1);
            }}/>
            <label>First sample (inclusive)
              <input type="number" min={1} max={file.csv.rows.length} value={first || ""}
                onChange={e => setFirst(Number(e.target.value))} />
            </label>
            <label>Last sample (inclusive)
              <input type="number" min={1} max={file.csv.rows.length} value={last || ""}
                onChange={e => setLast(Number(e.target.value))} />
            </label>
            <p>Select up to 30,000 samples. Source time at each boundary:{" "}
              {file.csv.rows[first - 1]?.[file.csv.headers.indexOf(map.timestamp || "")] || "—"} through{" "}
              {file.csv.rows[last - 1]?.[file.csv.headers.indexOf(map.timestamp || "")] || "—"}.
            </p>
          </fieldset>
          <div className="signal-map">
            {fields.map((f) => (
              <label key={f}>
                {labels[f]}
                {required.includes(f) ? " *" : ""}
                <select
                  value={map[f] || ""}
                  onChange={(e) => {
                    setMap({ ...map, [f]: e.target.value });
                    if (f === "request") setRequestInPercent(false);
                  }}
                >
                  <option value="">Unmapped</option>
                  {file.csv.headers.map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {map.request && <label>
            <input type="checkbox" checked={requestInPercent}
              onChange={e => setRequestInPercent(e.target.checked)} />
            Controller output is in percent of span (0–100)
          </label>}
          <label>
            Process value and setpoint unit{" "}
            <input
              placeholder="e.g. kPa"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
          </label>
          {map.load && (
            <label>
              Production-rate unit
              <input
                value={loadUnit}
                onChange={(e) => setLoadUnit(e.target.value)}
                placeholder="e.g. t/h"
              />
            </label>
          )}
          {follow && (
            <label>
              Follow-up observation or concurrent changes
              <textarea
                value={observation}
                onChange={(e) => setObservation(e.target.value)}
                placeholder="What did operations observe? Record any other work during this interval."
              />
            </label>
          )}
          <p>Use the same engineering units for process value and setpoint.</p>
          <button
            onClick={() => {
              try {
                if (map.load && !loadUnit.trim())
                  throw Error("Enter the production-rate unit.");
                const window = summarize(selectWindow(file.csv, first, last), map, { requestInPercent });
                if (!unit.trim()) window.mae = null;
                onImport(
                  {
                    name: file.name,
                    sha256: file.sha256,
                    mapping: map,
                    requestInPercent,
                    firstSample: first, lastSample: last,
                    sourceSampleCount: file.csv.rows.length,
                    unit: unit.trim(),
                    loadUnit: map.load ? loadUnit.trim() : "",
                    window,
                  },
                  observation.trim(),
                );
                setObservation("");
                setFile(null);
                setError("");
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            {follow ? "Evaluate outcome" : "Open case"}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function WindowFacts({ e }: { e: Evidence }) {
  const w = e.window;
  return (
    <details>
      <summary>
        {e.name} · {w.count} samples · {w.autoCount} usable AUTO samples
      </summary>
      <p>
        {w.sampleOrder ? "Sample order only. Elapsed time unavailable." :
          utc(w.start) + " through " + utc(w.end) + ". Median interval " + w.cadence + " s."}{" "}
        {w.badCount} samples flagged bad. Quality flag{" "}
        {w.qualityMapped ? "mapped" : "unavailable"}. Grade{" "}
        {w.grade || "unknown or mixed"}.
      </p>
      <p>
        Time-weighted mean absolute tracking error · {display(e.unit ? w.mae : null)} {e.unit}
      </p>
      <p className="digest">SHA-256 · {e.sha256}</p>
      {e.firstSample && <p>Source samples {e.firstSample}–{e.lastSample}</p>}
    </details>
  );
}
function ObservationForm({ record }: { record: (finding: Finding) => void }) {
  return <form onSubmit={event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const observation = String(data.get("observation")) as Observation;
    const reviewer = String(data.get("reviewer") ?? "").trim();
    const source = String(data.get("source") ?? "").trim();
    if (!Object.prototype.hasOwnProperty.call(observations, observation) || !reviewer || !source) return;
    record({ observation, reviewer, source, recordedAt: new Date().toISOString() });
    form.reset();
  }}>
    <h3>What did the check show?</h3>
    <p>Use evidence from the selected incident window. For travel, compare the selected command with independent position feedback and account for normal travel time.</p>
    <label>Observed relationship<select name="observation" required defaultValue="">
      <option value="" disabled>Select an observation</option>
      {Object.entries(observations).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    <label>Evidence source and event time<textarea required name="source" placeholder="Tag or log, time range, and what you saw. If unavailable, record what was missing." /></label>
    <label>Observation recorded by<input required name="reviewer" /></label>
    <button>Record observation</button>
  </form>;
}

function RecordAction({
  item,
  onSave,
}: {
  item: Review;
  onSave: (a: Action) => void;
}) {
  const [owner, setOwner] = useState(""),
    [finding, setFinding] = useState(""),
    [taken, setAction] = useState(""),
    [when, setTime] = useState(""),
    [target, setTarget] = useState(""),
    [err, setError] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const t = Date.parse(when);
        if (
          !/(Z|[+-]\d\d:\d\d)$/i.test(when) ||
          !Number.isFinite(t) ||
          t <= item.baseline.window.end
        ) {
          setError("Use a timestamp with timezone after the baseline ends.");
          return;
        }
        if (!owner.trim() || !finding.trim() || !taken.trim()) {
          setError("Describe the review, owner and actual disposition.");
          return;
        }
        const targetReduction = Number(target);
        if (!Number.isFinite(targetReduction) || targetReduction <= 0 || targetReduction > 100) {
          setError("Enter the team's agreed target as a percentage greater than 0 and no more than 100.");
          return;
        }
        onSave({
          owner: owner.trim(),
          finding: finding.trim(),
          taken: taken.trim(),
          time: t,
          target: targetReduction,
        });
      }}
    >
      <h3>Record the engineering decision</h3>
      <p>
        Record what the team actually did, including a decision to monitor.
        Agree on the error-reduction target before importing follow-up data.
      </p>
      <label>
        Action owner
        <input
          required
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
        />
      </label>
      <label>
        Finding or operator correction
        <textarea
          required
          value={finding}
          onChange={(e) => setFinding(e.target.value)}
        />
      </label>
      <label>
        Action actually taken
        <textarea
          required
          value={taken}
          onChange={(e) => setAction(e.target.value)}
        />
      </label>
      <label>
        Action timestamp (ISO with timezone)
        <input
          required
          placeholder="2026-01-01T12:00:00Z"
          value={when}
          onChange={(e) => setTime(e.target.value)}
        />
      </label>
      <label>
        Target reduction in mean absolute tracking error (%)
        <input
          type="number"
          required
          min=".01"
          max="100"
          step="any"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        />
      </label>
      <button>Record action</button>
      {err && <p role="alert">{err}</p>}
    </form>
  );
}
function IndependentCheck({ record }: {
  record: (reviewer: string, reviewerShift: string, firstCheck: string, startedAt: string, elapsedSeconds: number, activeSeconds: number) => void;
}) {
  const [reviewer, setReviewer] = useState("");
  const [reviewerShift, setReviewerShift] = useState("");
  const [firstCheck, setFirstCheck] = useState("");
  const [paused, setPaused] = useState(false);
  const startedAt = useRef(new Date().toISOString());
  const wallStarted = useRef(Date.now());
  const activeStarted = useRef(performance.now());
  const accumulatedActive = useRef(0);
  const togglePause = () => {
    if (paused) activeStarted.current = performance.now();
    else accumulatedActive.current += performance.now() - activeStarted.current;
    setPaused(!paused);
  };
  return <form onSubmit={event => {
    event.preventDefault();
    if (reviewer.trim() && reviewerShift.trim() && firstCheck.trim())
      record(reviewer.trim(), reviewerShift.trim(), firstCheck.trim(), startedAt.current,
        Math.max(1, Math.round((Date.now() - wallStarted.current) / 1000)),
        Math.max(1, Math.round((accumulatedActive.current + (paused ? 0 : performance.now() - activeStarted.current)) / 1000)));
  }}>
    <h3>Independent engineering review</h3>
    <p>Loop Doctor has saved its recommendation. Record the check you would make from the selected trend, including a decision to monitor or ask for more evidence.</p>
    <label>Reviewer<input required value={reviewer} onChange={e => setReviewer(e.target.value)} /></label>
    <label>Shift or crew during review<input required value={reviewerShift} onChange={e => setReviewerShift(e.target.value)} /></label>
    <label>Your independent first check<textarea required value={firstCheck} onChange={e => setFirstCheck(e.target.value)} /></label>
    <p>Elapsed and active review time are recorded separately. Pause the active timer during breaks or discussion.</p>
    <button type="button" onClick={togglePause}>{paused ? "Resume active timer" : "Pause active timer"}</button>
    <button disabled={!reviewer.trim() || !reviewerShift.trim() || !firstCheck.trim()}>Record and reveal recommendation</button>
  </form>;
}

export function HistorianReview({ pilot = false }: { pilot?: boolean } = {}) {
  const key = pilot ? "loop-doctor.shadow-pilot.v1" : "loop-doctor.cases.v1";
  const [shadowMode, setShadowMode] = useState(pilot);
  const [cases, setCases] = useState<Review[]>([]),
    [id, setId] = useState(""),
    [warning, setWarning] = useState(""),
    [ready, setReady] = useState(false),
    [recoveryBlocked, setRecoveryBlocked] = useState(false),
    [workspaceRevision, setWorkspaceRevision] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let onStorage: ((event: StorageEvent) => void) | undefined;
    const readSavedCases = (): Review[] => {
      const saved = JSON.parse(localStorage.getItem(key) || "[]");
      if (!Array.isArray(saved) || saved.some((v) => !v?.id || !v?.baseline?.window || !v?.advice || !Array.isArray(v.checks)))
        throw Error();
      return saved;
    };
    const initialize = async () => {
      if (!pilot) {
        try { await recoverPlantCaseLifecycleTransactions(key); }
        catch (error) {
          if (cancelled) return;
          setWarning("An interrupted Plant Case update could not be recovered. No new changes were made. " +
            String(error instanceof Error ? error.message : error));
          setRecoveryBlocked(true);
          setReady(true);
          return;
        }
      }
      try {
        const saved = readSavedCases();
        if (cancelled) return;
        setCases(saved);
        setId(saved.at(-1)?.id || "");
        if (!pilot) setActivePlantCase(saved.at(-1)?.id || "");
      } catch {
        if (!cancelled) setWarning("Saved cases could not be read. Export a copy of any new case for your records.");
      }
      if (cancelled) return;
      setReady(true);
      if (pilot) return;
      onStorage = (event: StorageEvent) => {
        const workspacePrefix = "control-os.case-workspaces.v1.";
        if (event.key?.startsWith(workspacePrefix)) {
          if (event.key.slice(workspacePrefix.length) === getActivePlantCase())
            setWorkspaceRevision((value) => value + 1);
          return;
        }
        if (event.key !== key) return;
        try {
          const saved = readSavedCases();
          setCases(saved);
          const fallbackId = saved.at(-1)?.id || "";
          setId((current) => saved.some((entry) => entry.id === current) ? current : fallbackId);
          const activeId = getActivePlantCase();
          if (activeId && !saved.some((entry) => entry.id === activeId)) setActivePlantCase(fallbackId);
          setWarning("");
        } catch {
          setWarning("Cases changed in another tab but could not be read. Export or reload before continuing.");
        }
      };
      window.addEventListener("storage", onStorage);
    };
    void initialize();
    return () => {
      cancelled = true;
      if (onStorage) window.removeEventListener("storage", onStorage);
    };
  }, []);
  async function ensureLifecycleRecovered(): Promise<boolean> {
    if (!recoveryBlocked || pilot) return true;
    try {
      await recoverPlantCaseLifecycleTransactions(key);
      setRecoveryBlocked(false);
      setWarning("");
      return true;
    } catch (error) {
      setWarning("An interrupted Plant Case update still needs recovery. No new changes were made. " +
        String(error instanceof Error ? error.message : error));
      return false;
    }
  }
  const item = cases.find((c) => c.id === id);
  const { workspaceRecords, workspaceRecordsError } = useMemo(() => {
    let records: Partial<Record<CaseWorkspace, WorkspaceRecord>> = {};
    let error = "";
    if (item && !pilot) {
      try { records = workspaceRecordsForCase(item.id); }
      catch (e) { error = e instanceof Error ? e.message : "Stored workspace history could not be read."; }
    }
    return { workspaceRecords: records, workspaceRecordsError: error };
  }, [item, pilot, workspaceRevision]);
  async function save(next: Review, restoringDeletedCase = false, caseLockHeld = false): Promise<boolean> {
    if (!caseLockHeld && !(await ensureLifecycleRecovered())) return false;
    const merge = (list: Review[]) => [
      ...list.filter((c) => c.id !== next.id),
      next,
    ];
    const persist = (): boolean => {
      if (!pilot && !restoringDeletedCase && isLocalCaseDeleted(next.id)) {
        setWarning("This case was removed from this browser. Re-import its Plant Case bundle to restore it.");
        return false;
      }
      const latest: Review[] = JSON.parse(localStorage.getItem(key) || "[]");
      const previous = cases.find((c) => c.id === next.id);
      if (
        JSON.stringify(latest.find((c) => c.id === next.id)) !==
        JSON.stringify(previous)
      ) {
        setCases(latest);
        setWarning(
          "Another tab updated this case. Review its latest entries before recording another decision.",
        );
        return false;
      }
      const all = merge(latest);
      localStorage.setItem(key, JSON.stringify(all));
      setCases(all);
      setId(next.id);
      if (!pilot) setActivePlantCase(next.id);
      setWarning("");
      return true;
    };
    try {
      if (caseLockHeld) return persist();
      if (!pilot) {
        if (!navigator.locks) {
          setWarning("This browser cannot safely save case changes across tabs. Download the case or use a browser with Web Locks.");
          return false;
        }
        return await navigator.locks.request(key, persist);
      }
      return navigator.locks ? await navigator.locks.request(key, persist) : persist();
    } catch {
      setWarning(
        "Browser storage is unavailable. Download this case before leaving.",
      );
      return false;
    }
  }
  function download(c: Review, mode: "json" | "handoff" | "study" = "json") {
    const content = mode === "handoff"
      ? shiftHandoff(c)
      : mode === "study"
        ? shadowStudyExposureCsv({
            caseId: c.id,
            reviewer: c.shadow?.independent?.reviewer ?? "",
            reviewerShift: c.shadow?.independent?.reviewerShift,
            startedAt: c.shadow?.independent?.startedAt,
            submittedAt: c.shadow?.independent?.recordedAt ?? "",
            elapsedSeconds: c.shadow?.independent?.elapsedSeconds,
            activeSeconds: c.shadow?.independent?.activeSeconds ?? NaN,
            evidenceRef: c.baseline.name + " (sha256:" + c.baseline.sha256 + ")",
            exposureBasisSha256: c.shadow?.independent?.exposureBasisSha256 ?? "",
          })
        : JSON.stringify({ version: 1, ...c }, null, 2);
    const mime = mode === "handoff"
      ? "text/plain;charset=utf-8"
      : mode === "study"
        ? "text/csv;charset=utf-8"
        : "application/json";
    const ext = mode === "handoff" ? "-handoff.txt" : mode === "study" ? "-study.csv" : ".json";
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "loop-review-" + c.id + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function downloadPlantCase(c: Review, mode: "json" | "handoff" | "history" | "casebook"): Promise<PlantCaseBundle | null> {
    try {
    if (!(await ensureLifecycleRecovered())) return null;
    let localEventOrder: string[] = [];
    const bundle = await withPlantCaseHistoryLock(c.id, key, async () => {
      const latestCases: Review[] = JSON.parse(localStorage.getItem(key) || "[]");
      if (JSON.stringify(latestCases.find((candidate) => candidate.id === c.id)) !== JSON.stringify(c) ||
          isLocalCaseDeleted(c.id))
        throw Error("This case changed or was removed in another tab. Reload its latest state before exporting.");
      const sources = [c.baseline, ...c.checks.map((check) => check.evidence)].map((e, i) => ({
        id: i === 0 ? "baseline" : "follow-up-" + i,
        name: e.name,
        sha256: e.sha256,
        window: {
          start: e.window.sampleOrder ? undefined : utc(e.window.start),
          end: e.window.sampleOrder ? undefined : utc(e.window.end),
          firstSample: e.firstSample,
          lastSample: e.lastSample,
          sourceSamples: e.sourceSampleCount,
        },
      }));
      const linked = workspaceRecordsForCase(c.id);
      localEventOrder = workspaceEventOrderForCase(c.id);
      const driftChecks = c.checks.filter((check) => check.driftAudit);
      const linkedDrift = driftChecks.at(-1)?.driftAudit;
      const workspaces = {
        ...linked,
        ...(linkedDrift && !linked.drift ? {
          drift: {
            status: linkedDrift.result.comparable ? "completed" as const : "inconclusive" as const,
            recordedAt: linkedDrift.recordedAt,
            sourceSha256: [...new Set(driftChecks.flatMap((check) => [check.driftAudit!.baselineSha256, check.driftAudit!.currentSha256]))],
            execution: linkedDrift.execution,
            result: {
              latest: linkedDrift.result,
              history: driftChecks.map((check, index) => ({
                id: `loop-doctor-drift:${c.id}:${index}:${check.driftAudit!.recordedAt}`,
                workspace: "drift" as const,
                recordedAt: check.driftAudit!.recordedAt,
                execution: check.driftAudit!.execution,
                engine: check.driftAudit!.engine,
                engineVersion: check.driftAudit!.engineVersion,
                engineRevision: check.driftAudit!.engineRevision,
                fallbackReason: check.driftAudit!.fallbackReason,
                apiHostClass: check.driftAudit!.apiHostClass,
                apiRequestAttempted: check.driftAudit!.apiRequestAttempted,
                status: check.driftAudit!.result.comparable ? "completed" as const : "inconclusive" as const,
                evidenceClass: "historical" as const,
                inputEvidenceClass: "historical" as const,
                inputEvidenceClassBasis: "matched historical source windows from the case evidence register",
                sourceSha256: [check.driftAudit!.baselineSha256, check.driftAudit!.currentSha256],
                assumptions: {
                  inputScope: `${check.driftAudit!.result.sampleCountBaseline} baseline samples and ${check.driftAudit!.result.sampleCountCurrent} current samples; their exact source windows are listed in the source evidence register.`,
                },
                result: check.driftAudit!.result,
              })),
            },
          },
        } : {}),
      };
      const timeline = Object.values(workspaces).flatMap((workspace) => {
        const result = workspace?.result as { history?: WorkspaceEvent[] } | undefined;
        return Array.isArray(result?.history) ? result.history : [];
      });
      const localOrder = new Map(localEventOrder.map((id, index) => [id, index]));
      const workspaceEventOrder = timeline
        .map((event, index) => ({ event, index, local: localOrder.get(event.id) }))
        .sort((a, b) => Date.parse(a.event.recordedAt) - Date.parse(b.event.recordedAt) ||
          (a.local !== undefined && b.local !== undefined ? a.local - b.local :
            a.local !== undefined ? -1 : b.local !== undefined ? 1 : a.index - b.index))
        .map(({ event }) => event.id);
      const registeredHashes = new Set(sources.map((source) => source.sha256.toLowerCase()));
      const linkedSources = new Map<string, { id: string; name: string; sha256: string }>();
      const workspaceEvents = Object.values(workspaces).flatMap((workspace) => {
        const result = workspace?.result as { history?: WorkspaceEvent[] } | undefined;
        return Array.isArray(result?.history) ? result.history : [];
      });
      for (const event of workspaceEvents) {
        for (const rawHash of event.sourceSha256) {
          const sha256 = rawHash.toLowerCase();
          if (registeredHashes.has(sha256) || linkedSources.has(sha256)) continue;
          const sourceLabel = typeof event.assumptions?.source === "string"
            ? event.assumptions.source.trim() : "";
          linkedSources.set(sha256, {
            id: "workspace-source-" + sha256,
            name: sourceLabel
              ? `${event.workspace} input · ${sourceLabel}`
              : `${event.workspace} input · name unavailable · ${sha256.slice(0, 12)}`,
            sha256,
          });
        }
      }
      return createPlantCaseBundle({
        caseId: c.id,
        createdAt: c.shadow?.frozenAt ??
          c.events?.find((event) => event.kind === "baseline_imported")?.recordedAt ??
          c.events?.[0]?.recordedAt ?? new Date().toISOString(),
        sources: [...sources, ...linkedSources.values()],
        record: { loop: c.baseline.window.loop, review: c },
        workspaces,
        workspaceEventOrder,
      });
    });
    if (mode === "casebook") return bundle;
    if (mode === "history") {
      await withPlantCaseHistoryLock(c.id, key, async () => {
        const latestCases: Review[] = JSON.parse(localStorage.getItem(key) || "[]");
        if (JSON.stringify(latestCases.find((candidate) => candidate.id === c.id)) !== JSON.stringify(c) ||
            isLocalCaseDeleted(c.id))
          throw Error("This case changed or was removed in another tab. Reload its latest state before recording a revision.");
        if (JSON.stringify(workspaceEventOrderForCase(c.id)) !== JSON.stringify(localEventOrder))
          throw Error("Linked workspace evidence changed in another tab. Retry the revision export after the case view refreshes.");
        const historyKey = caseHistoryStorageKey(c.id);
        const saved = localStorage.getItem(historyKey);
        let history;
        if (saved) {
          const prior = await parsePlantCaseHistory(saved);
          const latestRevision = prior.revisions.at(-1)!;
          if (latestRevision.bundle.bundleSha256.toLowerCase() === bundle.bundleSha256.toLowerCase()) {
            history = prior;
          } else {
            const actorRole = window.prompt("Your review role (declared, not authenticated):");
            if (!actorRole?.trim()) return null;
            const reason = window.prompt("Why is this case revision being recorded?");
            if (!reason?.trim()) return null;
            history = await appendPlantCaseCorrection(prior, bundle, {
              actorRole: actorRole.trim(),
              reason: reason.trim(),
              recordedAt: new Date().toISOString(),
            });
          }
        } else history = await createPlantCaseHistory(bundle);
        const content = JSON.stringify(history, null, 2) + "\n";
        assertPlantCaseHistorySize(new TextEncoder().encode(content).length);
        localStorage.setItem(historyKey, content);
        const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = "plant-case-history-" + c.id + ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
      setWarning("");
      return null;
    }
    const content = mode === "json" ? canonicalPlantCaseJson(bundle) : plantCaseHandoff(bundle);
    const url = URL.createObjectURL(new Blob([content], {
      type: mode === "json" ? "application/json" : "text/plain;charset=utf-8",
    }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "plant-case-" + c.id + (mode === "json" ? ".json" : "-handoff.txt");
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return null;
    } catch (e) {
      setWarning(String(e instanceof Error ? e.message : e));
      return null;
    }
  }
  async function importPlantCase(file?: File, suppliedHistory?: PlantCaseHistory, casebookTransactionHeld = false): Promise<boolean> {
    if (!file || pilot) return false;
    try {
      if (suppliedHistory) assertPlantCaseHistorySize(file.size);
      else assertPlantCaseBundleSize(file.size);
      const bundle = suppliedHistory?.revisions.at(-1)?.bundle ?? await parsePlantCaseBundle(await file.text());
      const review = bundle.record.review as Review | undefined;
      if (!review || review.id !== bundle.caseId || !review.baseline?.window ||
          !review.advice || !Array.isArray(review.checks))
        throw Error("Bundle is valid but does not contain a supported Loop Doctor review record.");
      if (review.shadow)
        throw Error("Shadow-evaluation records are governed by their study protocol and cannot be imported into ordinary case history. No local case was changed.");
      if (!casebookTransactionHeld && !(await ensureLifecycleRecovered())) return false;
      const applyImport = async () => {
        const revisionKey = caseHistoryStorageKey(bundle.caseId);
        if (suppliedHistory) {
          const localHistoryText = localStorage.getItem(revisionKey);
          if (localHistoryText) {
            const localHistory = await parsePlantCaseHistory(localHistoryText);
            const sharedLength = Math.min(localHistory.revisions.length, suppliedHistory.revisions.length);
            for (let index = 0; index < sharedLength; index += 1) {
              if (localHistory.revisions[index].revisionSha256 !== suppliedHistory.revisions[index].revisionSha256)
                throw Error("This case ID has a different local correction lineage. Export both histories and resolve their revisions before importing.");
            }
            if (localHistory.revisions.length > suppliedHistory.revisions.length)
              throw Error("This revision history is older than the local history. No local case was changed.");
          }
          localStorage.setItem(revisionKey, JSON.stringify(suppliedHistory));
        }
        const localCopy = cases.find((candidate) => candidate.id === review.id);
        if (localCopy && JSON.stringify(localCopy) !== JSON.stringify(review))
          throw Error("This case ID already has different local review entries. No local case was overwritten; compare or export the local case before importing this copy.");
        restoreWorkspaceRecordsUnderLock(bundle.caseId, bundle.workspaces, bundle.workspaceEventOrder);
        if (!(await save(review, true, true))) return false;
        clearLocalCaseDeletion(bundle.caseId);
        setId(bundle.caseId);
        setWarning("");
        return true;
      };
      const imported = casebookTransactionHeld ? await applyImport() :
        await withPlantCaseLifecycleTransaction(bundle.caseId, key, applyImport);
      return imported === true;
    } catch (e) {
      if (casebookTransactionHeld) throw e;
      setWarning(String(e instanceof Error ? e.message : e));
      return false;
    }
  }
  async function downloadPlantCasebook() {
    if (pilot || !(await ensureLifecycleRecovered())) return;
    const selected = cases.filter((entry) => !entry.shadow);
    if (!selected.length) {
      setWarning("There are no ordinary Plant Cases to include in the casebook.");
      return;
    }
    try {
      const items: PlantCasebookItem[] = [];
      for (const review of selected) {
        const bundle = await downloadPlantCase(review, "casebook");
        if (!bundle) throw Error("Casebook export stopped because a case changed or could not be snapshotted.");
        const rawHistory = localStorage.getItem(caseHistoryStorageKey(review.id));
        if (rawHistory) {
          const history = await parsePlantCaseHistory(rawHistory);
          if (history.revisions.at(-1)?.bundle.bundleSha256.toLowerCase() !== bundle.bundleSha256.toLowerCase())
            throw Error(`Record or download the current revision history for case ${review.id} before exporting the casebook.`);
          items.push({ bundle, history });
        } else items.push({ bundle });
      }
      const book = await createPlantCasebook(items);
      const content = JSON.stringify(book, null, 2) + "\n";
      const size = new TextEncoder().encode(content).length;
      if (size > maxPlantCasebookBytes) throw Error("Use a casebook under 64 MB.");
      const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `plant-casebook-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setWarning(`Exported ${items.length} ordinary cases with a consolidated shift handoff. Source CSV bytes are not included.`);
    } catch (error) {
      setWarning(String(error instanceof Error ? error.message : error));
    }
  }
  async function importPlantCasebook(file?: File) {
    if (!file || pilot) return;
    try {
      if (!Number.isSafeInteger(file.size) || file.size < 0 || file.size > maxPlantCasebookBytes)
        throw Error("Use a casebook under 64 MB.");
      const book = await parsePlantCasebook(await file.text());
      if (!(await ensureLifecycleRecovered())) return;
      let storedCases: Review[];
      try { storedCases = JSON.parse(localStorage.getItem(key) || "[]"); }
      catch { throw Error("Saved cases could not be read. No casebook entries were imported."); }
      if (!Array.isArray(storedCases) || JSON.stringify(storedCases) !== JSON.stringify(cases)) {
        setCases(Array.isArray(storedCases) ? storedCases : []);
        throw Error("Cases changed in another tab. Reload the case list and retry; no casebook entries were imported.");
      }
      const localById = new Map(storedCases.map((entry) => [entry.id, entry]));
      for (const item of book.cases) {
        const review = item.bundle.record.review as Review | undefined;
        if (!review || review.id !== item.bundle.caseId || !review.baseline?.window || !review.advice || !Array.isArray(review.checks))
          throw Error(`Casebook contains an unsupported review record: ${item.bundle.caseId}`);
        if (review.shadow) throw Error("Sealed shadow-evaluation records belong to their study protocol. No casebook entries were imported.");
        const local = localById.get(review.id);
        if (local && JSON.stringify(local) !== JSON.stringify(review))
          throw Error(`Case ID ${review.id} already has different local review entries. No casebook entries were imported.`);
        const savedHistoryText = localStorage.getItem(caseHistoryStorageKey(review.id));
        if (item.history && savedHistoryText) {
          const localHistory = await parsePlantCaseHistory(savedHistoryText);
          const shared = Math.min(localHistory.revisions.length, item.history.revisions.length);
          for (let index = 0; index < shared; index += 1)
            if (localHistory.revisions[index].revisionSha256 !== item.history.revisions[index].revisionSha256)
              throw Error(`Case ${review.id} has a conflicting local correction history. No casebook entries were imported.`);
          if (localHistory.revisions.length > item.history.revisions.length)
            throw Error(`Casebook history for ${review.id} is older than the local history. No casebook entries were imported.`);
        } else if (!item.history && savedHistoryText) {
          const localHistory = await parsePlantCaseHistory(savedHistoryText);
          if (localHistory.revisions.at(-1)?.bundle.bundleSha256.toLowerCase() !== item.bundle.bundleSha256.toLowerCase())
            throw Error(`Casebook omits a local correction history that differs from case ${review.id}. No casebook entries were imported.`);
        }
        const existingEvents = new Map(readWorkspaceEvents(review.id).map((event) => [event.id, event]));
        for (const record of Object.values(item.bundle.workspaces)) {
          const result = record.result as { history?: WorkspaceEvent[] } | undefined;
          for (const event of result?.history ?? []) {
            const previous = existingEvents.get(event.id);
            if (previous && JSON.stringify(previous) !== JSON.stringify(event))
              throw Error(`Case ${review.id} has a conflicting linked workspace event. No casebook entries were imported.`);
          }
        }
      }
      await withPlantCasebookLifecycleTransaction(book.cases.map((item) => item.bundle.caseId), key, async () => {
        for (const item of book.cases) {
          const payload = item.history ? JSON.stringify(item.history) : JSON.stringify(item.bundle);
          const fileName = item.history ? `plant-case-history-${item.bundle.caseId}.json` : `plant-case-${item.bundle.caseId}.json`;
          if (!(await importPlantCase(new File([payload], fileName, { type: "application/json" }), item.history, true)))
            throw Error(`Could not save case ${item.bundle.caseId}; the full casebook transaction rolled back. Check browser storage availability, then retry.`);
        }
        return true;
      });
      setWarning(`Imported ${book.cases.length} cases as one recoverable casebook transaction. Review the consolidated handoff and source-data policy before sharing further.`);
    } catch (error) {
      try {
        const saved = JSON.parse(localStorage.getItem(key) || "[]");
        if (Array.isArray(saved)) setCases(saved);
        setId(getActivePlantCase() ?? "");
      } catch { /* Preserve the original import error; startup recovery will report unreadable storage. */ }
      setWarning(String(error instanceof Error ? error.message : error));
    }
  }
  async function importPlantCaseHistory(file?: File) {
    if (!file || pilot) return;
    try {
      assertPlantCaseHistorySize(file.size);
      const history = await parsePlantCaseHistory(await file.text());
      await importPlantCase(file, history);
    } catch (error) {
      setWarning(String(error instanceof Error ? error.message : error));
    }
  }
  async function removeLocalCase(c: Review) {
    if (pilot || c.shadow || !window.confirm("Remove this case and its linked workspace history from this browser? Exported files and copies on other devices are not affected.")) return;
    if (!(await ensureLifecycleRecovered())) return;
    const remove = (): boolean => {
      let latest: Review[];
      try { latest = JSON.parse(localStorage.getItem(key) || "[]"); }
      catch { setWarning("Saved cases could not be read; nothing was removed."); return false; }
      if (JSON.stringify(latest.find((entry) => entry.id === c.id)) !== JSON.stringify(c)) {
        setCases(latest);
        setWarning("Another tab changed this case. Review its latest entries before removing it.");
        return false;
      }
      let history: { rollback: () => void } | undefined;
      let previous: string | null = null;
      try {
        previous = localStorage.getItem(key);
        history = beginLocalCaseDeletion(c.id);
        const remaining = latest.filter((entry) => entry.id !== c.id);
        localStorage.setItem(key, JSON.stringify(remaining));
        setCases(remaining);
        const nextId = remaining.at(-1)?.id ?? "";
        setId(nextId);
        let activePointerWarning = "";
        try {
          if (getActivePlantCase() === c.id) setActivePlantCase(nextId);
        } catch {
          activePointerWarning = "The case and history were removed, but the active-case pointer could not be updated. Select a case before running another analysis.";
        }
        setWarning(activePointerWarning);
        return true;
      } catch {
        try {
          history?.rollback();
          if (previous === null) localStorage.removeItem(key);
          else localStorage.setItem(key, previous);
          setWarning("Browser storage failed during removal. The case was restored where possible; reload and verify before retrying.");
        } catch {
          setWarning("Removal was incomplete because browser storage failed. The case is marked removed to prevent new linked history; reload and verify local storage.");
        }
        return false;
      }
    };
    try { await withPlantCaseLifecycleTransaction(c.id, key, remove); }
    catch (error) {
      setWarning(String(error instanceof Error ? error.message : "Browser storage is unavailable; the case was not confirmed removed."));
    }
  }
  return (
    <section className="panel historian">
      <small>{pilot ? "READ-ONLY · SEALED LOCAL SHADOW PILOT" : "READ-ONLY · HISTORIAN EXPORT"}</small>
      <h2>Loop review</h2>
      {!pilot && <p><a href="/study">Open paired shadow reviewer</a> · Requires a blinded bundle and an original empty study envelope.</p>}
      {pilot ? <p>
        This sealed pilot runs in this browser only. It makes no diagnosis API calls and has no plant connection. Case data stays on this device unless you export it; using real operating data prospectively still requires site approval.
      </p> : <p>
        Source rows stay in this browser. The case stores evidence summaries,
        file fingerprints, the team’s decision and follow-up observations on
        this device.
      </p>}
      <p>
        This is read-only decision support. Suggested checks are for qualified
        staff to review, not operating instructions or safety determinations;
        site procedures and personnel govern any action. Follow-up status reports
        the observed comparison and does not attribute a change to Loop Doctor.
      </p>
      {warning && <p role="alert">{warning}</p>}
      {ready && (
        <>
          <label>
            Case
            <select aria-label="Case" value={id} onChange={(e) => {
              const selected = e.target.value;
              setId(selected);
              if (!pilot) setActivePlantCase(selected);
            }}>
              <option value="">New case</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.baseline.window.loop} · {c.baseline.name} ·{" "}
                  {c.baseline.window.sampleOrder ? "Sample order" : utc(c.baseline.window.start)}
                </option>
              ))}
            </select>
          </label>
          {!pilot && <label>
            Import Plant Case Bundle JSON{" "}
            <input type="file" accept="application/json,.json" onChange={(e) => {
              void importPlantCase(e.target.files?.[0]);
              e.target.value = "";
            }} />
          </label>}
          {!pilot && <label>
            Import Plant Case Revision History JSON{" "}
            <input type="file" accept="application/json,.json" onChange={(e) => {
              void importPlantCaseHistory(e.target.files?.[0]);
              e.target.value = "";
            }} />
          </label>}
          {!pilot && <div className="casebook-controls">
            <button type="button" onClick={() => void downloadPlantCasebook()}>Download full casebook handoff (JSON)</button>
            <label>
              Import verified casebook JSON{" "}
              <input type="file" accept="application/json,.json" onChange={(e) => {
                void importPlantCasebook(e.target.files?.[0]);
                e.target.value = "";
              }} />
            </label>
            <small>Includes ordinary cases, matching recorded revision histories, and one combined shift handoff. It excludes source CSV bytes and sealed study cases.</small>
          </div>}
          {item ? (
            <div key={item.id}>
              <WindowFacts e={item.baseline} />
              <ReopenBaseline evidence={item.baseline} />
              {item.shadow && !item.shadow.independent ? (
                <IndependentCheck record={(reviewer, reviewerShift, firstCheck, startedAt, elapsedSeconds, activeSeconds) => {
                  const recordedAt = new Date().toISOString();
                  const nextReview = {
                    ...item, shadow: { frozenAt: item.shadow!.frozenAt,
                      independent: { reviewer, reviewerShift, firstCheck, startedAt, elapsedSeconds, activeSeconds, recordedAt } },
                    events: [...(item.events ?? []), reviewEvent("independent_check", firstCheck, reviewer, [item.baseline.sha256])],
                  };
                  void shadowExposureBasisSha256(nextReview).then((exposureBasisSha256) =>
                    save({ ...nextReview, shadow: { ...nextReview.shadow, independent: { ...nextReview.shadow.independent, exposureBasisSha256 } } })
                  ).catch(() => setWarning("Could not record the exposure evidence fingerprint; recommendation remains sealed."));
                }}/>
              ) : <>
              {item.shadow?.independent && <>
                <h3>Independent first check</h3>
                <p>{item.shadow.independent.reviewer} · {item.shadow.independent.firstCheck} · {item.shadow.independent.activeSeconds}s active review</p>
              </>}
              {!pilot && <section aria-label="Case decision timeline" className="hypothesis">
                <h3>Case decision timeline</h3>
                {(item.events ?? []).length ? <ol>
                  {item.events!.map((event) => <li key={event.id}>
                    <time dateTime={event.recordedAt}>{event.recordedAt}</time> · {event.kind}
                    {event.actor && <span> · {event.actor}</span>}
                    <p>{event.detail}</p>
                    {event.sourceSha256.length > 0 && <p>Source SHA-256 · {event.sourceSha256.join(" · ")}</p>}
                  </li>)}
                </ol> : <p>No decision events were recorded for this legacy case.</p>}
              </section>}
              <h3>Competing explanations</h3>
              {item.advice.hypotheses.map((h) => (
                <div className="hypothesis" key={h.name}>
                  <strong>{h.name}</strong>
                  <p>{h.evidence}</p>
                  <p>{h.test}</p>
                </div>
              ))}
              <h3>Suggested next check</h3>
                {item.advice.disposition && <p>{item.advice.disposition}</p>}
              <p>{item.advice.firstCheckDetail || item.advice.action}</p>
              {item.findings?.map((f, i) => <section key={i}>
                <h3>Investigation observation {i + 1}</h3>
                <p>{observations[f.observation]}</p><p>{f.source}</p>
                <p>{f.reviewer} · {f.recordedAt}</p><strong>{f.interpretation}</strong>
              </section>)}
              {!item.action && <ObservationForm record={f => {
                const previous = item.findings ?? [];
                const interpretation = revise([...previous, f]);
                void save({ ...item, findings: [...previous, { ...f, interpretation }],
                  events: [...(item.events ?? []), reviewEvent("observation_recorded", observations[f.observation] + " · " + f.source, f.reviewer, [item.baseline.sha256])] });
              }}/>}
              {item.action ? (
                <>
                  <h3>Recorded action</h3>
                  {item.shadow?.independent && <p>
                    {item.action.time < Date.parse(item.shadow.independent.recordedAt)
                      ? "Historical replay · the action preceded the recorded independent review."
                      : "The action timestamp follows the recorded independent review."}
                  </p>}
                  <p>
                    {item.action.owner} · {utc(item.action.time)}
                  </p>
                  <p>{item.action.finding}</p>
                  <p>{item.action.taken}</p>
                  <p>Success target · {item.action.target}% reduction</p>
                  <h3>
                    Outcome ·{" "}
                    {item.checks.at(-1)?.outcome.status || "Awaiting follow-up"}
                  </h3>
                  {item.checks.map((c, i) => (
                    <div className="hypothesis" key={i}>
                      <strong>{c.outcome.status}</strong>
                      <p>{c.outcome.reason}</p>
                      <p>
                        {display(item.baseline.window.mae)} →{" "}
                        {display(c.evidence.window.mae)}{" "}
                        {item.baseline.unit === c.evidence.unit
                          ? c.evidence.unit
                          : "(different units)"}
                        {c.outcome.change !== null
                          ? " · " + c.outcome.change.toFixed(1) + "% reduction"
                          : ""}
                      </p>
                      {c.observation && (
                        <p>Shift observation · {c.observation}</p>
                      )}
                      {c.driftAudit && (
                        <p>Matched Drift Guardian audit · {c.driftAudit.result.comparable ? "Comparable" : "Non-comparable; outcome gated to Inconclusive"} · {c.driftAudit.result.plainExplanation}</p>
                      )}
                      <WindowFacts e={c.evidence} />
                    </div>
                  ))}
                  <ImportWindow pilot={pilot}
                    follow
                    initial={item.baseline}
                    onImport={(e, observation) => {
                      const driftAudit = matchingDriftAudit(item.id, item.baseline, e);
                      if (
                        item.checks.some(
                          (c) =>
                            c.evidence.sha256 === e.sha256 &&
                            (c.evidence.firstSample ?? 1) === e.firstSample &&
                            (c.evidence.lastSample ?? c.evidence.window.count) === e.lastSample &&
                            JSON.stringify(c.evidence.mapping) ===
                              JSON.stringify(e.mapping) &&
                            c.evidence.unit === e.unit &&
                            c.evidence.loadUnit === e.loadUnit &&
                            (!driftAudit || (c.driftAudit?.recordedAt === driftAudit.recordedAt &&
                              c.driftAudit.baselineSha256 === driftAudit.baselineSha256 &&
                              c.driftAudit.currentSha256 === driftAudit.currentSha256)),
                        )
                      )
                        throw Error("This follow-up and its current comparability evidence are already recorded.");
                      const outcome =
                        item.baseline.unit !== e.unit ||
                        item.baseline.loadUnit !== e.loadUnit
                          ? {
                              status: "Inconclusive" as const,
                              reason: "Engineering units differ.",
                              change: null,
                            }
                          : assess(
                              item.baseline.window,
                              e.window,
                              item.action!.time,
                              item.action!.target,
                              driftAudit ? {
                                comparable: driftAudit.result.comparable,
                                reason: driftAudit.result.plainExplanation,
                              } : undefined,
                            );
                      save({
                        ...item,
                        checks: [
                          ...item.checks,
                          { evidence: e, outcome, observation, ...(driftAudit ? { driftAudit } : {}) },
                        ],
                        events: [...(item.events ?? []), reviewEvent(
                          "followup_recorded",
                          outcome.status + " · " + outcome.reason + (outcome.change === null ? "" : " · observed reduction " + outcome.change.toFixed(1) + "%"),
                          undefined,
                          [item.baseline.sha256, e.sha256],
                        )],
                      });
                    }}
                  />
                </>
              ) : (
                <RecordAction
                  item={item}
                  onSave={(action) => save({ ...item, action, events: [...(item.events ?? []), reviewEvent(
                    "action_recorded",
                    action.taken + " · owner " + action.owner + " · action time " + utc(action.time) + " · target " + action.target + "% reduction",
                    action.owner,
                    [item.baseline.sha256],
                  )] })}
                />
              )}
              <p role="note">
                Downloads can contain asset or loop names, tag labels, source file names, timestamped windows and aggregate operating statistics,
                reviewer or action-owner names, review notes, and linked analysis. Store and share them
                only under your site's data rules. Plant Case exports include source names, bounds, and fingerprints, but omit historian file contents; hashes do not grant permission to retain or share the source. The bundle digest detects content edits but does not authenticate the author or prove site approval.
              </p>
              <button onClick={() => download(item, "json")}>
                Download case record
              </button>
              <button onClick={() => void downloadPlantCase(item, "json")}>
                Download Plant Case Bundle (JSON)
              </button>
              <button onClick={() => void downloadPlantCase(item, "handoff")}>
                Download Plant Case Handoff (TXT)
              </button>
              {!pilot && !item.shadow && <button onClick={() => void downloadPlantCase(item, "history")}>
                Record or download Plant Case revision history (JSON)
              </button>}
              {!pilot && !item.shadow && <p>
                Revision history is an explicit snapshot: edits are included when you record or download the next revision. Later snapshots retain prior bundles and ask for a declared review role and reason. Role entries are not authenticated; the initial v1 case history and author are unavailable unless they were already recorded.
              </p>}
              <button onClick={() => download(item, "handoff")}>Download shift handoff</button>
              {!pilot && !item.shadow && <button onClick={() => void removeLocalCase(item)}>Remove case from this browser</button>}
                {item.shadow?.independent && (item.shadow.independent.startedAt && item.shadow.independent.reviewerShift?.trim() && Number.isFinite(item.shadow.independent.elapsedSeconds) && /^[a-f\d]{64}$/i.test(item.shadow.independent.exposureBasisSha256 ?? "")
                ? <button onClick={() => download(item, "study")}>Download unaided exposure row (CSV)</button>
                : <p>Saved first check lacks its exposure fingerprint, review shift, or separate elapsed-time data and cannot produce an auditable study row.</p>)}
                {item.shadow?.independent && <p role="note">This timed row records the check made before Loop Doctor's recommendation was revealed, so it is labeled unaided. It cannot stand in for an assisted review or establish a study pair.</p>}
              {!pilot && <section aria-label="Linked workspace audit" className="hypothesis">
                <h3>Linked workspace evidence</h3>
                <p>Each result is attached to this case with its execution mode and source fingerprints.</p>
                {workspaceRecordsError && <p role="alert">{workspaceRecordsError} Plant Case export is paused so missing history is not represented as an empty case.</p>}
                {(["crossLoop", "drift", "safety", "economic"] as CaseWorkspace[]).map((workspace) => {
                  const record = workspaceRecords[workspace] as WorkspaceRecord | undefined;
                  const result = record?.result as { history?: WorkspaceEvent[] } | undefined;
                  const history = result?.history ?? [];
                  return <details key={workspace}>
                    <summary>{workspace} · {record?.status ?? "not_run"} · {history.length} recorded {history.length === 1 ? "result" : "results"}</summary>
                    {history.length ? history.map((event) => <div key={event.id}>
                      <p>{event.recordedAt} · {event.status} · {event.execution === "fastapi" && event.engineMetadataSource === "configured-api-headers" ? "configured API" : event.execution} · {event.evidenceClass === "unavailable" ? "diagnosis result unavailable" : `result evidence ${event.evidenceClass}`}</p>
                      {!!event.result && typeof event.result === "object" &&
                        (event.result as { outcome?: unknown }).outcome === "request_rejected" &&
                        <p>Request rejected · HTTP {String((event.result as { httpStatus?: unknown }).httpStatus ?? "unknown")}</p>}
                      {event.fallbackReason && <p>Offline fallback reason · {event.fallbackReason}</p>}
                      {event.apiHostClass && <p>API boundary · {event.apiHostClass} API request {event.apiRequestAttempted ? "attempted" : "not attempted"}</p>}
                      <p>Input evidence · {typeof event.inputEvidenceClass === "string" ? event.inputEvidenceClass : typeof event.assumptions?.inputEvidenceClass === "string" ? event.assumptions.inputEvidenceClass : "not separately recorded"}</p>
                      <p>Input class basis · {typeof event.inputEvidenceClassBasis === "string" ? event.inputEvidenceClassBasis : typeof event.assumptions?.inputEvidenceClassBasis === "string" ? event.assumptions.inputEvidenceClassBasis : "not separately recorded"}</p>
                      {event.engine && <p>Engine · {event.engine} · v{event.engineVersion ?? "unknown"} · revision {event.engineRevision ?? "unreleased"}{event.engineMetadataSource === "configured-api-headers" ? " · API-reported metadata (not independently authenticated)" : event.engineMetadataSource === "frontend-package" ? " · local frontend package metadata" : ""}</p>}
                      <p>Source SHA-256 · {event.sourceSha256.length ? event.sourceSha256.join(" · ") : "No source file (synthetic input)"}</p>
                      {event.assumptions && <p>Assumptions · {JSON.stringify(event.assumptions)}</p>}
                    </div>) : <p>No result recorded for this workspace.</p>}
                  </details>;
                })}
              </section>}
              </>}
            </div>
          ) : (
            <>
            <label><input type="checkbox" checked={shadowMode} disabled={pilot} onChange={e => setShadowMode(e.target.checked)} />
              Shadow evaluation · record an independent first check before revealing advice</label>
            {shadowMode && <p role="note">
              This records a local shadow-evaluation workflow; it does not authorize a site study. Before using real operating data prospectively, obtain site approval for the protocol, eligibility, reviewer roles, data handling, and escalation process.
            </p>}
            <ImportWindow pilot={pilot}
              follow={false}
              onImport={(baseline) =>
                save({
                  id: crypto.randomUUID(),
                  ...(shadowMode ? {shadow: {frozenAt: new Date().toISOString()}} : {}),
                  baseline,
                  advice: explain(baseline.window),
                  checks: [],
                  events: [reviewEvent("baseline_imported", baseline.name + " · loop " + baseline.window.loop, undefined, [baseline.sha256])],
                })
              }
            />
            </>
          )}
        </>
      )}
    </section>
  );
}
