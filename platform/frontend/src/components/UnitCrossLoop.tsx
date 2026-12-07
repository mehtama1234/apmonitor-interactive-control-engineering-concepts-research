"use client";
import { useState } from "react";
import { ProcessSchematic } from "@mehtama1234/signal-desk-ui/industrial";
import { appendWorkspaceEventStatus, getActivePlantCase } from "../lib/caseWorkspaceStore";
import { diagnoseWithFallback, DiagnosisExecution } from "../lib/api";
import { assertCounterfactualResponse, assertCrossLoopResponse } from "../lib/diagnosisResponse";
import { recordRejectedDiagnosis, rejectedDiagnosisStorageNotice } from "../lib/diagnosisRejection";
import {
  analyzeUnitCsv,
  counterfactualInputScopeFromCsv,
  counterfactualPayloadFromCsv,
  crossLoopPayloadWithScopeFromCsv,
  CounterfactualResult,
  formatUnitHandoffJson,
  formatUnitHandoffText,
  simulateFeedforwardRemediation,
  UnitAnalysis,
} from "../lib/multiLoop";

type InputEvidenceClass = "simulated" | "historical" | "observed";

async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const bytes = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return "unavailable-in-context";
}

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

import { InteractiveTrendChart } from "./InteractiveTrendChart";

function CounterfactualChart({ rem }: { rem: CounterfactualResult }) {
  const excursionIndices =
    rem.safetyHi !== null
      ? rem.naiveY.reduce<number[]>((acc, v, i) => (v > rem.safetyHi! ? [...acc, i] : acc), [])
      : [];
  return (
    <InteractiveTrendChart
      ariaLabel={`Counterfactual trajectory for ${rem.target}`}
      ceiling={rem.safetyHi}
      ceilingLabel="Layer C safety ceiling"
      highlightIndices={excursionIndices}
      highlightLabel="Reactive PI above ceiling"
      series={[
        { label: "SP", values: rem.sp, color: "#7e979c", dashed: true, strokeWidth: 1.2 },
        { label: "Reactive PI", values: rem.naiveY, color: "#eda780", strokeWidth: 1.8 },
        { label: "Candidate response (simulated)", values: rem.controlOsY, color: "#5ce4bf", strokeWidth: 2.0 },
      ]}
    />
  );
}

export function UnitCrossLoop() {
  const activeCase = getActivePlantCase();
  const [analysis, setAnalysis] = useState<UnitAnalysis | null>(null);
  const [execution, setExecution] = useState<DiagnosisExecution>("offline-kernel");
  const [remediationExecution, setRemediationExecution] = useState<DiagnosisExecution>("offline-kernel");
  const [rawText, setRawText] = useState("");
  const [sourceSha256, setSourceSha256] = useState("");
  const [remediation, setRemediation] = useState<CounterfactualResult | null>(null);
  const [activePair, setActivePair] = useState<{
    source: string;
    target: string;
    lead: number;
  } | null>(null);
  const [useShield, setUseShield] = useState(true);
  const [safetyHiInput, setSafetyHiInput] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [uploadEvidenceClass, setUploadEvidenceClass] = useState<InputEvidenceClass>("historical");
  const [sourceEvidenceClass, setSourceEvidenceClass] = useState<InputEvidenceClass>("historical");
  const [sourceEvidenceClassBasis, setSourceEvidenceClassBasis] = useState("basis not recorded");
  const [error, setError] = useState("");

  async function loadText(text: string, name: string, evidenceClass: InputEvidenceClass, evidenceClassBasis: string) {
    const caseIdAtStart = getActivePlantCase();
    let sourceSha = "";
    let inputScope = "";
    try {
      setError("");
      setRemediation(null);
      setActivePair(null);
      const offline = analyzeUnitCsv(text);
      const parsed = crossLoopPayloadWithScopeFromCsv(text);
      const { payload } = parsed;
      inputScope = parsed.inputScope;
      sourceSha = await sha256Hex(text);
      const response = await diagnoseWithFallback(
        "cross-loop",
        payload,
        () => offline,
        (value) => {
          const backend = assertCrossLoopResponse(value, offline.alignedSamples, Object.keys(payload.loops));
          return { ...offline, loopCount: backend.loopCount, alignedSamples: backend.samples, links: backend.links };
        },
      );
      setAnalysis(response.value);
      setExecution(response.execution);
      setRawText(text);
      setSourceName(name);
      setSourceEvidenceClass(evidenceClass);
      setSourceEvidenceClassBasis(evidenceClassBasis);
      setSourceSha256(sourceSha);
      const saveStatus = await appendWorkspaceEventStatus({
        workspace: "crossLoop",
        status: "completed",
        execution: response.execution,
        engine: response.engine, engineVersion: response.engineVersion, engineRevision: response.engineRevision, engineMetadataSource: response.engineMetadataSource,
        fallbackReason: response.fallbackReason,
        apiHostClass: response.apiHostClass,
        apiRequestAttempted: response.apiRequestAttempted,
        evidenceClass: "simulated",
        inputEvidenceClass: evidenceClass,
        inputEvidenceClassBasis: evidenceClassBasis,
        sourceSha256: /^[a-f\d]{64}$/i.test(sourceSha) ? [sourceSha] : [],
        assumptions: {
          source: name,
          inputEvidenceClass: evidenceClass,
          inputEvidenceClassBasis: evidenceClassBasis,
          maxLag: payload.max_lag,
          inputScope,
        },
        result: response.value,
      }, caseIdAtStart);
      if (saveStatus !== "saved" && saveStatus !== "no-active-case") setError(saveStatus === "case-deleted" ? "This case was removed while the analysis was running; its result was not attached." : saveStatus === "evidence-class-conflict" ? "The result's execution mode conflicts with its evidence class, so it was not attached to the Plant Case." : saveStatus === "recovery-blocked" ? "A Plant Case recovery journal is unreadable or malformed; this analysis was not attached." : "Cross-loop result is available, but it could not be saved to the active Plant Case.");
    } catch (e) {
      setAnalysis(null);
      setRawText("");
      setSourceSha256("");
      const rejection = await recordRejectedDiagnosis(e, {
        workspace: "crossLoop",
        inputEvidenceClass: evidenceClass,
        inputEvidenceClassBasis: evidenceClassBasis,
        sourceSha256: /^[a-f\d]{64}$/i.test(sourceSha) ? [sourceSha] : [],
        assumptions: { source: name, inputScope, layer: "A" },
      }, caseIdAtStart);
      setError(String(e instanceof Error ? e.message : e) + rejectedDiagnosisStorageNotice(rejection));
    }
  }

  async function loadExample() {
    try {
      const res = await fetch("./examples/loop-doctor/unit-multi-loop.csv");
      if (!res.ok) throw Error("Unit example unavailable.");
      await loadText(await res.text(), "Example 5-loop unit export", "simulated", "built-in example dataset");
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
  }

  async function runRemediation(
    source: string,
    target: string,
    lead: number,
    shieldEnabled: boolean,
    ceilingText: string,
  ) {
    const caseIdAtStart = getActivePlantCase();
    let selectedHiForAudit: number | null = null;
    let inputScopeForAudit = "";
    try {
      setError("");
      const parsedHi =
        shieldEnabled && ceilingText.trim() !== "" && Number.isFinite(Number(ceilingText))
          ? Number(ceilingText)
          : null;
      const initial = simulateFeedforwardRemediation(rawText, source, target, lead, parsedHi);
      const selectedHi = shieldEnabled && ceilingText.trim() === ""
        ? Number((Math.max(...initial.sp) + 1.0).toFixed(2))
        : parsedHi;
      selectedHiForAudit = selectedHi;
      const local = selectedHi === parsedHi ? initial : simulateFeedforwardRemediation(rawText, source, target, lead, selectedHi);
      if (shieldEnabled && ceilingText.trim() === "") {
        const defaultHi = selectedHi!;
        setSafetyHiInput(String(defaultHi));
      }
      const payload = counterfactualPayloadFromCsv(rawText, source, target, lead, selectedHi);
      inputScopeForAudit = counterfactualInputScopeFromCsv(rawText, source, target);
      const { sp, ...requestPayload } = payload;
      const response = await diagnoseWithFallback(
        "counterfactual",
        requestPayload,
        () => local,
        (value) => {
          const result = assertCounterfactualResponse(value, payload.upstream_pv.length, lead);
          return {
            ...local,
            estimatedGain: result.estimatedDisturbanceGain,
            leadSamples: Number(result.leadSamples),
            safetyHi: selectedHi,
            cbfInterventions: Number(result.cbfInterventions),
            iaeNaive: Number(result.iaeNaive),
            iaeControlOs: Number(result.iaeControlOs),
            iaeReductionPct: Number(result.iaeReductionPct),
            peakNaive: Number(result.peakErrorNaive),
            peakControlOs: Number(result.peakErrorControlOs),
            naiveY: result.naiveY as number[],
            controlOsY: result.controlOsY as number[],
            sp,
            uNom: result.uNom as number[],
            uSafe: result.uSafe as number[],
            plainExplanation: String(result.plainExplanation),
          };
        },
      );
      setRemediation(response.value);
      setRemediationExecution(response.execution);
      setActivePair({ source, target, lead });
      const saveStatus = await appendWorkspaceEventStatus({
        workspace: "crossLoop",
        status: "completed",
        execution: response.execution,
        engine: response.engine, engineVersion: response.engineVersion, engineRevision: response.engineRevision, engineMetadataSource: response.engineMetadataSource,
        fallbackReason: response.fallbackReason,
        apiHostClass: response.apiHostClass,
        apiRequestAttempted: response.apiRequestAttempted,
        evidenceClass: "simulated",
        inputEvidenceClass: sourceEvidenceClass,
        inputEvidenceClassBasis: "inherited from the uploaded cross-loop source declaration",
        sourceSha256: /^[a-f\d]{64}$/i.test(sourceSha256) ? [sourceSha256] : [],
        assumptions: {
          source,
          inputEvidenceClass: sourceEvidenceClass,
          inputEvidenceClassBasis: "inherited from the uploaded cross-loop source declaration",
          target,
          leadSamples: lead,
          safetyHi: selectedHi,
          layer: "B+C",
          inputScope: counterfactualInputScopeFromCsv(rawText, source, target),
        },
        result: response.value,
      }, caseIdAtStart);
      if (saveStatus !== "saved" && saveStatus !== "no-active-case") setError(saveStatus === "case-deleted" ? "This case was removed while the analysis was running; its result was not attached." : saveStatus === "evidence-class-conflict" ? "The result's execution mode conflicts with its evidence class, so it was not attached to the Plant Case." : saveStatus === "recovery-blocked" ? "A Plant Case recovery journal is unreadable or malformed; this analysis was not attached." : "Counterfactual result is available, but it could not be saved to the active Plant Case.");
    } catch (err) {
      const rejection = await recordRejectedDiagnosis(err, {
        workspace: "crossLoop",
        inputEvidenceClass: sourceEvidenceClass,
        inputEvidenceClassBasis: "inherited from the uploaded cross-loop source declaration",
        sourceSha256: /^[a-f\d]{64}$/i.test(sourceSha256) ? [sourceSha256] : [],
        assumptions: {
          source,
          target,
          leadSamples: lead,
          safetyHi: selectedHiForAudit,
          layer: "B+C",
          inputScope: inputScopeForAudit,
        },
      }, caseIdAtStart);
      setError(String(err instanceof Error ? err.message : err) + rejectedDiagnosisStorageNotice(rejection));
    }
  }

  return (
    <section className="panel">
      <small>PLANTWIDE · CROSS-LOOP ATTRIBUTION</small>
      <h2>Unit disturbance &amp; coupling check</h2>
      {activeCase && <p>Linked case · {activeCase}</p>}
      {!activeCase && <p>Analysis is not attached to a case. Select a case in Loop review to preserve it in the shift bundle.</p>}
      <p>
        Import a multi-loop historian CSV (<code>time, loop, pv, sp</code>) to separate
        upstream disturbance sources (feedforward/cascade candidates) from zero-lag
        ambiguous cycles and bidirectional RGA coupling.
      </p>
      <p>Choose the uploaded data class from its source context; the tool records this declaration and does not infer it from the filename.</p>
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
        <label>
            Next upload data class{" "}
          <select value={uploadEvidenceClass} onChange={(e) => setUploadEvidenceClass(e.target.value as InputEvidenceClass)}>
            <option value="historical">Historical</option>
            <option value="observed">Observed</option>
            <option value="simulated">Simulated</option>
          </select>
        </label>
        <label>
          Upload multi-loop CSV{" "}
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void f.text().then((txt) => loadText(txt, f.name, uploadEvidenceClass, "reviewer-declared in the upload control"));
              e.target.value = "";
            }}
          />
        </label>
        <button type="button" onClick={() => void loadExample()}>
          Load unit multi-loop example
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {analysis && (
        <div style={{ marginTop: "1rem" }}>
          <p>
            <strong>{sourceName}</strong> · {analysis.loopCount} loops ·{" "}
            {analysis.alignedSamples} aligned samples
            {" "}· Result evidence · simulated · input evidence · {sourceEvidenceClass} ({sourceEvidenceClassBasis})
            {" "}· Kernel · {execution === "fastapi" ? "configured API" : "offline TypeScript"}
            {sourceSha256 && (
              <>
                {" "}
                · <code>{sourceSha256.slice(0, 12)}</code>
              </>
            )}
          </p>
          <div className="grid2">
            <div>
              <h3>Loop roles</h3>
              <ul>
                {analysis.loops.map((l) => (
                  <li key={l.loop}>
                    <strong>{l.loop}</strong> · {l.role} · MAE {l.trackingMae.toFixed(3)}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Directed cross-loop links</h3>
              {analysis.links.length === 0 ? (
                <p>No cross-loop propagation or coupling above |r| = 0.65.</p>
              ) : (
                <ul>
                  {analysis.links.map((lk, idx) => (
                    <li key={idx}>
                      <strong>
                        {lk.source} → {lk.target}
                      </strong>{" "}
                      ({lk.relation}, lead {lk.leadSamples}, r={lk.correlation.toFixed(2)}):{" "}
                      {lk.recommendation}{" "}
                      {lk.relation === "upstream_source" && rawText && (
                        <button
                          type="button"
                          onClick={() =>
                            runRemediation(
                              lk.source,
                              lk.target,
                              lk.leadSamples,
                              useShield,
                              safetyHiInput,
                            )
                          }
                        >
                          Simulate Feedforward + Shield
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {analysis.links.length > 0 && (
            <div style={{ marginTop: "1rem" }}>
              <ProcessSchematic
                title={`Unit cross-loop propagation schematic (${analysis.links[0].source} → ${analysis.links[0].target})`}
                blocks={[
                  {
                    id: "SRC",
                    kind: "tag",
                    name: `${activePair?.source ?? analysis.links[0].source} (upstream)`,
                    x: 24,
                    y: 44,
                    reading: {
                      value: (analysis.loops.find((l) => l.loop === (activePair?.source ?? analysis.links[0].source))?.trackingMae ?? 0).toFixed(2),
                      unit: "MAE",
                      range: "upstream",
                    },
                  },
                  { id: "FFV", kind: "valve", name: "Feedforward / Coupling", x: 148, y: 56, state: remediation ? "run" : "unknown" },
                  {
                    id: "TGT",
                    kind: "tag",
                    name: `${activePair?.target ?? analysis.links[0].target} (downstream)`,
                    x: 264,
                    y: 44,
                    reading: {
                      value: (analysis.loops.find((l) => l.loop === (activePair?.target ?? analysis.links[0].target))?.trackingMae ?? 0).toFixed(2),
                      unit: "MAE",
                      range: "target",
                      out:
                        remediation &&
                        remediation.safetyHi !== null &&
                        remediation.naiveY.some((v) => v > remediation.safetyHi!)
                          ? "above"
                          : undefined,
                    },
                  },
                  { id: "CBF", kind: "valve", name: "Layer C CBF-QP Shield", x: 392, y: 56, state: useShield ? "run" : "stop" },
                ]}
                lines={[
                  { from: "SRC", to: "FFV", state: "flow" },
                  { from: "FFV", to: "TGT", state: "flow" },
                  { from: "TGT", to: "CBF", state: useShield ? "flow" : "none" },
                ]}
                flow={["SRC", "FFV", "TGT", "CBF"]}
                width={500}
                height={156}
              />
            </div>
          )}
          {remediation && activePair && (
            <div style={{ marginTop: "1rem", borderTop: "1px solid #2c4449", paddingTop: "0.75rem" }}>
              <h3>
                Counterfactual remediation · {remediation.source} → {remediation.target}
              </h3>
              <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "center" }}>
                <label>
                  <input
                    type="checkbox"
                    checked={useShield}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setUseShield(next);
                      runRemediation(
                        activePair.source,
                        activePair.target,
                        activePair.lead,
                        next,
                        safetyHiInput,
                      );
                    }}
                  />{" "}
                  Include a Layer C CBF-QP ceiling in this simulation
                </label>
                {useShield && (
                  <label>
                    Ceiling (<code>safety_hi</code>):{" "}
                    <input
                      type="number"
                      step="0.25"
                      value={safetyHiInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSafetyHiInput(val);
                        if (val.trim() !== "" && Number.isFinite(Number(val))) {
                          runRemediation(
                            activePair.source,
                            activePair.target,
                            activePair.lead,
                            true,
                            val,
                          );
                        }
                      }}
                      style={{ width: "6rem" }}
                    />
                  </label>
                )}
              </div>
              <p>{remediation.plainExplanation}</p>
              <div className="chips">
                <span>IAE reduction · {remediation.iaeReductionPct.toFixed(1)}%</span>
                <span>
                  Peak error · {remediation.peakNaive.toFixed(2)} →{" "}
                  {remediation.peakControlOs.toFixed(2)}
                </span>
                <span>CBF interventions · {remediation.cbfInterventions}</span>
              <span>FF gain · {remediation.estimatedGain.toFixed(2)}</span>
              <span>Kernel · {remediationExecution === "fastapi" ? "configured API" : "offline TypeScript"}</span>
              </div>
              <CounterfactualChart rem={remediation} />
            </div>
          )}
          <div className="chips" style={{ marginTop: "0.75rem" }}>
            <button
              type="button"
              onClick={() =>
                downloadBlob(
                  "unit-shift-handoff.json",
                  formatUnitHandoffJson(analysis, remediation, sourceName, sourceSha256),
                  "application/json",
                )
              }
            >
              Download unit handoff (JSON)
            </button>
            <button
              type="button"
              onClick={() =>
                downloadBlob(
                  "unit-shift-handoff.txt",
                  formatUnitHandoffText(analysis, remediation, sourceName, sourceSha256),
                  "text/plain",
                )
              }
            >
              Download unit handoff (TXT)
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
