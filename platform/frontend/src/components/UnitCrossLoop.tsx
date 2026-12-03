"use client";
import { useState } from "react";
import {
  analyzeUnitCsv,
  CounterfactualResult,
  simulateFeedforwardRemediation,
  UnitAnalysis,
} from "../lib/multiLoop";

export function UnitCrossLoop() {
  const [analysis, setAnalysis] = useState<UnitAnalysis | null>(null);
  const [rawText, setRawText] = useState("");
  const [remediation, setRemediation] = useState<CounterfactualResult | null>(null);
  const [sourceName, setSourceName] = useState("");
  const [error, setError] = useState("");

  async function loadText(text: string, name: string) {
    try {
      setError("");
      setRemediation(null);
      setAnalysis(analyzeUnitCsv(text));
      setRawText(text);
      setSourceName(name);
    } catch (e) {
      setAnalysis(null);
      setRawText("");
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
                          onClick={() => {
                            try {
                              setRemediation(
                                simulateFeedforwardRemediation(
                                  rawText,
                                  lk.source,
                                  lk.target,
                                  lk.leadSamples,
                                ),
                              );
                            } catch (err) {
                              setError(String(err instanceof Error ? err.message : err));
                            }
                          }}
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
          {remediation && (
            <div style={{ marginTop: "1rem" }}>
              <h3>
                Counterfactual remediation · {remediation.source} → {remediation.target}
              </h3>
              <p>{remediation.plainExplanation}</p>
              <p>
                Peak error: {remediation.peakNaive.toFixed(2)} (reactive PI) →{" "}
                {remediation.peakControlOs.toFixed(2)} (Control OS FF)
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
