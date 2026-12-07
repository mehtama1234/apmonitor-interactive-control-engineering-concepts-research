"use client";
import { useEffect, useRef, useState } from "react";
import { FalsifierGauge } from "@mehtama1234/signal-desk-ui/charts";
import { diagnoseWithFallback, DiagnosisExecution, Tick, Run } from "../lib/api";
import { appendWorkspaceEventStatus, getActivePlantCase } from "../lib/caseWorkspaceStore";
import { assertSafetyResponse } from "../lib/diagnosisResponse";
import { recordRejectedDiagnosis, rejectedDiagnosisStorageNotice } from "../lib/diagnosisRejection";
import {
  auditSafetyShield,
  buildSurgeExampleSeries,
  parseSafetyCsvWithScope,
  SafetyShieldAuditResult,
} from "../lib/safetyAudit";

import { InteractiveTrendChart } from "./InteractiveTrendChart";

function ShieldAuditChart({ res }: { res: SafetyShieldAuditResult }) {
  const cbfIndices = res.uNom.reduce<number[]>(
    (acc, u, i) => (Math.abs(u - (res.uSafe[i] ?? u)) > 1e-3 ? [...acc, i] : acc),
    [],
  );
  return (
    <InteractiveTrendChart
      ariaLabel="Simulated safety-shield response comparing naive PI, no-reset override, and a candidate CBF-QP policy"
      ceiling={res.safetyHi}
      ceilingLabel="Safety ceiling"
      highlightIndices={cbfIndices}
      highlightLabel="Layer C CBF active"
      series={[
        { label: "Naive PI", values: res.naiveY, color: "#eda780", strokeWidth: 1.8 },
        { label: "No-Reset Override", values: res.noResetY, color: "#8da4a9", dashed: true, strokeWidth: 1.4 },
        { label: "Candidate policy (simulated)", values: res.controlOsY, color: "#5ce4bf", strokeWidth: 2.0 },
      ]}
    />
  );
}

type AuditSource = { name: string; sha256: string[]; evidenceClass: "simulated" | "historical" | "observed"; inputScope: string; evidenceClassBasis: string };

export function SafetyShieldView({
  frames,
  run,
}: {
  frames: Tick[];
  run: Run;
}) {
  const frame = frames.at(-1);
  const activeCase = getActivePlantCase();
  const state = frame?.state.soc ?? 0.5,
    floor = frame?.state.reserve_floor ?? 0.25;
  const nominal = frame?.u_nom ?? -0.3,
    selected = frame?.u_safe ?? -0.3;
  const x = (s: number) => 40 + 420 * s,
    y = (u: number) => 85 - 120 * u;
  const states = Array.from({ length: 101 }, (_, i) => i / 100).filter(
    (s) => s >= floor - 0.05,
  );
  const upper = (s: number) => Math.min(0.5, (1 - s) * 10);
  const lower = (s: number) => Math.max(-0.5, (floor - s) * 10);
  const edge = [
    ...states.map((s) => [x(s), y(upper(s))]),
    ...states
      .slice()
      .reverse()
      .map((s) => [x(s), y(lower(s))]),
  ];

  const [series, setSeries] = useState<{ pv: number[]; sp: number[] }>(() =>
    buildSurgeExampleSeries(),
  );
  const [sourceLabel, setSourceLabel] = useState("Vessel pressure surge (Default)");
  const [inputSource, setInputSource] = useState<AuditSource>({
    name: "Vessel pressure surge (Default)", sha256: [] as string[], evidenceClass: "simulated" as const,
    inputScope: "60 generated PV/SP samples; no historian source window.", evidenceClassBasis: "built-in example dataset",
  });
  const [uploadEvidenceClass, setUploadEvidenceClass] = useState<AuditSource["evidenceClass"]>("historical");
  const [safetyHi, setSafetyHi] = useState(80.0);
  const [alpha, setAlpha] = useState(0.5);
  const [auditError, setAuditError] = useState("");
  const [execution, setExecution] = useState<DiagnosisExecution>("offline-kernel");
  const requestSequence = useRef(0);
  const [audit, setAudit] = useState<SafetyShieldAuditResult | null>(() => {
    const def = buildSurgeExampleSeries();
    return auditSafetyShield(def.pv, def.sp, 80.0, 4.0, 0.5);
  });

  async function recompute(
    nextSeries: { pv: number[]; sp: number[] },
    hi: number,
    a: number,
    source: AuditSource = inputSource,
    record = false,
  ) {
    const sequence = ++requestSequence.current;
    const caseIdAtStart = getActivePlantCase();
    try {
      setAuditError("");
      const response = await diagnoseWithFallback(
        "safety-shield",
        { pv: nextSeries.pv, sp: nextSeries.sp, safety_hi: hi, tau: 4.0, alpha: a, u_min: 0.0, u_max: 100.0 },
        () => auditSafetyShield(nextSeries.pv, nextSeries.sp, hi, 4.0, a),
        (value) => {
          const result = assertSafetyResponse(value, nextSeries.pv.length, hi, a) as unknown as SafetyShieldAuditResult;
          return { ...result, sp: nextSeries.sp };
        },
      );
      if (sequence === requestSequence.current) {
        setAudit(response.value);
        setExecution(response.execution);
        if (record) {
          const saveStatus = await appendWorkspaceEventStatus({
          workspace: "safety",
          status: "completed",
          execution: response.execution,
          engine: response.engine, engineVersion: response.engineVersion, engineRevision: response.engineRevision, engineMetadataSource: response.engineMetadataSource,
          fallbackReason: response.fallbackReason,
          apiHostClass: response.apiHostClass,
          apiRequestAttempted: response.apiRequestAttempted,
          evidenceClass: "simulated",
          inputEvidenceClass: source.evidenceClass,
          inputEvidenceClassBasis: source.evidenceClassBasis,
          sourceSha256: source.sha256,
          assumptions: {
            source: source.name,
            inputEvidenceClass: source.evidenceClass,
            inputEvidenceClassBasis: source.evidenceClassBasis,
            safetyHi: hi,
            tau: 4.0,
            alpha: a,
            layer: "C",
            inputScope: source.inputScope,
          },
          result: response.value,
          }, caseIdAtStart);
          if (saveStatus !== "saved") setAuditError(saveStatus === "no-active-case"
            ? "Safety result is available, but no Plant Case is selected to save it."
            : saveStatus === "evidence-class-conflict"
              ? "The result's execution mode conflicts with its evidence class, so it was not attached to the Plant Case."
              : saveStatus === "recovery-blocked"
              ? "A Plant Case recovery journal is unreadable or malformed; this analysis was not attached."
              : "Safety result is available, but local case storage rejected the save.");
        }
      }
    } catch (e) {
      if (sequence === requestSequence.current) {
        setAudit(null);
        const rejection = record
          ? await recordRejectedDiagnosis(e, {
              workspace: "safety",
              inputEvidenceClass: source.evidenceClass,
              inputEvidenceClassBasis: source.evidenceClassBasis,
              sourceSha256: source.sha256,
              assumptions: { source: source.name, safetyHi: hi, alpha: a, layer: "C", inputScope: source.inputScope },
            }, caseIdAtStart)
          : null;
        setAuditError(String(e instanceof Error ? e.message : e) + rejectedDiagnosisStorageNotice(rejection));
      }
    }
  }

  useEffect(() => {
    void recompute(series, 80.0, 0.5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="panel">
      <small>{frame ? "LIVE SIMULATION · STORAGE TWIN" : "REFERENCE SIMULATION · STORAGE TWIN"}</small>
      <h2>Safety-envelope simulation</h2>
      {activeCase && <p>Linked case · {activeCase}</p>}
      {!activeCase && <p>Analysis is not attached to a case. Select a case in Loop review to preserve it in the shift bundle.</p>}
      <svg
        viewBox="0 0 500 180"
        role="img"
        aria-label="State of charge versus admissible command"
      >
        <polygon
          points={edge.map((p) => p.join(",")).join(" ")}
          fill="#173d37"
          stroke="#4a947f"
        />
        <line x1="40" x2="460" y1="85" y2="85" stroke="#486269" />
        <polyline
          points={frames
            .map((f) => x(f.state.soc) + "," + y(f.u_safe))
            .join(" ")}
          fill="none"
          stroke="#6eaa9b"
        />
        <line
          x1={x(state)}
          x2={x(state)}
          y1={y(nominal)}
          y2={y(selected)}
          stroke="#f2bd91"
        />
        <circle
          cx={x(state)}
          cy={y(nominal)}
          r="7"
          fill="none"
          stroke="#eda780"
        />
        <circle cx={x(state)} cy={y(selected)} r="3" fill="#5ce4bf" />
        <text x="40" y="168" fill="#92a9ad" fontSize="11">
          0% SOC
        </text>
        <text x="409" y="168" fill="#92a9ad" fontSize="11">
          100% SOC
        </text>
      </svg>
      <div className="chips">
        <span>Layer B · {nominal.toFixed(3)}</span>
        <span>Layer C · {selected.toFixed(3)}</span>
        <span>{frame?.clamped ? "Clamped" : "Within envelope"}</span>
      </div>
      {run.lab_id.startsWith("lab10") && (
        <>
          <h3>TMT headroom by pass</h3>
          {run.control_os_series.map((v, i) => (
            <div key={i}>
              Pass {i + 1}{" "}
              <meter min="0" max="80" value={run.experiment.value - (v || 0)} />{" "}
              {(run.experiment.value - (v || 0)).toFixed(1)} °C
            </div>
          ))}
        </>
      )}

      <div style={{ marginTop: "1rem", borderTop: "1px solid #2c4449", paddingTop: "0.75rem" }}>
        <small>OFFLINE STRESS TEST · simulated CBF-QP behavior (not a live interlock)</small>
        <h3>{sourceLabel}</h3>
        <p>Current input evidence · {inputSource.evidenceClass} ({inputSource.evidenceClassBasis})</p>
        <div style={{ display: "flex", gap: "0.9rem", flexWrap: "wrap", alignItems: "center" }}>
          <label>
            Next upload data class{" "}
            <select value={uploadEvidenceClass} onChange={(e) => setUploadEvidenceClass(e.target.value as AuditSource["evidenceClass"])}>
              <option value="historical">Historical</option>
              <option value="observed">Observed</option>
              <option value="simulated">Simulated</option>
            </select>
          </label>
          <small>Choose from the source context; the class is recorded as a reviewer declaration, not inferred from the filename.</small>
          <label>
            Upload loop CSV (<code>time,pv,sp</code>){" "}
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  void f.text().then(async (txt) => {
                    try {
                      const parsed = parseSafetyCsvWithScope(txt);
                      const nextHi = Number((Math.max(...parsed.sp) + 10).toFixed(1));
                      const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt));
                      const source = {
                        name: f.name,
                        sha256: [Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("")],
                        evidenceClass: uploadEvidenceClass,
                        inputScope: parsed.inputScope,
                        evidenceClassBasis: "reviewer-declared in the upload control",
                      };
                      setSeries(parsed);
                      setSafetyHi(nextHi);
                      setSourceLabel(f.name);
                      setInputSource(source);
                      void recompute(parsed, nextHi, alpha, source, true);
                    } catch (err) {
                      setAuditError(String(err instanceof Error ? err.message : err));
                    }
                  });
                }
                e.target.value = "";
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              const def = buildSurgeExampleSeries();
              const source = {
                name: "Vessel pressure surge (Default)",
                sha256: [] as string[],
                evidenceClass: "simulated" as const,
                inputScope: "60 generated PV/SP samples; no historian source window.",
                evidenceClassBasis: "built-in example dataset",
              };
              setSeries(def);
              setSafetyHi(80.0);
              setAlpha(0.5);
              setSourceLabel("Vessel pressure surge (Default)");
              setInputSource(source);
              void recompute(def, 80.0, 0.5, source, true);
            }}
          >
            Reset pressure-surge example
          </button>
          <label>
            Ceiling (<code>safety_hi</code>):{" "}
            <input
              type="number"
              step="1"
              value={safetyHi}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSafetyHi(v);
                if (Number.isFinite(v)) void recompute(series, v, alpha, inputSource, true);
              }}
              style={{ width: "5.5rem" }}
            />
          </label>
          <label>
            CBF decay (<code>alpha</code> = {alpha.toFixed(2)}):{" "}
            <input
              type="range"
              min="0.2"
              max="1.0"
              step="0.05"
              value={alpha}
              onChange={(e) => {
                const v = Number(e.target.value);
                setAlpha(v);
                void recompute(series, safetyHi, v, inputSource, true);
              }}
            />
          </label>
        </div>
        {auditError && <p role="alert">{auditError}</p>}
        {audit && (
          <div style={{ marginTop: "0.75rem" }}>
            <p>{audit.plainExplanation}</p>
            <div className="chips">
              <span>Kernel · {execution === "fastapi" ? "configured API" : "offline TypeScript"}</span>
              <span>
                Simulated violations · {audit.naiveViolations} (Naive) → {audit.controlOsViolations} (Candidate policy)
              </span>
              <span>CBF interventions · {audit.cbfInterventions}</span>
              <span>
                Peak integrator · {audit.noResetPeakIntegrator.toFixed(1)} (No-Reset) →{" "}
                {audit.controlOsPeakIntegrator.toFixed(1)} (Ext-Reset)
              </span>
            </div>
            <ShieldAuditChart res={audit} />
            <div style={{ marginTop: "1rem" }}>
              <FalsifierGauge
                rows={[
                  {
                    id: "peak-pv",
                    label: "Peak PV vs. safety ceiling",
                    source: "Naive PI (prior) → Candidate CBF-QP (latest)",
                    op: ">",
                    threshold: Number(audit.safetyHi.toFixed(1)),
                    prior: Number(audit.naiveMaxPv.toFixed(1)),
                    latest: Number(audit.controlOsMaxPv.toFixed(1)),
                    scale: Math.max(audit.safetyHi * 1.3, audit.naiveMaxPv * 1.1, 100),
                    status: audit.controlOsMaxPv > audit.safetyHi ? "Tripped" : "Holding",
                  },
                  {
                    id: "integrator-windup",
                    label: "Peak integrator state (windup guard)",
                    source: "No-Reset Override (prior) → External-Reset CBF (latest)",
                    op: ">",
                    threshold: 50,
                    prior: Number(audit.noResetPeakIntegrator.toFixed(1)),
                    latest: Number(audit.controlOsPeakIntegrator.toFixed(1)),
                    scale: Math.max(audit.noResetPeakIntegrator * 1.15, 100),
                    status: audit.controlOsPeakIntegrator > 50 ? "Tripped" : "Holding",
                  },
                  {
                    id: "violations",
                    label: "Simulated safety ceiling violations",
                    source: "Naive PI (prior) → Candidate CBF-QP (latest)",
                    op: ">",
                    threshold: 0,
                    prior: audit.naiveViolations,
                    latest: audit.controlOsViolations,
                    scale: Math.max(audit.naiveViolations + 2, 10),
                    unit: " samples",
                    status: audit.controlOsViolations > 0 ? "Tripped" : "Holding",
                  },
                ]}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
