"use client";
import { useState } from "react";
import { Tick } from "../lib/api";
import {
  auditRegimeDriftCsv,
  buildShiftedRegimeExample,
  DriftAuditResult,
} from "../lib/driftAudit";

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
  const [baseCsv, setBaseCsv] = useState("");
  const [currCsv, setCurrCsv] = useState("");
  const [loopFilter, setLoopFilter] = useState("");
  const [audit, setAudit] = useState<DriftAuditResult | null>(null);
  const [error, setError] = useState("");

  function runAudit(b: string, c: string, loop: string) {
    try {
      setError("");
      setAudit(auditRegimeDriftCsv(b, c, loop.trim() || undefined));
    } catch (e) {
      setAudit(null);
      setError(String(e instanceof Error ? e.message : e));
    }
  }

  function loadExample() {
    const ex = buildShiftedRegimeExample();
    setBaseCsv(ex.baselineCsv);
    setCurrCsv(ex.currentCsv);
    setLoopFilter("");
    runAudit(ex.baselineCsv, ex.currentCsv, "");
  }

  const activeDistance = audit?.mahalanobisDistance ?? latest?.state.mahalanobis ?? 0;

  return (
    <section className="panel">
      <small>WAFER METROLOGY &amp; REGIME COMPARABILITY</small>
      <h2>VM confidence &amp; drift gate</h2>
      <p>{audit?.vmGate ?? latest?.state.vm_gate ?? "Reference · VM enabled"}</p>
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
                    if (currCsv) runAudit(txt, currCsv, loopFilter);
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
                    if (baseCsv) runAudit(baseCsv, txt, loopFilter);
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
                if (baseCsv && currCsv) runAudit(baseCsv, currCsv, val);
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
