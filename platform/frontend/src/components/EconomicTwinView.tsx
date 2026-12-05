"use client";
import { useEffect, useRef, useState } from "react";
import { diagnoseWithFallback, DiagnosisExecution, Tick } from "../lib/api";
import { appendWorkspaceEventStatus, getActivePlantCase } from "../lib/caseWorkspaceStore";
import { assertEconomicResponse } from "../lib/diagnosisResponse";
import { recordRejectedDiagnosis, rejectedDiagnosisStorageNotice } from "../lib/diagnosisRejection";
import {
  EconomicDispatchResult,
  EXAMPLE_TOU_TARIFF_24H,
  parseTariffCsvWithScope,
  planEconomicDispatch,
} from "../lib/economicDispatch";

function DispatchChart({ res }: { res: EconomicDispatchResult }) {
  const w = 640;
  const h = 190;
  const n = res.horizonHours;
  const x = (i: number) => 44 + (i / Math.max(n - 1, 1)) * (w - 60);
  const y = (soc: number) => h - 26 - soc * (h - 44);
  const pathOf = (arr: number[]) =>
    arr.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label="Arbitrage-only vs Layer C shielded state-of-charge trajectory"
      style={{ width: "100%", maxWidth: "680px", display: "block", marginTop: "0.75rem" }}
    >
      <rect x="44" y="18" width={w - 60} height={h - 44} fill="#0e1b1e" stroke="#2c4449" />
      <line
        x1="44"
        x2={w - 16}
        y1={y(res.reserveFloor)}
        y2={y(res.reserveFloor)}
        stroke="#e86f68"
        strokeDasharray="5 4"
        strokeWidth="1.5"
      />
      <text x="50" y={Math.max(30, y(res.reserveFloor) - 4)} fill="#e86f68" fontSize="10">
        Layer C reserve floor ({(res.reserveFloor * 100).toFixed(0)}%)
      </text>
      <line
        x1={x(res.contingencyHour)}
        x2={x(res.contingencyHour)}
        y1="18"
        y2={h - 26}
        stroke="#f2bd91"
        strokeDasharray="3 3"
        strokeWidth="1.2"
      />
      <text x={Math.min(w - 135, x(res.contingencyHour) + 4)} y="30" fill="#f2bd91" fontSize="10">
        Trip hr {res.contingencyHour} (-{(res.contingencyDraw * 100).toFixed(0)}%)
      </text>
      <polyline points={pathOf(res.socUnshielded)} fill="none" stroke="#eda780" strokeWidth="1.8" />
      <polyline points={pathOf(res.socShielded)} fill="none" stroke="#5ce4bf" strokeWidth="2.0" />
      <text x="48" y={h - 6} fill="#92a9ad" fontSize="10">
        Amber: Arbitrage-only model · Teal: Candidate reserve model (simulation)
      </text>
      <text x="4" y="24" fill="#92a9ad" fontSize="10">
        100%
      </text>
      <text x="12" y={h - 26} fill="#92a9ad" fontSize="10">
        0%
      </text>
    </svg>
  );
}

type TariffSource = { name: string; sha256: string[]; evidenceClass: "simulated" | "historical" | "observed"; inputScope: string; evidenceClassBasis: string };

export function EconomicTwinView({
  frame,
  inject,
}: {
  frame?: Tick;
  inject: (s: string) => void;
}) {
  const activeCase = getActivePlantCase();
  const [prices, setPrices] = useState<number[]>(EXAMPLE_TOU_TARIFF_24H);
  const [sourceLabel, setSourceLabel] = useState("24h Industrial TOU Tariff (Default)");
  const [inputSource, setInputSource] = useState<TariffSource>({
    name: "24h Industrial TOU Tariff (Default)", sha256: [], evidenceClass: "simulated",
    inputScope: "24 generated hourly price entries; no absolute tariff dates.", evidenceClassBasis: "built-in example dataset",
  });
  const [uploadEvidenceClass, setUploadEvidenceClass] = useState<TariffSource["evidenceClass"]>("historical");
  const [reserve, setReserve] = useState(0.25);
  const [draw, setDraw] = useState(0.2);
  const [error, setError] = useState("");
  const [execution, setExecution] = useState<DiagnosisExecution>("offline-kernel");
  const requestSequence = useRef(0);
  const [result, setResult] = useState<EconomicDispatchResult | null>(() =>
    planEconomicDispatch(EXAMPLE_TOU_TARIFF_24H, 0.5, 0.25, 0.1, 0.05, null, 0.2),
  );

  async function recompute(nextPrices: number[], nextReserve: number, nextDraw: number, source: TariffSource = inputSource, record = false) {
    const sequence = ++requestSequence.current;
    const caseIdAtStart = getActivePlantCase();
    try {
      setError("");
      const response = await diagnoseWithFallback(
        "economic-dispatch",
        { prices: nextPrices, soc: 0.5, reserve: nextReserve, max_move: 0.1, ramp: 0.05, contingency_hour: null, contingency_draw: nextDraw },
        () => planEconomicDispatch(nextPrices, 0.5, nextReserve, 0.1, 0.05, null, nextDraw),
        (value) => assertEconomicResponse(value, nextPrices) as unknown as EconomicDispatchResult,
      );
      if (sequence === requestSequence.current) {
        setResult(response.value);
        setExecution(response.execution);
        if (record) {
          const saveStatus = await appendWorkspaceEventStatus({
          workspace: "economic",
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
            initialSoc: 0.5,
            reserve: nextReserve,
            contingencyDraw: nextDraw,
            layer: "B+C",
            inputScope: source.inputScope,
          },
          result: response.value,
          }, caseIdAtStart);
          if (saveStatus !== "saved") setError(saveStatus === "no-active-case"
            ? "Economic result is available, but no Plant Case is selected to save it."
            : saveStatus === "evidence-class-conflict"
              ? "The result's execution mode conflicts with its evidence class, so it was not attached to the Plant Case."
              : saveStatus === "recovery-blocked"
              ? "A Plant Case recovery journal is unreadable or malformed; this analysis was not attached."
              : "Economic result is available, but local case storage rejected the save.");
        }
      }
    } catch (e) {
      if (sequence === requestSequence.current) {
        setResult(null);
        const rejection = record
          ? await recordRejectedDiagnosis(e, {
              workspace: "economic",
              inputEvidenceClass: source.evidenceClass,
              inputEvidenceClassBasis: source.evidenceClassBasis,
              sourceSha256: source.sha256,
              assumptions: {
                source: source.name,
                reserve: nextReserve,
                contingencyDraw: nextDraw,
                layer: "B+C",
                inputScope: source.inputScope,
              },
            }, caseIdAtStart)
          : null;
        setError(String(e instanceof Error ? e.message : e) + rejectedDiagnosisStorageNotice(rejection));
      }
    }
  }

  useEffect(() => {
    void recompute(prices, reserve, draw);
    // Initial request only; controls call recompute with their current values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="panel">
      <small>CONTINGENCY SIMULATOR &amp; ECONOMIC TWIN</small>
      <h2>Dispatch &amp; reserve</h2>
      {activeCase && <p>Linked case · {activeCase}</p>}
      {!activeCase && <p>Analysis is not attached to a case. Select a case in Loop review to preserve it in the shift bundle.</p>}
      <p>
        Generator trip draws on stored energy. A delay shift changes the model
        delay by 35%.
      </p>
      <div className="chips">
        <button disabled={!frame} onClick={() => inject("generator_trip")}>
          Simulate generator trip (live)
        </button>
        <button disabled={!frame} onClick={() => inject("delay_shift")}>
          Simulate delay shift (live)
        </button>
      </div>
      <p>
        {frame
          ? "Active fault · " + frame.state.fault
          : "Connect the backend to inject a live contingency."}
      </p>

      <div style={{ marginTop: "1rem", borderTop: "1px solid #2c4449", paddingTop: "0.75rem" }}>
        <small>OFFLINE TARIFF PLANNER · LAYER B ECONOMIC MPC VS. LAYER C RESERVE</small>
        <h3>{sourceLabel}</h3>
        <p>Current input evidence · {inputSource.evidenceClass} ({inputSource.evidenceClassBasis})</p>
        <div style={{ display: "flex", gap: "0.9rem", flexWrap: "wrap", alignItems: "center" }}>
          <label>
            Next upload data class{" "}
            <select value={uploadEvidenceClass} onChange={(e) => setUploadEvidenceClass(e.target.value as TariffSource["evidenceClass"])}>
              <option value="historical">Historical</option>
              <option value="observed">Observed</option>
              <option value="simulated">Simulated</option>
            </select>
          </label>
          <small>Choose from the source context; the class is recorded as a reviewer declaration, not inferred from the filename.</small>
          <label>
            Upload tariff CSV (<code>hour,price</code>){" "}
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  void f.text().then(async (txt) => {
                    try {
                      const parsed = parseTariffCsvWithScope(txt);
                      const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt));
                      const source = {
                        name: f.name,
                        sha256: [Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("")],
                        evidenceClass: uploadEvidenceClass,
                        inputScope: parsed.inputScope,
                        evidenceClassBasis: "reviewer-declared in the upload control",
                      };
                      setPrices(parsed.prices);
                      setSourceLabel(f.name);
                      setInputSource(source);
                      void recompute(parsed.prices, reserve, draw, source, true);
                    } catch (err) {
                      setError(String(err instanceof Error ? err.message : err));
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
              const source = {
                name: "24h Industrial TOU Tariff (Default)",
                sha256: [] as string[],
                evidenceClass: "simulated" as const,
                inputScope: "24 generated hourly price entries; no absolute tariff dates.",
                evidenceClassBasis: "built-in example dataset",
              };
              setPrices(EXAMPLE_TOU_TARIFF_24H);
              setSourceLabel("24h Industrial TOU Tariff (Default)");
              setInputSource(source);
              void recompute(EXAMPLE_TOU_TARIFF_24H, reserve, draw, source, true);
            }}
          >
            Reset 24h TOU tariff
          </button>
          <label>
            Layer C reserve ({(reserve * 100).toFixed(0)}%):{" "}
            <input
              type="range"
              min="0"
              max="0.45"
              step="0.05"
              value={reserve}
              onChange={(e) => {
                const v = Number(e.target.value);
                setReserve(v);
                void recompute(prices, v, draw, inputSource, true);
              }}
            />
          </label>
          <label>
            Contingency draw ({(draw * 100).toFixed(0)}%):{" "}
            <input
              type="range"
              min="0.05"
              max="0.35"
              step="0.05"
              value={draw}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDraw(v);
                void recompute(prices, reserve, v, inputSource, true);
              }}
            />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        {result && (
          <div style={{ marginTop: "0.75rem" }}>
            <p>{result.plainExplanation}</p>
            <div className="chips">
              <span>Kernel · {execution === "fastapi" ? "configured API" : "offline TypeScript"}</span>
              <span>
                Arbitrage-Only · {result.unshieldedTrip ? "TRIP (Shortfall)" : "Survived"}
              </span>
              <span>
                Candidate model · {result.shieldedTrip ? "TRIP (Raise reserve)" : "Survived (0% shortfall)"}
              </span>
              <span>Reserve insurance · {result.reserveInsuranceCost.toFixed(2)}</span>
              <span>Min SOC · {(result.shieldedMinSoc * 100).toFixed(0)}%</span>
            </div>
            <DispatchChart res={result} />
          </div>
        )}
      </div>
    </section>
  );
}
