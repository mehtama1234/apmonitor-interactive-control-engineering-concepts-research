"use client";
import { useState } from "react";
import {
  analyzeUnitCsv,
  CounterfactualResult,
  formatUnitHandoffJson,
  formatUnitHandoffText,
  simulateFeedforwardRemediation,
  UnitAnalysis,
} from "../lib/multiLoop";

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

function CounterfactualChart({ rem }: { rem: CounterfactualResult }) {
  const allVals = [
    ...rem.naiveY,
    ...rem.controlOsY,
    ...rem.sp,
    ...(rem.safetyHi !== null ? [rem.safetyHi] : []),
  ];
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  const pad = Math.max((maxV - minV) * 0.12, 0.25);
  const lo = minV - pad;
  const hi = maxV + pad;
  const w = 640;
  const h = 190;
  const x = (i: number) => 44 + (i / Math.max(rem.sp.length - 1, 1)) * (w - 60);
  const y = (v: number) => h - 24 - ((v - lo) / (hi - lo)) * (h - 40);
  const pathOf = (arr: number[]) =>
    arr.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={`Counterfactual trajectory for ${rem.target}`}
      style={{ width: "100%", maxWidth: "680px", display: "block", marginTop: "0.75rem" }}
    >
      <rect x="44" y="16" width={w - 60} height={h - 40} fill="#0e1b1e" stroke="#2c4449" />
      {rem.safetyHi !== null && (
        <>
          <line
            x1="44"
            x2={w - 16}
            y1={y(rem.safetyHi)}
            y2={y(rem.safetyHi)}
            stroke="#e86f68"
            strokeDasharray="5 4"
            strokeWidth="1.5"
          />
          <text x="50" y={Math.max(28, y(rem.safetyHi) - 4)} fill="#e86f68" fontSize="10">
            Layer C safety ceiling ({rem.safetyHi.toFixed(2)})
          </text>
        </>
      )}
      <polyline
        points={pathOf(rem.sp)}
        fill="none"
        stroke="#7e979c"
        strokeDasharray="3 3"
        strokeWidth="1.2"
      />
      <polyline points={pathOf(rem.naiveY)} fill="none" stroke="#eda780" strokeWidth="1.8" />
      <polyline points={pathOf(rem.controlOsY)} fill="none" stroke="#5ce4bf" strokeWidth="2.0" />
      <text x="48" y={h - 6} fill="#92a9ad" fontSize="10">
        Amber: Reactive PI · Teal: Control OS (FF + Anti-Windup + CBF-QP) · Dashed: SP
      </text>
      <text x="4" y="24" fill="#92a9ad" fontSize="10">
        {hi.toFixed(1)}
      </text>
      <text x="4" y={h - 26} fill="#92a9ad" fontSize="10">
        {lo.toFixed(1)}
      </text>
    </svg>
  );
}

export function UnitCrossLoop() {
  const [analysis, setAnalysis] = useState<UnitAnalysis | null>(null);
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
  const [error, setError] = useState("");

  async function loadText(text: string, name: string) {
    try {
      setError("");
      setRemediation(null);
      setActivePair(null);
      setAnalysis(analyzeUnitCsv(text));
      setRawText(text);
      setSourceName(name);
      setSourceSha256(await sha256Hex(text));
    } catch (e) {
      setAnalysis(null);
      setRawText("");
      setSourceSha256("");
      setError(String(e instanceof Error ? e.message : e));
    }
  }

  async function loadExample() {
    try {
      const res = await fetch("./examples/loop-doctor/unit-multi-loop.csv");
      if (!res.ok) throw Error("Unit example unavailable.");
      await loadText(await res.text(), "Example 5-loop unit export");
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
  }

  function runRemediation(
    source: string,
    target: string,
    lead: number,
    shieldEnabled: boolean,
    ceilingText: string,
  ) {
    try {
      setError("");
      const parsedHi =
        shieldEnabled && ceilingText.trim() !== "" && Number.isFinite(Number(ceilingText))
          ? Number(ceilingText)
          : null;
      const base = simulateFeedforwardRemediation(rawText, source, target, lead, parsedHi);
      if (shieldEnabled && ceilingText.trim() === "") {
        const defaultHi = Number((Math.max(...base.sp) + 1.0).toFixed(2));
        setSafetyHiInput(String(defaultHi));
        setRemediation(
          simulateFeedforwardRemediation(rawText, source, target, lead, defaultHi),
        );
      } else {
        setRemediation(base);
      }
      setActivePair({ source, target, lead });
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err));
    }
  }

  return (
    <section className="panel">
      <small>PLANTWIDE · CROSS-LOOP ATTRIBUTION</small>
      <h2>Unit disturbance &amp; coupling check</h2>
      <p>
        Import a multi-loop historian CSV (<code>time, loop, pv, sp</code>) to separate
        upstream disturbance sources (feedforward/cascade candidates) from zero-lag
        ambiguous cycles and bidirectional RGA coupling.
      </p>
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
        <label>
          Upload multi-loop CSV{" "}
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void f.text().then((txt) => loadText(txt, f.name));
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
                  Enable Layer C CBF-QP safety ceiling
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
