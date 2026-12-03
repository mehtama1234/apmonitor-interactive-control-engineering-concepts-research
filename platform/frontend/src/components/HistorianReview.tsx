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
import type { Finding, Observation } from "../lib/investigation";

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
};
type Action = {
  owner: string;
  finding: string;
  taken: string;
  time: number;
  target: number;
};
type Review = {
  id: string;
  shadow?: {
    frozenAt: string;
    independent?: { reviewer: string; firstCheck: string; recordedAt: string; activeSeconds: number };
  };
  baseline: Evidence;
  advice: ReturnType<typeof explain>;
  findings?: RecordedFinding[];
  action?: Action;
  checks: {
    evidence: Evidence;
    outcome: ReturnType<typeof assess>;
    observation: string;
  }[];
};

const utc = (t: number) => new Date(t).toISOString();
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
    [target, setTarget] = useState("20"),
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
        onSave({
          owner: owner.trim(),
          finding: finding.trim(),
          taken: taken.trim(),
          time: t,
          target: Number(target),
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
  record: (reviewer: string, firstCheck: string, activeSeconds: number) => void;
}) {
  const [reviewer, setReviewer] = useState("");
  const [firstCheck, setFirstCheck] = useState("");
  const started = useRef(performance.now());
  return <form onSubmit={event => {
    event.preventDefault();
    if (reviewer.trim() && firstCheck.trim())
      record(reviewer.trim(), firstCheck.trim(), Math.max(1, Math.round((performance.now() - started.current) / 1000)));
  }}>
    <h3>Independent engineering review</h3>
    <p>Loop Doctor has saved its recommendation. Record the check you would make from the selected trend, including a decision to monitor or ask for more evidence.</p>
    <label>Reviewer<input required value={reviewer} onChange={e => setReviewer(e.target.value)} /></label>
    <label>Your independent first check<textarea required value={firstCheck} onChange={e => setFirstCheck(e.target.value)} /></label>
    <p>Active review time is recorded when you reveal the recommendation.</p>
    <button disabled={!reviewer.trim() || !firstCheck.trim()}>Record and reveal recommendation</button>
  </form>;
}

export function HistorianReview({ pilot = false }: { pilot?: boolean } = {}) {
  const key = pilot ? "loop-doctor.shadow-pilot.v1" : "loop-doctor.cases.v1";
  const [shadowMode, setShadowMode] = useState(pilot);
  const [cases, setCases] = useState<Review[]>([]),
    [id, setId] = useState(""),
    [warning, setWarning] = useState(""),
    [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "[]");
      if (
        !Array.isArray(saved) ||
        saved.some(
          (v) =>
            !v?.id ||
            !v?.baseline?.window ||
            !v?.advice ||
            !Array.isArray(v.checks),
        )
      )
        throw Error();
      setCases(saved);
      setId(saved.at(-1)?.id || "");
    } catch {
      setWarning(
        "Saved cases could not be read. Export a copy of any new case for your records.",
      );
    }
    setReady(true);
  }, []);
  const item = cases.find((c) => c.id === id);
  async function save(next: Review) {
    const merge = (list: Review[]) => [
      ...list.filter((c) => c.id !== next.id),
      next,
    ];
    const persist = () => {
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
        return;
      }
      const all = merge(latest);
      localStorage.setItem(key, JSON.stringify(all));
      setCases(all);
      setId(next.id);
      setWarning("");
    };
    try {
      if (navigator.locks) await navigator.locks.request(key, persist);
      else persist();
    } catch {
      setCases(merge(cases));
      setId(next.id);
      setWarning(
        "Browser storage is unavailable. Download this case before leaving.",
      );
    }
  }
  function shadowStudyCsv(c: Review): string {
    const ind = c.shadow?.independent;
    if (!ind) return "";
    const secs = Math.max(1, Math.round(ind.activeSeconds));
    const endMs = Date.parse(ind.recordedAt);
    const startIso = new Date(endMs - secs * 1000).toISOString();
    const esc = (v: string) => '"' + v.replace(/"/g, '""') + '"';
    const header = "case,reviewer,arm,started_at,submitted_at,active_seconds,judgment,evidence_ref,adjudicator";
    const row = [
      c.baseline.window.loop + ":" + c.id.slice(0, 8),
      ind.reviewer,
      "assisted",
      startIso,
      ind.recordedAt,
      String(secs),
      "",
      c.baseline.name + " (sha256:" + c.baseline.sha256.slice(0, 12) + ")",
      "",
    ].map(esc).join(",");
    return header + "\n" + row + "\n";
  }
  function download(c: Review, mode: "json" | "handoff" | "study" = "json") {
    const content = mode === "handoff"
      ? shiftHandoff(c)
      : mode === "study"
        ? shadowStudyCsv(c)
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
  return (
    <section className="panel historian">
      <small>READ-ONLY · HISTORIAN EXPORT</small>
      <h2>Loop review</h2>
      <p>
        Source rows stay in this browser. The case stores evidence summaries,
        file fingerprints, the team’s decision and follow-up observations on
        this device.
      </p>
      {warning && <p role="alert">{warning}</p>}
      {ready && (
        <>
          <label>
            Case
            <select aria-label="Case" value={id} onChange={(e) => setId(e.target.value)}>
              <option value="">New case</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.baseline.window.loop} · {c.baseline.name} ·{" "}
                  {c.baseline.window.sampleOrder ? "Sample order" : utc(c.baseline.window.start)}
                </option>
              ))}
            </select>
          </label>
          {item ? (
            <div key={item.id}>
              <WindowFacts e={item.baseline} />
              <ReopenBaseline evidence={item.baseline} />
              {item.shadow && !item.shadow.independent ? (
                <IndependentCheck record={(reviewer, firstCheck, activeSeconds) => save({
                  ...item, shadow: { frozenAt: item.shadow!.frozenAt,
                    independent: { reviewer, firstCheck, activeSeconds, recordedAt: new Date().toISOString() } },
                })}/>
              ) : <>
              {item.shadow?.independent && <>
                <h3>Independent first check</h3>
                <p>{item.shadow.independent.reviewer} · {item.shadow.independent.firstCheck} · {item.shadow.independent.activeSeconds}s active review</p>
              </>}
              <h3>Competing explanations</h3>
              {item.advice.hypotheses.map((h) => (
                <div className="hypothesis" key={h.name}>
                  <strong>{h.name}</strong>
                  <p>{h.evidence}</p>
                  <p>{h.test}</p>
                </div>
              ))}
              <h3>Suggested next action</h3>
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
                void save({ ...item, findings: [...previous, { ...f, interpretation }] });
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
                      <WindowFacts e={c.evidence} />
                    </div>
                  ))}
                  <ImportWindow pilot={pilot}
                    follow
                    initial={item.baseline}
                    onImport={(e, observation) => {
                      if (
                        item.checks.some(
                          (c) =>
                            c.evidence.sha256 === e.sha256 &&
                            (c.evidence.firstSample ?? 1) === e.firstSample &&
                            (c.evidence.lastSample ?? c.evidence.window.count) === e.lastSample &&
                            JSON.stringify(c.evidence.mapping) ===
                              JSON.stringify(e.mapping) &&
                            c.evidence.unit === e.unit &&
                            c.evidence.loadUnit === e.loadUnit,
                        )
                      )
                        throw Error("This follow-up is already recorded.");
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
                            );
                      save({
                        ...item,
                        checks: [
                          ...item.checks,
                          { evidence: e, outcome, observation },
                        ],
                      });
                    }}
                  />
                </>
              ) : (
                <RecordAction
                  item={item}
                  onSave={(action) => save({ ...item, action })}
                />
              )}
              <button onClick={() => download(item, "json")}>
                Download case record
              </button>
              <button onClick={() => download(item, "handoff")}>Download shift handoff</button>
              {item.shadow?.independent && (
                <button onClick={() => download(item, "study")}>Download study row (CSV)</button>
              )}
              </>}
            </div>
          ) : (
            <>
            <label><input type="checkbox" checked={shadowMode} disabled={pilot} onChange={e => setShadowMode(e.target.checked)} />
              Shadow evaluation · record an independent first check before revealing advice</label>
            <ImportWindow pilot={pilot}
              follow={false}
              onImport={(baseline) =>
                save({
                  id: crypto.randomUUID(),
                  ...(shadowMode ? {shadow: {frozenAt: new Date().toISOString()}} : {}),
                  baseline,
                  advice: explain(baseline.window),
                  checks: [],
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
