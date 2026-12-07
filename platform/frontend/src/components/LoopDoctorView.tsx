import { useEffect, useRef, useState } from "react";
import { diagnoseWithFallback, DiagnosisExecution, Run } from "../lib/api";
import { appendWorkspaceEventStatus, getActivePlantCase } from "../lib/caseWorkspaceStore";
import { relativeGainArray2x2 } from "../lib/rga";
import { assertRgaResponse } from "../lib/diagnosisResponse";
import { recordRejectedDiagnosis, rejectedDiagnosisStorageNotice } from "../lib/diagnosisRejection";
import { FleetTriage } from "./FleetTriage";
import { UnitCrossLoop } from "./UnitCrossLoop";
import { ProcessCharacterization } from "./ProcessCharacterization";
import { ReliabilityMemoryPanel } from "./ReliabilityMemoryPanel";
export function LoopDoctorView({ run }: { run: Run }) {
  const [g, setG] = useState([1, 2, 2, 1]),
    [feed, setFeed] = useState(15);
  const [rga, setRga] = useState<number[][]>([[1 / 3, 2 / 3], [2 / 3, 1 / 3]]);
  const [execution, setExecution] = useState<DiagnosisExecution>("offline-kernel");
  const [rgaError, setRgaError] = useState("");
  const [rgaSaveError, setRgaSaveError] = useState("");
  const requestSequence = useRef(0);
  const hasUserChangedPairing = useRef(false);
  useEffect(() => {
    const sequence = ++requestSequence.current;
    const caseIdAtStart = getActivePlantCase();
    const matrix = [[g[0], g[1]], [g[2], g[3]]];
    void diagnoseWithFallback(
      "rga",
      { G: matrix, feed_step_pct: 0 },
      () => relativeGainArray2x2(matrix),
      (value) => assertRgaResponse(value, 2),
    ).then(async (response) => {
      if (sequence !== requestSequence.current) return;
      setRga(response.value);
      setExecution(response.execution);
      setRgaError("");
      if (hasUserChangedPairing.current && caseIdAtStart) {
        setRgaSaveError("");
        const saveStatus = await appendWorkspaceEventStatus({
        workspace: "crossLoop", status: "completed", execution: response.execution,
        engine: response.engine, engineVersion: response.engineVersion, engineRevision: response.engineRevision, engineMetadataSource: response.engineMetadataSource,
        fallbackReason: response.fallbackReason,
        apiHostClass: response.apiHostClass,
        apiRequestAttempted: response.apiRequestAttempted,
        evidenceClass: "simulated", inputEvidenceClass: "simulated",
        inputEvidenceClassBasis: "user-edited gain matrix; no external source file", sourceSha256: [],
        assumptions: {
          gainMatrix: matrix,
          layer: "A",
          simulation: "relative-gain pairing",
          inputScope: "One user-edited 2 × 2 gain matrix; no historian source window.",
        },
        result: { rga: response.value },
        }, caseIdAtStart);
        if (saveStatus !== "saved" && saveStatus !== "no-active-case") setRgaSaveError(saveStatus === "case-deleted" ? "This case was removed while the analysis was running; its result was not attached." : saveStatus === "evidence-class-conflict" ? "The result's execution mode conflicts with its evidence class, so it was not attached to the Plant Case." : saveStatus === "recovery-blocked" ? "A Plant Case recovery journal is unreadable or malformed; this analysis was not attached." : "Relative-gain result is available, but it could not be saved to the active Plant Case.");
      }
    }).catch(async (error) => {
      if (sequence === requestSequence.current) {
        const rejection = hasUserChangedPairing.current
          ? await recordRejectedDiagnosis(error, {
              workspace: "crossLoop",
              inputEvidenceClass: "simulated",
              inputEvidenceClassBasis: "user-edited gain matrix; no external source file",
              sourceSha256: [],
              assumptions: { gainMatrix: matrix, layer: "A", simulation: "relative-gain pairing" },
            }, caseIdAtStart)
          : null;
        setRgaError(String(error instanceof Error ? error.message : error) + rejectedDiagnosisStorageNotice(rejection));
      }
    });
  }, [g]);
  return (
    <>
      <FleetTriage />
      <UnitCrossLoop />
      <ProcessCharacterization />
      <ReliabilityMemoryPanel />
      <section className="panel grid2">
        <div>
          <h2>Gain pairing</h2>
          <div className="matrix">
            {g.map((v, i) => (
              <input
                aria-label={"Gain " + (i + 1)}
                key={i}
                type="number"
                value={v}
                onChange={(e) =>
                  (hasUserChangedPairing.current = true,
                  setG(g.map((n, j) => (j === i ? Number(e.target.value) : n))))
                }
              />
            ))}
          </div>
        </div>
        <div>
          <h2>Relative gain array</h2>
          {rgaSaveError && <p role="alert">{rgaSaveError}</p>}
          {rgaError ? <p role="alert">{rgaError}</p> : (
            <div className="matrix">
              {rga.flat().map((v, i) => (
                <b className={v < 0 ? "bad" : "good"} key={i}>
                  {v.toFixed(2)}
                </b>
              ))}
            </div>
          )}
          <small>Kernel · {execution === "fastapi" ? "configured API" : "offline TypeScript"}</small>
        </div>
        <label>
          Fresh feed step · {feed}%{" "}
          <input
            type="range"
            value={feed}
            min="0"
            max="35"
            onChange={(e) => setFeed(+e.target.value)}
          />
        </label>
        <p>
          Recycle surge at 17% conversion ·{" "}
          {((((1 + feed / 100) * 0.83) / 0.17 / 4 - 1) * 100).toFixed(1)}%
        </p>
      </section>
      {run.channels.passive_input && (
        <section className="panel">
          <h2>Passive log and planned step</h2>
          <svg
            viewBox="0 0 360 125"
            role="img"
            aria-label="Input change versus level change"
          >
            <path d="M20 100H340 M160 112V8" stroke="#74858a" />
            {run.channels.passive_input.map((u, i) =>
              i % 3 ? null : (
                <circle
                  key={i}
                  cx={160 + u * 650}
                  cy={100 - (run.naive_series[i] || 0) * 290}
                  r="1.5"
                  fill="#e69c71"
                />
              ),
            )}
            <line
              x1="160"
              y1="100"
              x2={160 + run.experiment.value * 650}
              y2={100 - (run.control_os_series.at(-1) || 0) * 290}
              stroke="#5ce4bf"
            />
          </svg>
        </section>
      )}
    </>
  );
}
