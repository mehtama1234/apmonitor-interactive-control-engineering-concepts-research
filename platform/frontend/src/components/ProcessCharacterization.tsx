"use client";
import { useRef, useState } from "react";
import { diagnoseWithFallback, DiagnosisExecution } from "../lib/api";
import { appendWorkspaceEventStatus, getActivePlantCase } from "../lib/caseWorkspaceStore";
import { recordRejectedDiagnosis, rejectedDiagnosisStorageNotice } from "../lib/diagnosisRejection";
import { assertExcitationResponse, assertLpmResponse } from "../lib/diagnosisResponse";
import { maxLocalImportBytes } from "../lib/importLimits.js";
import {
  fetchReadOnlyHistorianWindow,
  listReadOnlyHistorianTags,
} from "../lib/caseVaultClient";
import {
  diagnoseLpm,
  ExcitationResult,
  LpmClassification,
  parseCharacterizationInput,
  screenExcitation,
} from "../lib/processCharacterization";

const sample = Array.from(
  { length: 32 },
  (_, i) =>
    `${(40 + Math.sin(i * 0.63) * 8 + (i % 7 === 0 ? 4 : 0)).toFixed(3)}, ${(55 + Math.sin((i - 2) * 0.63) * 5).toFixed(3)}`,
).join("\n");

type InputSource = {
  name: string;
  sha256: string[];
  evidenceClass: "simulated" | "historical" | "observed";
  evidenceClassBasis: string;
};

async function sha256Hex(text: string): Promise<string[]> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [
      Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join(""),
    ];
  }
  return [];
}

export function ProcessCharacterization() {
  const [text, setText] = useState(sample);
  const [manual, setManual] = useState(false);
  const [uMin, setUMin] = useState(0);
  const [uMax, setUMax] = useState(100);
  const [uploadEvidenceClass, setUploadEvidenceClass] =
    useState<InputSource["evidenceClass"]>("historical");
  const [inputSource, setInputSource] = useState<InputSource>({
    name: "Illustrative 32-pair sample",
    sha256: [],
    evidenceClass: "simulated",
    evidenceClassBasis: "built-in illustrative numeric pairs; no external source file",
  });
  const [result, setResult] = useState<{
    lpm: LpmClassification;
    excitation: ExcitationResult;
    sampleCount: number;
    skippedRows: number;
    lpmExecution: DiagnosisExecution;
    excitationExecution: DiagnosisExecution;
  } | null>(null);
  const [error, setError] = useState("");
  const [saveNotice, setSaveNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [connectorTags, setConnectorTags] = useState<string[]>([]);
  const [selectedTag, setSelectedTag] = useState("");
  const requestSequence = useRef(0);

  async function loadConnectorTags() {
    try {
      setError("");
      const res = await listReadOnlyHistorianTags();
      const tags = Array.isArray(res.tags) ? res.tags.map(String) : [];
      setConnectorTags(tags);
      if (tags.length > 0 && !selectedTag) setSelectedTag(tags[0]);
      if (tags.length === 0) setSaveNotice("Read-only connector reported 0 available tags.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function pullConnectorWindow() {
    if (!selectedTag) return;
    try {
      setError("");
      setSaveNotice("");
      const win = await fetchReadOnlyHistorianWindow({ tag: selectedTag, max_samples: 2000 });
      const pairs = (win.op as number[]).map((uVal: number, i: number) => `${uVal}, ${win.pv[i]}`).join("\n");
      setText(pairs);
      setManual(Boolean(win.manual));
      setInputSource({
        name: `${win.connector}:${win.asset_tag}`,
        sha256: typeof win.source_sha256 === "string" ? [win.source_sha256] : [],
        evidenceClass: "historical",
        evidenceClassBasis: `read-only ${win.connector} ingest (${win.sample_count} samples, ${win.quality_rejected} quality-rejected)`,
      });
      setSaveNotice(`Loaded ${win.sample_count} samples from read-only connector (${win.asset_tag}).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function run() {
    const sequence = ++requestSequence.current;
    const caseIdAtStart = getActivePlantCase();
    setBusy(true);
    setError("");
    setSaveNotice("");
    setResult(null);
    try {
      const parsed = parseCharacterizationInput(text);
      if (!Number.isFinite(uMin) || !Number.isFinite(uMax) || uMax <= uMin) {
        throw Error("Actuator upper limit (u_max) must exceed lower limit (u_min).");
      }
      const [lpmRes, excRes] = await Promise.all([
        diagnoseWithFallback(
          "lpm",
          { u: parsed.u, y: parsed.y, manual, u_min: uMin, u_max: uMax },
          () => diagnoseLpm({ u: parsed.u, y: parsed.y, manual, uMin, uMax }),
          assertLpmResponse,
        ),
        diagnoseWithFallback(
          "excitation",
          { u_series: parsed.u, y_series: parsed.y },
          () => screenExcitation(parsed.u, parsed.y),
          assertExcitationResponse,
        ),
      ]);
      if (sequence !== requestSequence.current) return;

      setResult({
        lpm: lpmRes.value,
        excitation: excRes.value,
        sampleCount: parsed.sampleCount,
        skippedRows: parsed.skippedRows,
        lpmExecution: lpmRes.execution,
        excitationExecution: excRes.execution,
      });

      if (caseIdAtStart) {
        const primary = excRes.execution === "fastapi" ? excRes : lpmRes;
        const resultEvidenceClass =
          inputSource.evidenceClass === "simulated" ? "simulated" : "historical";
        const saveStatus = await appendWorkspaceEventStatus(
          {
            workspace: "crossLoop",
            status: excRes.value.sampleSupport ? "completed" : "inconclusive",
            execution: primary.execution,
            engine: primary.engine,
            engineVersion: primary.engineVersion,
            engineRevision: primary.engineRevision,
            engineMetadataSource: primary.engineMetadataSource,
            fallbackReason: primary.fallbackReason,
            apiHostClass: primary.apiHostClass,
            apiRequestAttempted: primary.apiRequestAttempted,
            evidenceClass: resultEvidenceClass,
            inputEvidenceClass: inputSource.evidenceClass,
            inputEvidenceClassBasis: inputSource.evidenceClassBasis,
            sourceSha256: inputSource.sha256,
            assumptions: {
              source: inputSource.name,
              layer: "A",
              simulation: "process-characterization",
              manual,
              uMin,
              uMax,
              sampleCount: parsed.sampleCount,
              skippedRows: parsed.skippedRows,
              lpmExecution: lpmRes.execution,
              excitationExecution: excRes.execution,
              inputScope: `${parsed.sampleCount} paired u/y samples (${parsed.sourceFormat}); association does not establish causal direction.`,
            },
            result: {
              lpm: lpmRes.value,
              excitation: excRes.value,
            },
          },
          caseIdAtStart,
        );
        if (saveStatus === "saved") {
          setSaveNotice("Attached characterization to the active Plant Case.");
        } else if (saveStatus !== "no-active-case") {
          setSaveNotice(
            saveStatus === "case-deleted"
              ? "Active Plant Case was removed while running; characterization was not attached."
              : saveStatus === "evidence-class-conflict"
                ? "Result execution mode conflicts with its evidence class; not attached to Plant Case."
                : saveStatus === "recovery-blocked"
                  ? "Plant Case recovery journal is unreadable or malformed; characterization was not attached."
                  : "Characterization succeeded, but local Plant Case storage rejected the save.",
          );
        }
      }
    } catch (e) {
      if (sequence !== requestSequence.current) return;
      const rejection = caseIdAtStart
        ? await recordRejectedDiagnosis(
            e,
            {
              workspace: "crossLoop",
              inputEvidenceClass: inputSource.evidenceClass,
              inputEvidenceClassBasis: inputSource.evidenceClassBasis,
              sourceSha256: inputSource.sha256,
              assumptions: {
                source: inputSource.name,
                layer: "A",
                simulation: "process-characterization",
                manual,
                uMin,
                uMax,
              },
            },
            caseIdAtStart,
          )
        : null;
      setError(
        (e instanceof Error ? e.message : String(e)) +
          rejectedDiagnosisStorageNotice(rejection),
      );
    } finally {
      if (sequence === requestSequence.current) setBusy(false);
    }
  }

  return (
    <section className="panel process-characterization">
      <header>
        <div>
          <small>LAYER A · API WITH OFFLINE KERNEL PARITY</small>
          <h2>Process characterization</h2>
        </div>
        <span className="sd-tag sd-tag--reading">LPM + excitation</span>
      </header>
      <p>
        Upload a single-loop CSV (<code>op/u</code> and <code>pv/y</code> columns) or paste
        aligned controller-output and process-value pairs. When connected and consented, only
        parsed numeric arrays and range bounds are sent to the configured API; otherwise the
        verified offline TypeScript kernel runs in-browser and attaches results to the active
        Plant Case.
      </p>
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center", marginBottom: "0.75rem" }}>
        <label>
          Input class{" "}
          <select
            value={uploadEvidenceClass}
            onChange={(e) =>
              setUploadEvidenceClass(e.target.value as InputSource["evidenceClass"])
            }
          >
            <option value="historical">Historical export</option>
            <option value="observed">Observed plant window</option>
            <option value="simulated">Simulated / synthetic</option>
          </select>
        </label>
        <label>
          Upload loop CSV{" "}
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void (async () => {
                  try {
                    if (file.size > maxLocalImportBytes) throw Error("Use an export under 32 MB.");
                    const raw = await file.text();
                    const hash = await sha256Hex(raw);
                    setText(raw);
                    setError("");
                    setSaveNotice("");
                    setInputSource({
                      name: file.name,
                      sha256: hash,
                      evidenceClass: uploadEvidenceClass,
                      evidenceClassBasis: `user-declared ${uploadEvidenceClass} CSV upload`,
                    });
                  } catch (err) {
                    setError(err instanceof Error ? err.message : String(err));
                  }
                })();
              }
              e.target.value = "";
            }}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={manual}
            onChange={(e) => setManual(e.target.checked)}
          />{" "}
          Manual mode
        </label>
        <label>
          u_min{" "}
          <input
            type="number"
            value={uMin}
            onChange={(e) => setUMin(Number(e.target.value))}
            style={{ width: "4.5rem" }}
          />
        </label>
        <label>
          u_max{" "}
          <input
            type="number"
            value={uMax}
            onChange={(e) => setUMax(Number(e.target.value))}
            style={{ width: "4.5rem" }}
          />
        </label>
        <button type="button" onClick={() => void loadConnectorTags()}>
          List connector tags
        </button>
        {connectorTags.length > 0 && (
          <>
            <select value={selectedTag} onChange={(e) => setSelectedTag(e.target.value)}>
              {connectorTags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => void pullConnectorWindow()}>
              Pull read-only window
            </button>
          </>
        )}
      </div>
      <label>
        Controller output, process value (or CSV)
        <textarea
          aria-label="Controller output and process value pairs"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setInputSource({
              name: "Pasted numeric pairs",
              sha256: [],
              evidenceClass: "simulated",
              evidenceClassBasis: "user-edited numeric pairs; no external source file",
            });
          }}
          rows={6}
        />
      </label>
      <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap", marginTop: "0.5rem" }}>
        <button className="sd-btn sd-btn--primary" onClick={() => void run()} disabled={busy}>
          {busy ? "Analyzing…" : "Run characterization"}
        </button>
        <small>
          Source · {inputSource.name}
          {inputSource.sha256[0] ? ` (${inputSource.sha256[0].slice(0, 12)})` : ""}
        </small>
      </div>
      {error && (
        <p role="alert" className="bad">
          {error}
        </p>
      )}
      {saveNotice && <p role="status">{saveNotice}</p>}
      {result && (
        <div className="characterization-results" aria-live="polite">
          <article>
            <small>LOOP PERFORMANCE MONITOR</small>
            <h3>{result.lpm.replaceAll("_", " ")}</h3>
            <p>
              {result.sampleCount} paired samples
              {result.skippedRows > 0 ? ` (${result.skippedRows} non-finite rows skipped)` : ""}.
              Validate against operating mode and actuator travel before acting.
            </p>
            <small>
              Kernel ·{" "}
              {result.lpmExecution === "fastapi" ? "configured API" : "offline TypeScript"}
            </small>
          </article>
          <article>
            <small>EXCITATION SUPPORT</small>
            <h3>{result.excitation.classification.replaceAll("_", " ")}</h3>
            <p>
              Sample support: {String(result.excitation.sampleSupport)} · rank{" "}
              {result.excitation.rank}/3 · correlation {result.excitation.correlation.toFixed(3)}.{" "}
              {result.excitation.sampleSupport
                ? "Excitation passes 3-lag rank and correlation screens; still verify open-loop vs. closed-loop intent."
                : "Low rank or high instantaneous correlation warns of closed-loop confounding; do not fit passive gains without a planned test."}
            </p>
            <small>
              Kernel ·{" "}
              {result.excitationExecution === "fastapi" ? "configured API" : "offline TypeScript"}
            </small>
          </article>
        </div>
      )}
    </section>
  );
}
