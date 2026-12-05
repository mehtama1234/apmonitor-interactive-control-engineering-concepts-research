"use client";
import { useRef, useState } from "react";
import { diagnoseWithFallback, DiagnosisExecution, Tick } from "../lib/api";
import { appendWorkspaceEventStatus, getActivePlantCase } from "../lib/caseWorkspaceStore";
import {
  auditRegimeDriftCsv,
  buildShiftedRegimeExample,
  driftInputScopeFromCsv,
  driftAuditPayloadFromCsv,
  DriftAuditResult,
} from "../lib/driftAudit";
import { assertDriftResponse } from "../lib/diagnosisResponse";
import { recordRejectedDiagnosis, rejectedDiagnosisStorageNotice } from "../lib/diagnosisRejection";

export function DriftGuardianView({
  frames,
  inject,
  frame,
}: {
  frames?: Tick[];
  frame?: Tick;
  inject: (s: string) => void;
}) {
  const latest = frame ?? frames?.at(-1);
  const activeCase = getActivePlantCase();
  const [baseCsv, setBaseCsv] = useState("");
  const [currCsv, setCurrCsv] = useState("");
  const [loopFilter, setLoopFilter] = useState("");
  const [audit, setAudit] = useState<DriftAuditResult | null>(null);
  const [error, setError] = useState("");
  const [execution, setExecution] = useState<DiagnosisExecution>("offline-kernel");
  const auditSequence = useRef(0);

  async function runAudit(b: string, c: string, loop: string) {
    const sequence = ++auditSequence.current;
    const caseIdAtStart = getActivePlantCase();
    let sourceHashes: string[] = [];
    let inputScope = "";
    try {
      setError("");
      const payload = driftAuditPayloadFromCsv(b, c, loop.trim() || undefined);
      inputScope = driftInputScopeFromCsv(b, c, loop.trim() || undefined);
      const fingerprint = async (text: string) => {
        const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
      };
      sourceHashes = await Promise.all([fingerprint(b), fingerprint(c)]);
      const response = await diagnoseWithFallback(
        "drift",
        payload,
        () => auditRegimeDriftCsv(b, c, loop.trim() || undefined),
        (value) => {
          const result = assertDriftResponse(value) as unknown as DriftAuditResult;
          return {
            ...result,
            sampleCountBaseline: payload.baseline_pv.length,
            sampleCountCurrent: payload.current_pv.length,
          };
        },
      );
      const result = response.value;
      if (sequence !== auditSequence.current) return;
      setAudit(result);
      setExecution(response.execution);
      const [baselineSha256, currentSha256] = sourceHashes;
      if (sequence !== auditSequence.current) return;
      const saveStatus = await appendWorkspaceEventStatus({
        workspace: "drift",
        status: result.comparable ? "completed" : "inconclusive",
        execution: response.execution,
        engine: response.engine, engineVersion: response.engineVersion, engineRevision: response.engineRevision, engineMetadataSource: response.engineMetadataSource,
        fallbackReason: response.fallbackReason,
        apiHostClass: response.apiHostClass,
        apiRequestAttempted: response.apiRequestAttempted,
        evidenceClass: "historical",
        inputEvidenceClass: "historical",
        inputEvidenceClassBasis: "historian CSV windows classified by the Drift Guardian workflow",
        sourceSha256: [baselineSha256, currentSha256],
        assumptions: {
          loop: loop.trim() || null,
          baselineSamples: result.sampleCountBaseline,
          currentSamples: result.sampleCountCurrent,
          layer: "A",
          inputScope,
        },
        result,
      }, caseIdAtStart);
      if (saveStatus !== "saved" && saveStatus !== "no-active-case") setError(saveStatus === "case-deleted" ? "This case was removed while the analysis was running; its result was not attached." : saveStatus === "evidence-class-conflict" ? "The result's execution mode conflicts with its evidence class, so it was not attached to the Plant Case." : saveStatus === "recovery-blocked" ? "A Plant Case recovery journal is unreadable or malformed; this analysis was not attached." : "Drift audit is available, but it could not be saved to the active Plant Case.");
      localStorage.setItem("control-os.latest-drift-audit.v1", JSON.stringify({
        schema: "control-os.drift-audit.v1",
        caseId: caseIdAtStart,
        recordedAt: new Date().toISOString(),
        loopId: loop.trim() || undefined,
        execution: response.execution,
        engine: response.engine,
        engineVersion: response.engineVersion,
        engineRevision: response.engineRevision,
        engineMetadataSource: response.engineMetadataSource,
        fallbackReason: response.fallbackReason,
        apiHostClass: response.apiHostClass,
        apiRequestAttempted: response.apiRequestAttempted,
        baselineSha256,
        currentSha256,
        result,
      }));
    } catch (e) {
      if (sequence !== auditSequence.current) return;
      setAudit(null);
      localStorage.removeItem("control-os.latest-drift-audit.v1");
      const rejection = await recordRejectedDiagnosis(e, {
        workspace: "drift",
        inputEvidenceClass: "historical",
        inputEvidenceClassBasis: "historian CSV windows classified by the Drift Guardian workflow",
        sourceSha256: sourceHashes,
        assumptions: { loop: loop.trim() || null, inputScope },
      }, caseIdAtStart);
      setError(String(e instanceof Error ? e.message : e) + rejectedDiagnosisStorageNotice(rejection));
    }
  }

  function loadExample() {
    const ex = buildShiftedRegimeExample();
    setBaseCsv(ex.baselineCsv);
    setCurrCsv(ex.currentCsv);
    setLoopFilter("");
    void runAudit(ex.baselineCsv, ex.currentCsv, "");
  }

  const activeDistance = audit?.mahalanobisDistance ?? latest?.state.mahalanobis ?? 0;

  return (
    <section className="panel">
      <small>WAFER METROLOGY &amp; REGIME COMPARABILITY</small>
      <h2>VM confidence &amp; drift gate</h2>
      {activeCase && <p>Active case · {activeCase}</p>}
      {!activeCase && <p>Drift evidence links only to a selected case when both source fingerprints and full-file windows match.</p>}
      <p>{audit?.vmGate ?? latest?.state.vm_gate ?? "Reference · VM enabled"}</p>
      {audit && latest && <p>Live VM gate · {latest.state.vm_gate}</p>}
      <meter
        min="0"
        max="6"
        high={3}
        optimum={0}
        value={activeDistance}
      />{" "}
      <span>
        Mahalanobis distance ·{" "}
        {audit
          ? audit.mahalanobisDistance.toFixed(2)
          : latest?.state.mahalanobis.toFixed(2) ?? "—"}{" "}
        / threshold 3
      </span>
      <p>
        <button disabled={!latest} onClick={() => inject("wet_clean")}>
          Simulate wet clean (live)
        </button>
      </p>

      <div style={{ marginTop: "1rem", borderTop: "1px solid #2c4449", paddingTop: "0.75rem" }}>
        <small>OFFLINE HISTORIAN · LAYER A REGIME &amp; SAMPLE_SUPPORT GATE</small>
        <h3>Compare baseline vs. current window</h3>
        <p>
          Upload baseline and current CSVs (<code>time, pv, sp[, op]</code> or{" "}
          <code>time, loop, pv, sp</code>) to check whether regime drift or collapsed{" "}
          <code>sample_support</code> invalidates before/after comparisons or model updates.
        </p>
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
          <label>
            Baseline CSV{" "}
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  void f.text().then((txt) => {
                    setBaseCsv(txt);
                    if (currCsv) void runAudit(txt, currCsv, loopFilter);
                  });
                }
                e.target.value = "";
              }}
            />
          </label>
          <label>
            Current CSV{" "}
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  void f.text().then((txt) => {
                    setCurrCsv(txt);
                    if (baseCsv) void runAudit(baseCsv, txt, loopFilter);
                  });
                }
                e.target.value = "";
              }}
            />
          </label>
          <label>
            Loop tag (optional){" "}
            <input
              type="text"
              placeholder="e.g. LC-102"
              value={loopFilter}
              onChange={(e) => {
                const val = e.target.value;
                setLoopFilter(val);
                if (baseCsv && currCsv) void runAudit(baseCsv, currCsv, val);
              }}
              style={{ width: "7rem" }}
            />
          </label>
          <button type="button" onClick={loadExample}>
            Load shifted-regime example
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {audit && (
          <div style={{ marginTop: "0.75rem" }}>
            <p>{audit.plainExplanation}</p>
            <div className="chips">
              <span>Kernel · {execution === "fastapi" ? "configured API" : "offline TypeScript"}</span>
              <span>Status · {audit.regimeStatus}</span>
              <span>Comparable · {audit.comparable ? "Yes" : "No (Non-comparable)"}</span>
              <span>
                MAE · {audit.maeBaseline.toFixed(3)} → {audit.maeCurrent.toFixed(3)}
              </span>
              <span>
                Spread ratio · {audit.stdRatio.toFixed(2)}x ({audit.sampleCountBaseline} /{" "}
                {audit.sampleCountCurrent} samples)
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
