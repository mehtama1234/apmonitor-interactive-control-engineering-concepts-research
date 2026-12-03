"use client";
import { useState } from "react";
import { Tick, Run } from "../lib/api";
import {
  auditSafetyShield,
  buildSurgeExampleSeries,
  parseSafetyCsv,
  SafetyShieldAuditResult,
} from "../lib/safetyAudit";

function ShieldAuditChart({ res }: { res: SafetyShieldAuditResult }) {
  const all = [...res.naiveY, ...res.noResetY, ...res.controlOsY, ...res.sp, res.safetyHi];
  const lo = Math.min(...all) - 1.5;
  const hi = Math.max(...all) + 1.5;
  const w = 640;
  const h = 190;
  const x = (i: number) => 44 + (i / Math.max(res.sp.length - 1, 1)) * (w - 60);
  const y = (v: number) => h - 26 - ((v - lo) / (hi - lo)) * (h - 44);
  const pathOf = (arr: number[]) =>
    arr.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label="Safety shield trajectory comparing naive PI, no-reset override, and Control OS CBF-QP"
      style={{ width: "100%", maxWidth: "680px", display: "block", marginTop: "0.75rem" }}
    >
      <rect x="44" y="18" width={w - 60} height={h - 44} fill="#0e1b1e" stroke="#2c4449" />
      <line
        x1="44"
        x2={w - 16}
        y1={y(res.safetyHi)}
        y2={y(res.safetyHi)}
        stroke="#e86f68"
        strokeDasharray="5 4"
        strokeWidth="1.5"
      />
      <text x="50" y={Math.max(30, y(res.safetyHi) - 4)} fill="#e86f68" fontSize="10">
        Safety ceiling ({res.safetyHi.toFixed(1)})
      </text>
      <polyline
        points={pathOf(res.noResetY)}
        fill="none"
        stroke="#8da4a9"
        strokeDasharray="4 3"
        strokeWidth="1.4"
      />
      <polyline points={pathOf(res.naiveY)} fill="none" stroke="#eda780" strokeWidth="1.8" />
      <polyline points={pathOf(res.controlOsY)} fill="none" stroke="#5ce4bf" strokeWidth="2.0" />
      <text x="48" y={h - 6} fill="#92a9ad" fontSize="10">
        Amber: Naive PI · Dashed: No-Reset Override · Teal: Control OS (CBF-QP + External Reset)
      </text>
      <text x="4" y="24" fill="#92a9ad" fontSize="10">
        {hi.toFixed(0)}
      </text>
      <text x="4" y={h - 26} fill="#92a9ad" fontSize="10">
        {lo.toFixed(0)}
      </text>
    </svg>
  );
}

export function SafetyShieldView({
  frames,
  run,
}: {
  frames: Tick[];
  run: Run;
}) {
  const frame = frames.at(-1);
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
  const [safetyHi, setSafetyHi] = useState(80.0);
  const [alpha, setAlpha] = useState(0.5);
  const [auditError, setAuditError] = useState("");
  const [audit, setAudit] = useState<SafetyShieldAuditResult | null>(() => {
    const def = buildSurgeExampleSeries();
    return auditSafetyShield(def.pv, def.sp, 80.0, 4.0, 0.5);
  });

  function recompute(nextSeries: { pv: number[]; sp: number[] }, hi: number, a: number) {
    try {
      setAuditError("");
      setAudit(auditSafetyShield(nextSeries.pv, nextSeries.sp, hi, 4.0, a));
    } catch (e) {
      setAudit(null);
      setAuditError(String(e instanceof Error ? e.message : e));
    }
  }

  return (
    <section className="panel">
      <small>{frame ? "LIVE STORAGE TWIN" : "REFERENCE STORAGE TWIN"}</small>
      <h2>Safety envelope</h2>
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
        <small>OFFLINE LAYER C STRESS TEST · OVERRIDE, EXTERNAL RESET &amp; CBF-QP SHIELD</small>
        <h3>{sourceLabel}</h3>
        <div style={{ display: "flex", gap: "0.9rem", flexWrap: "wrap", alignItems: "center" }}>
          <label>
            Upload loop CSV (<code>time,pv,sp</code>){" "}
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  void f.text().then((txt) => {
                    try {
                      const parsed = parseSafetyCsv(txt);
                      const nextHi = Number((Math.max(...parsed.sp) + 10).toFixed(1));
                      setSeries(parsed);
                      setSafetyHi(nextHi);
                      setSourceLabel(f.name);
                      recompute(parsed, nextHi, alpha);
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
              setSeries(def);
              setSafetyHi(80.0);
              setAlpha(0.5);
              setSourceLabel("Vessel pressure surge (Default)");
              recompute(def, 80.0, 0.5);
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
                if (Number.isFinite(v)) recompute(series, v, alpha);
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
                recompute(series, safetyHi, v);
              }}
            />
          </label>
        </div>
        {auditError && <p role="alert">{auditError}</p>}
        {audit && (
          <div style={{ marginTop: "0.75rem" }}>
            <p>{audit.plainExplanation}</p>
            <div className="chips">
              <span>
                Violations · {audit.naiveViolations} (Naive) → {audit.controlOsViolations} (Control OS)
              </span>
              <span>CBF interventions · {audit.cbfInterventions}</span>
              <span>
                Peak integrator · {audit.noResetPeakIntegrator.toFixed(1)} (No-Reset) →{" "}
                {audit.controlOsPeakIntegrator.toFixed(1)} (Ext-Reset)
              </span>
            </div>
            <ShieldAuditChart res={audit} />
          </div>
        )}
      </div>
    </section>
  );
}
