"use client";

import { useEffect, useMemo, useState } from "react";
import { verifyPlantCaseBundle, type PlantCaseBundle } from "../lib/plantCase.ts";
import {
  fields, labels, maxExportBytes, parseCsv, selectWindow, summarize,
  type Csv, type Mapping,
} from "../lib/historian.ts";
import {
  appendShadowStudySession, type ShadowStudyAssignment, type ShadowStudyCase,
  type ShadowStudySessionInput, verifyShadowStudyCase,
} from "../lib/shadowStudyCase.ts";

function downloadJson(name: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2) + "\n"], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = name; anchor.click(); URL.revokeObjectURL(url);
}

type BaselineSource = {
  csv: Csv;
  mapping: Mapping;
  name: string;
  sha256: string;
  firstSample: number;
  lastSample: number;
  summary: ReturnType<typeof summarize>;
};

function objectValue(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined;
}

function TrendPreview({ source }: { source: BaselineSource }) {
  const [view, setView] = useState("process");
  const [page, setPage] = useState(0);
  const channels = useMemo(() => {
    if (view === "request") return [{ field: "request" as const, header: source.mapping.request, color: "#28c5d2" }];
    if (view === "actuator") return [
      { field: "selected" as const, header: source.mapping.selected, color: "#28c5d2" },
      { field: "stem" as const, header: source.mapping.stem, color: "#f1a95c" },
    ];
    if (view === "upstream") return [{ field: "upstream" as const, header: source.mapping.upstream, color: "#28c5d2" }];
    return [
      { field: "pv" as const, header: source.mapping.pv, color: "#28c5d2" },
      { field: "sp" as const, header: source.mapping.sp, color: "#f1a95c" },
    ];
  }, [source.mapping, view]);
  const chart = useMemo(() => {
    const count = Math.min(240, source.csv.rows.length);
    const buckets = channels.map(() => Array.from({ length: count }, () => ({ min: Infinity, max: -Infinity })));
    let low = Infinity;
    let high = -Infinity;
    source.csv.rows.forEach((row, rowIndex) => {
      const bucketIndex = Math.min(count - 1, Math.floor(rowIndex * count / source.csv.rows.length));
      channels.forEach((channel, channelIndex) => {
        const column = source.csv.headers.indexOf(channel.header ?? "");
        const raw = row[column]?.trim() ?? "";
        const value = Number(raw.replace(/^([+-]?\d+),(\d+(?:e[+-]?\d+)?)$/i, "$1.$2"));
        if (!raw || !Number.isFinite(value)) return;
        buckets[channelIndex][bucketIndex].min = Math.min(buckets[channelIndex][bucketIndex].min, value);
        buckets[channelIndex][bucketIndex].max = Math.max(buckets[channelIndex][bucketIndex].max, value);
        low = Math.min(low, value);
        high = Math.max(high, value);
      });
    });
    if (!Number.isFinite(low) || !Number.isFinite(high)) { low = 0; high = 1; }
    const y = (value: number) => high === low ? 80 : 145 - 130 * (value - low) / (high - low);
    const traces = buckets.map((series) => series.map((bucket, index) => {
      if (!Number.isFinite(bucket.min)) return "";
      const x = 20 + 760 * index / Math.max(1, series.length - 1);
      return `M${x} ${y(bucket.min)}L${x} ${y(bucket.max)}`;
    }).join(" "));
    return { low, high, traces };
  }, [channels, source.csv]);
  const pageSize = 25;
  const pageCount = Math.ceil(source.csv.rows.length / pageSize);
  const mappedFields = fields.filter((field) => source.mapping[field] && source.csv.headers.includes(source.mapping[field]!));
  const visibleRows = source.csv.rows.slice(page * pageSize, (page + 1) * pageSize);
  const title = view === "process" ? "Process value and setpoint" :
    view === "request" ? "Controller output" : view === "actuator" ? "Selected command and measured travel" : "Upstream pressure";
  return <section className="study-evidence">
    <h3>Verified baseline evidence</h3>
    <p>Source fingerprint matches the blinded case. Displaying original samples {source.firstSample}–{source.lastSample}; source rows stay in this browser.</p>
    <p>Registered source: {source.name} · SHA-256 {source.sha256}</p>
    <p>Loop {String(source.summary.loop)} · {source.summary.count} samples · {source.summary.autoCount} usable AUTO · {source.summary.badCount} quality-rejected · coverage {Math.round(source.summary.coverage * 100)}%.</p>
    <p>Window: {source.summary.sampleOrder ? "sample order; timestamps unavailable" : `${new Date(source.summary.start).toISOString()} through ${new Date(source.summary.end).toISOString()}`}</p>
    <dl>{mappedFields.map((field) => <div key={field}><dt>{labels[field]}</dt><dd>{source.mapping[field]}</dd></div>)}</dl>
    <label>Trend view <select value={view} onChange={(event) => setView(event.target.value)}>
      <option value="process">Process value and setpoint</option>
      {source.mapping.request && <option value="request">Controller output</option>}
      {source.mapping.selected && source.mapping.stem && <option value="actuator">Selected command and measured travel</option>}
      {source.mapping.upstream && <option value="upstream">Upstream pressure</option>}
    </select></label>
    <figure>
      <svg viewBox="0 0 800 170" width="100%" height="170" role="img" aria-label={`${title} across the baseline window`}>
        <path d="M20 15V145H780" fill="none" stroke="currentColor" opacity=".35" />
        {chart.traces.map((trace, index) => <path key={index} d={trace} fill="none" stroke={channels[index].color} strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
      </svg>
      <figcaption>{channels.map((channel) => `${labels[channel.field]} · ${channel.header}`).join("; ")} · displayed range {chart.low} to {chart.high}. Horizontal axis is sample order; missing readings leave gaps.</figcaption>
    </figure>
    <details>
      <summary>Inspect mapped source rows</summary>
      <p>Rows {page * pageSize + 1}–{Math.min((page + 1) * pageSize, source.csv.rows.length)} of {source.csv.rows.length} in the selected baseline window.</p>
      <div className="study-table-scroll"><table>
        <thead><tr><th>Source sample</th>{mappedFields.map((field) => <th key={field}>{labels[field]}<br /><small>{source.mapping[field]}</small></th>)}</tr></thead>
        <tbody>{visibleRows.map((row, index) => <tr key={page * pageSize + index}>
          <td>{source.firstSample + page * pageSize + index}</td>
          {mappedFields.map((field) => <td key={field}>{row[source.csv.headers.indexOf(source.mapping[field]!) ] || "—"}</td>)}
        </tr>)}</tbody>
      </table></div>
      <button disabled={page <= 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous rows</button>
      <button disabled={page + 1 >= pageCount} onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}>Next rows</button>
    </details>
  </section>;
}

export function ShadowStudyReviewer() {
  const [bundle, setBundle] = useState<PlantCaseBundle | null>(null);
  const [baselineSource, setBaselineSource] = useState<BaselineSource | null>(null);
  const [envelope, setEnvelope] = useState<ShadowStudyCase | null>(null);
  const [assignment, setAssignment] = useState<ShadowStudyAssignment | null>(null);
  const [startedAt, setStartedAt] = useState("");
  const [activeSeconds, setActiveSeconds] = useState(0);
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const [shift, setShift] = useState("");
  const [check, setCheck] = useState("");
  const [result, setResult] = useState<ShadowStudyCase | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = useMemo(() => !!bundle && !!baselineSource && !!envelope && envelope.sessions.length === 0 && envelope.status === "awaiting_review" && envelope.assignmentCapsules.length === 1, [bundle, baselineSource, envelope]);
  const advice = bundle?.record.review && typeof bundle.record.review === "object"
    ? (bundle.record.review as Record<string, unknown>).advice as Record<string, unknown> | undefined : undefined;

  useEffect(() => {
    if (!startedAt || pausedAt !== null || result) return;
    const timer = window.setInterval(() => setActiveSeconds((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, [startedAt, pausedAt, result]);

  async function load(file: File | undefined, kind: "bundle" | "envelope") {
    if (!file) return;
    setBusy(true); setError(""); setAssignment(null); setResult(null); setStartedAt("");
    try {
      const value: unknown = JSON.parse(await file.text());
      if (kind === "bundle") {
        const next = value as PlantCaseBundle;
        if (!(await verifyPlantCaseBundle(next))) throw Error("Plant Case integrity check failed.");
        setBundle(next); setBaselineSource(null);
      } else {
        const next = value as ShadowStudyCase;
        if (!(await verifyShadowStudyCase(next))) throw Error("Study envelope integrity check failed.");
        if (next.sessions.length !== 0 || next.status !== "awaiting_review") throw Error("Start each reviewer from the original empty envelope. Never import a prior reviewer’s result.");
        setEnvelope(next);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Could not read this JSON file."); }
    finally { setBusy(false); }
  }

  async function loadBaselineSource(file: File | undefined) {
    if (!file || !bundle) return;
    setBusy(true); setError(""); setBaselineSource(null); setAssignment(null); setResult(null); setStartedAt("");
    try {
      if (file.size > maxExportBytes) throw Error("Use the original baseline CSV under 32 MB.");
      const bytes = await file.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const review = objectValue(bundle.record.review);
      const baseline = objectValue(review?.baseline);
      const window = objectValue(baseline?.window);
      const mapping = objectValue(baseline?.mapping) as Mapping | undefined;
      if (!baseline || !window || !mapping || typeof baseline.sha256 !== "string" || typeof baseline.name !== "string")
        throw Error("The blinded case does not contain a usable baseline source record.");
      if (sha256 !== baseline.sha256.toLowerCase()) throw Error("This CSV does not match the baseline SHA-256. Choose the exact original export.");
      const registeredSources = bundle.sources.filter((source) => source.sha256.toLowerCase() === sha256);
      if (!registeredSources.length)
        throw Error("The baseline fingerprint is not registered in this Plant Case Bundle.");
      const csv = parseCsv(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      const count = Number(window.count);
      const firstSample = Number.isInteger(baseline.firstSample) ? Number(baseline.firstSample) : 1;
      const lastSample = Number.isInteger(baseline.lastSample) ? Number(baseline.lastSample) : firstSample + count - 1;
      if (!registeredSources.some((source) => source.window?.firstSample === firstSample &&
          source.window.lastSample === lastSample && source.window.sourceSamples === csv.rows.length))
        throw Error("The registered source window does not match the baseline sample bounds.");
      const selected = selectWindow(csv, firstSample, lastSample);
      const summary = summarize(selected, mapping, { requestInPercent: baseline.requestInPercent === true });
      if (!Number.isInteger(count) || summary.count !== count || summary.loop !== window.loop)
        throw Error("The original CSV does not reconstruct the baseline sample bounds recorded in the case.");
      setBaselineSource({ csv: selected, mapping, name: baseline.name, sha256, firstSample, lastSample, summary });
    } catch (e) { setError(e instanceof Error ? e.message : "Could not verify the original baseline CSV."); }
    finally { setBusy(false); }
  }

  function selectAssignment() {
    if (!ready || !bundle || !envelope) return;
    if (bundle.caseId !== envelope.caseId || bundle.createdAt !== envelope.blindedBundleCreatedAt || bundle.bundleSha256.toLowerCase() !== envelope.blindedBundleSha256.toLowerCase()) {
      setError("Blinded bundle and study envelope refer to different case evidence."); return;
    }
    setError(""); setAssignment(envelope.assignmentCapsules[0].assignment);
  }

  function begin() {
    if (!assignment) return;
        setStartedAt(new Date().toISOString()); setActiveSeconds(0); setPausedAt(null); setCheck("");
  }

  async function submit() {
    if (!assignment || !bundle || !envelope || !startedAt || !shift.trim() || !check.trim()) return;
    setBusy(true); setError("");
    try {
      const submittedAt = new Date().toISOString();
      const elapsedSeconds = Math.max(1, Math.round((Date.parse(submittedAt) - Date.parse(startedAt)) / 1000));
      const input: ShadowStudySessionInput = {
        sessionId: crypto.randomUUID(), assignmentRef: assignment.assignmentRef, arm: assignment.arm,
        reviewerCode: assignment.reviewerCode, reviewerShift: shift.trim(), firstCheck: check.trim(),
        startedAt, submittedAt, elapsedSeconds, activeSeconds: Math.max(1, Math.min(activeSeconds, elapsedSeconds)),
        adviceVisibleBeforeStart: assignment.arm === "assisted",
      };
      const next = await appendShadowStudySession(envelope, bundle, input);
      setResult(next);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not record this review."); }
    finally { setBusy(false); }
  }

  return <main className="study-review">
    <small>READ-ONLY · PAIRED SHADOW REVIEW</small>
    <h1>Paired study review</h1>
    <p>Use the original empty envelope issued for this reviewer only. The envelope carries a cryptographic assignment proof without the other reviewer’s assignment details. The two arms have different advice visibility: only the unaided check is independent of the recommendation. Plant Case metadata and the source trend are checked locally; this browser does not transmit case data.</p>
    <label>Blinded Plant Case Bundle JSON<input type="file" accept="application/json,.json" onChange={(e) => { void load(e.target.files?.[0], "bundle"); e.target.value = ""; }} /></label>
    {bundle && <label>Original baseline CSV<input type="file" accept=".csv,text/csv" disabled={busy || !!assignment} onChange={(e) => { void loadBaselineSource(e.target.files?.[0]); e.target.value = ""; }} /></label>}
    <label>Reviewer-specific empty envelope JSON<input type="file" accept="application/json,.json" onChange={(e) => { void load(e.target.files?.[0], "envelope"); e.target.value = ""; }} /></label>
    {bundle && envelope && <p role="status">{bundle.caseId === envelope.caseId && bundle.bundleSha256.toLowerCase() === envelope.blindedBundleSha256.toLowerCase() ? `Verified blinded case ${bundle.caseId}` : "The bundle and envelope do not match."}</p>}
    {baselineSource && <TrendPreview source={baselineSource} />}
    {error && <p role="alert">{error}</p>}
    {ready && !assignment && <section className="hypothesis">
      <button disabled={busy} onClick={selectAssignment}>Open assigned review</button>
    </section>}
    {assignment && !result && <section className="hypothesis">
      <h2>Assigned review</h2><p>Arm: <strong>{assignment.arm}</strong></p>
      {assignment.arm === "unaided"
        ? <p role="note"><strong>Unaided review:</strong> the recommendation is withheld. Record your independent first check before submitting.</p>
        : <p role="note"><strong>Assisted review:</strong> the recommendation is visible before the timer starts. Record your first check after reviewing it; this check is advice-exposed, not independent of the tool.</p>}
      {assignment.arm === "assisted" && <div aria-label="Decision support shown before timed review">
        <h3>Competing explanations</h3>
        {Array.isArray(advice?.hypotheses) && (advice!.hypotheses as Array<Record<string, unknown>>).map((h, i) => <div key={i}><strong>{String(h.name ?? "Hypothesis")}</strong><p>{String(h.evidence ?? "")}</p><p>{String(h.test ?? "")}</p></div>)}
        <h3>Suggested next check</h3><p>{String(advice?.firstCheckDetail ?? advice?.action ?? "No suggested check is available.")}</p>
        {typeof advice?.disposition === "string" && <p>{advice.disposition}</p>}
      </div>}
      {!startedAt ? <button onClick={begin}>Begin timed review</button> : <>
        <label>Reviewer shift<input value={shift} onChange={(e) => setShift(e.target.value)} /></label>
        <label>First check or explicit abstention<textarea value={check} onChange={(e) => setCheck(e.target.value)} /></label>
        <p>Elapsed timer runs from the explicit start. Active seconds can be paused while interrupted.</p>
        <button disabled={pausedAt !== null} onClick={() => { setPausedAt(Date.now()); }}>Pause active timer</button>
        <button disabled={pausedAt === null} onClick={() => setPausedAt(null)}>Resume active timer</button>
        <button disabled={busy || !shift.trim() || !check.trim()} onClick={() => void submit()}>Record review</button>
      </>}
    </section>}
    {result && <section role="status" className="hypothesis"><h2>Review recorded</h2><p>This file contains only this reviewer’s session. Return it to the study coordinator for offline merge and audit.</p><button onClick={() => downloadJson(`shadow-study-${result.caseId}-${assignment?.assignmentRef}.json`, result)}>Download session envelope</button></section>}
    <p><strong>Integrity limit:</strong> hashes detect changed bytes; they do not authenticate identity, consent, assignment concealment, screen visibility, or study approval. Do not use this workflow with real operating data without site approval and an approved protocol.</p>
  </main>;
}
