"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import type { CourseUnit } from "../lib/courseManifest";

type MasteryEntry = {
  layersRead?: number[];
  rubricPick?: "strong" | "partial" | "misconception";
};

type DiagnosticScenario = {
  id: string;
  unitSlug: string;
  domain: string;
  prompt: string;
  correctLimit: string;
  options: Array<{ id: string; label: string; limit: string }>;
  causalWhy: string;
  labProof: string;
  disproofTest: string;
  workspace: string;
};

const SCENARIOS: DiagnosticScenario[] = [
  {
    id: "diag-01",
    unitSlug: "process-dynamics-system-identification",
    domain: "Tank Level · System Identification",
    prompt:
      "A data-science team fits a linear model on 30 days of quiet, closed-loop plant historian data and gets a negative plant gain (-0.40) even though opening the inlet valve physically raises the tank level.",
    correctLimit: "sample_support",
    options: [
      { id: "a", label: "sample_support — closed-loop feedback hid the plant; run planned independent steps first", limit: "sample_support" },
      { id: "b", label: "boundary_constraint — the tank sensor is saturated at 100%", limit: "boundary_constraint" },
      { id: "c", label: "incentive_or_proxy_gap — electricity prices shifted during the night", limit: "incentive_or_proxy_gap" },
    ],
    causalWhy:
      "In closed loop, the controller pushes opposite to unmeasured disturbances, so passive regression learns the negative inverse of the controller instead of the physical plant.",
    labProof: "Lab 01: Passive closed-loop gain = -0.4002; planned steps recover true nonlinear gain (+2.10 at h=1 → +4.10 at h=4).",
    disproofTest: "If adding small, uncorrelated setpoint steps still yields a negative gain, check valve wiring or reverse-acting positioner polarity.",
    workspace: "loop-doctor",
  },
  {
    id: "diag-02",
    unitSlug: "practical-pid-anti-windup",
    domain: "Flow & Pressure · Actuator Saturation",
    prompt:
      "After a temporary supply drop forces a control valve flat against 100% open for 5 minutes, supply returns—but the process variable surges far past setpoint and stays stuck high before slowly coming back.",
    correctLimit: "boundary_constraint",
    options: [
      { id: "a", label: "information — the flow sensor lost calibration during the drop", limit: "information" },
      { id: "b", label: "boundary_constraint — unclamped integral memory wound up against the 100% valve stop", limit: "boundary_constraint" },
      { id: "c", label: "waiting_or_movement — two parallel units are fighting over recycle flow", limit: "waiting_or_movement" },
    ],
    causalWhy:
      "While the valve cannot open past 100%, an unclamped integrator keeps accumulating error. When supply returns, the controller must unwind that stored debt before closing the valve.",
    labProof: "Lab 02: Anti-windup clamping cuts overshoot 78.7% (22.24 → 4.75) and post-load IAE from 253.9 to 72.8.",
    disproofTest: "If clamping the integrator to the actual valve position still leaves the same overshoot, check for mechanical valve stiction or slow sensor lag.",
    workspace: "loop-doctor",
  },
  {
    id: "diag-03",
    unitSlug: "override-constraint-safety-control",
    domain: "Compressor Surge · Safety Override",
    prompt:
      "A high-pressure safety controller sits behind a min-selector next to a normal flow loop. When pressure spikes toward the 80 bar ceiling, the safety controller takes 12.5 seconds to grab the valve and pressure breaches 95 bar.",
    correctLimit: "boundary_constraint",
    options: [
      { id: "a", label: "boundary_constraint — inactive safety controller wound up without external reset feedback", limit: "boundary_constraint" },
      { id: "b", label: "sample_support — not enough historical surges were recorded", limit: "sample_support" },
      { id: "c", label: "incentive_or_proxy_gap — the economic optimizer ignored pressure limits", limit: "incentive_or_proxy_gap" },
    ],
    causalWhy:
      "Without external reset feedback pinning the inactive controller's memory to the actual selected valve command, it must unwind from its rail before crossing the active controller.",
    labProof: "Lab 04: External reset feedback cuts override handoff 12.5s → 0.3s and pressure violations 17.3s → 0.0s.",
    disproofTest: "If external reset is wired to actual valve command and handoff still exceeds 1 second, inspect selector wiring or actuator slew rate.",
    workspace: "safety",
  },
  {
    id: "diag-04",
    unitSlug: "dead-time-slow-sensors-state-estimation",
    domain: "Long Transport Pipe · Dead-Time Mismatch",
    prompt:
      "A Smith predictor gave crisp tracking at full throughput, but when plant flow slowed by 35% (lengthening pipe transit delay), the loop erupted into 83% overshoot oscillations.",
    correctLimit: "feedback_or_delay",
    options: [
      { id: "a", label: "feedback_or_delay — delay mismatch broke internal model cancellation; switch to delay-safe SIMC or flow-scheduled delay", limit: "feedback_or_delay" },
      { id: "b", label: "incentive_or_proxy_gap — peak tariff pricing changed the setpoint", limit: "incentive_or_proxy_gap" },
      { id: "c", label: "information — the lab assay arrived late", limit: "information" },
    ],
    causalWhy:
      "A Smith predictor cancels dead time out of the feedback loop only when its internal delay matches the real pipe. When real transit time shifts 35%, the phase error turns cancellation into positive feedback.",
    labProof: "Lab 05: Smith 35% mismatch spikes overshoot to 83.0% (IAE 32.15), while delay-safe SIMC holds 5.0% overshoot (IAE 21.85).",
    disproofTest: "If updating the predictor delay dynamically with measured flow rate does not restore calm response, check for nonlinear gain changes or valve deadband.",
    workspace: "loop-doctor",
  },
  {
    id: "diag-05",
    unitSlug: "multivariable-coupling-plantwide-control",
    domain: "2×2 Coupled Unit · Distillation & Recycle",
    prompt:
      "Two loops on the same column run fine individually in manual, but whenever both are put in automatic together they drive each other off target and a +15% feed increase creates a +40% recycle surge.",
    correctLimit: "waiting_or_movement",
    options: [
      { id: "a", label: "waiting_or_movement — negative-RGA loop pairing fights across coupled paths and recycle amplifies inventory swings", limit: "waiting_or_movement" },
      { id: "b", label: "sample_support — the historian sampling rate is too slow", limit: "sample_support" },
      { id: "c", label: "information — virtual metrology needs a wet clean", limit: "information" },
    ],
    causalWhy:
      "Pairing actuators to outputs with a negative Relative Gain Array entry reverses the effective sign of each loop when the other loop closes, causing mutual fighting; unanchored recycle loops multiply feed steps.",
    labProof: "Lab 06: Negative RGA (-0.333) drifts to 20.99 error vs 0.001 for positive RGA (+1.333); +15% feed snowballs +40.37% in recycle.",
    disproofTest: "If swapping to positive-RGA pairing still diverges when both loops close, check sign conventions or an unmeasured shared header limit.",
    workspace: "loop-doctor",
  },
  {
    id: "diag-06",
    unitSlug: "semiconductor-virtual-metrology-r2r",
    domain: "Semiconductor Etch · Virtual Metrology & Wet Clean",
    prompt:
      "After a chamber wet clean, a virtual metrology model keeps predicting nominal etch depth while real wafers drift out of spec, and a single-EWMA controller steadily lags behind the linear chamber aging ramp.",
    correctLimit: "information",
    options: [
      { id: "a", label: "information — gate virtual metrology with physical metrology after wet cleans and use Double-EWMA to track drift slope", limit: "information" },
      { id: "b", label: "boundary_constraint — the wafer stage hit its mechanical stop", limit: "boundary_constraint" },
      { id: "c", label: "incentive_or_proxy_gap — fab energy pricing shifted", limit: "incentive_or_proxy_gap" },
    ],
    causalWhy:
      "Wet cleans cause a sudden step change outside the virtual model's calibration regime, while a single integrator always trails a constant ramp by a fixed steady lag.",
    labProof: "Lab 12: Single-EWMA lags a linear ramp by +0.2623 bias; Double-EWMA eliminates bias (-0.0011) and cuts RMSE 0.370 → 0.276.",
    disproofTest: "If physical metrology wafers immediately after wet clean match the virtual prediction within noise, the chamber reset did not invalidate the virtual model.",
    workspace: "drift",
  },
  {
    id: "diag-07",
    unitSlug: "grid-energy-storage-dispatch-control",
    domain: "Grid Battery Storage · Arbitrage vs. Contingency",
    prompt:
      "An economic optimizer maximizes peak-hour revenue by discharging a grid battery down to empty; when a nearby generator trips, grid frequency plunges to 58.98 Hz and trips under-frequency protection.",
    correctLimit: "incentive_or_proxy_gap",
    options: [
      { id: "a", label: "incentive_or_proxy_gap — profit-only objective sold the state-of-charge safety margin; enforce a hard physical reserve floor", limit: "incentive_or_proxy_gap" },
      { id: "b", label: "feedback_or_delay — the battery inverter dead time is 12 seconds", limit: "feedback_or_delay" },
      { id: "c", label: "sample_support — electricity prices had too little variance", limit: "sample_support" },
    ],
    causalWhy:
      "When the optimization score rewards only energy price spreads and assigns zero value to contingency headroom, the solver rationally empties the exact reserve needed to arrest a frequency drop.",
    labProof: "Lab 13: Arbitrage-only trips at 58.98 Hz (2.0 MWh shortfall); buffered SoC reserve holds 59.88 Hz with 0.0 MWh shortfall.",
    disproofTest: "If holding the reserved SoC floor still allows frequency to breach 59.5 Hz during the design trip, the reserve power rating (MW) rather than energy (MWh) is binding.",
    workspace: "economics",
  },
  {
    id: "diag-08",
    unitSlug: "oil-gas-refining-petrochemical-control",
    domain: "Refinery Fired Heater · Multi-Pass Coking",
    prompt:
      "Four parallel furnace passes are held to equal coil outlet temperatures, but one fouled pass hits its 1050°C tube metal ceiling early—forcing the entire unit to cut feed by 25%.",
    correctLimit: "boundary_constraint",
    options: [
      { id: "a", label: "boundary_constraint — balance tube metal temperatures across passes instead of forcing equal outlet temperatures", limit: "boundary_constraint" },
      { id: "b", label: "sample_support — run a step test on the fuel gas header", limit: "sample_support" },
      { id: "c", label: "waiting_or_movement — install a Smith predictor on the stack damper", limit: "waiting_or_movement" },
    ],
    causalWhy:
      "Coke buildup insulates the fouled tube wall, so pushing the same outlet temperature forces higher wall temperature. Shifting feed share away from the fouled pass equalizes distance to the metallurgy ceiling.",
    labProof: "Lab 10: TMT pass balancing cuts tube spread 52.8°C → 14.5°C and unlocks +35.04% safe feed throughput.",
    disproofTest: "If shifting feed off the hottest pass does not lower its tube metal temperature, suspect burner flame impingement or a drifted skin thermocouple.",
    workspace: "safety",
  },
];

async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return "offline-browser-digest-unavailable";
}

export function AssessmentClient({ units }: { units: CourseUnit[] }) {
  const [mastery, setMastery] = useState<Record<string, MasteryEntry>>({});
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [exportNote, setExportNote] = useState("");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("control-os.mastery.v1");
      if (raw) setMastery(JSON.parse(raw));
    } catch {}
  }, []);

  const stats = useMemo(() => {
    const unitsStarted = units.filter((u) => (mastery[u.slug]?.layersRead?.length ?? 0) > 0).length;
    const unitsAllLayers = units.filter((u) => (mastery[u.slug]?.layersRead?.length ?? 0) >= 3).length;
    const answered = Object.keys(picks).length;
    const correct = SCENARIOS.filter((s) => {
      const chosen = s.options.find((o) => o.id === picks[s.id]);
      return chosen?.limit === s.correctLimit;
    }).length;
    return { unitsStarted, unitsAllLayers, answered, correct };
  }, [units, mastery, picks]);

  async function downloadMasteryRecord() {
    const record = {
      schema: "control-os.diagnostic-mastery.v1",
      generated_at: new Date().toISOString(),
      authority_boundary: "Self-assessment & engineering study record. Not a live plant qualification or DCS credential.",
      course_units_total: units.length,
      units_started: stats.unitsStarted,
      units_all_three_layers: stats.unitsAllLayers,
      diagnostic_exam: {
        total_scenarios: SCENARIOS.length,
        answered: stats.answered,
        correct: stats.correct,
      },
      scenario_responses: SCENARIOS.map((s) => {
        const chosen = s.options.find((o) => o.id === picks[s.id]);
        return {
          id: s.id,
          unit_slug: s.unitSlug,
          selected_limit: chosen?.limit ?? null,
          correct: chosen?.limit === s.correctLimit,
        };
      }),
    };
    const canonical = JSON.stringify(record, null, 2);
    const digest = await sha256Hex(canonical);
    const sealed = JSON.stringify({ ...record, record_sha256: digest }, null, 2);
    const blob = new Blob([sealed], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "control-os-diagnostic-mastery.json";
    a.click();
    URL.revokeObjectURL(url);
    setExportNote(`Exported SHA-256 sealed mastery record (${digest.slice(0, 12)}…).`);
  }

  return (
    <article className="sd-unit-reader">
      <OpeningBand
        kicker="FIRST-PRINCIPLES DIAGNOSTIC WORKBENCH · MASTERY & EXAM"
        title="Can you diagnose unseen plant failures down to the physical limit?"
        dek="Track your 3-layer reading progress across all sixteen course units, then test your diagnostic instincts on eight real-world industrial failure scenarios — with instant 5-Rung Why-Ladder feedback and disproof checks."
        tag={<StatusTag kind="reading">Interactive · Zero-Jargon Rubric</StatusTag>}
        readFirstHref="#assessment-boundary"
      />

      <div style={{ margin: "1.25rem 0" }}>
        <StatStrip
          label="Mastery and diagnostic exam status"
          items={[
            { label: "Course Units Started", value: `${stats.unitsStarted} / ${units.length}` },
            { label: "All 3 Layers Completed", value: `${stats.unitsAllLayers} / ${units.length}` },
            { label: "Diagnostic Cases Answered", value: `${stats.answered} / ${SCENARIOS.length}` },
            { label: "First-Principles Score", value: `${stats.correct} / ${SCENARIOS.length}` },
          ]}
        />
      </div>

      <div className="hero-actions" style={{ marginBottom: "1.25rem" }}>
        <button type="button" className="sd-btn sd-btn--primary" onClick={() => void downloadMasteryRecord()}>
          Download SHA-256 Mastery Record (JSON)
        </button>
        <button type="button" className="sd-btn sd-btn--secondary" onClick={() => window.print()}>
          Print / Save Assessment Report
        </button>
        <Link className="sd-btn sd-btn--quiet" href="/whitepaper">
          Read SOTA Whitepaper →
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/deck">
          Open Keynote Deck ↗
        </Link>
      </div>
      {exportNote && (
        <p role="status" style={{ fontSize: "0.9rem", color: "var(--rust-dark, var(--rust))", marginBottom: "1rem" }}>
          <strong>{exportNote}</strong>
        </p>
      )}

      <section className="panel" aria-label="Eight-Scenario First-Principles Diagnostic Exam">
        <small>PART A · 8-SCENARIO FIRST-PRINCIPLES DIAGNOSTIC EXAM</small>
        <h2>Name the blocking physical limit before touching a controller gain</h2>
        <div style={{ display: "grid", gap: "1rem", marginTop: "1rem" }}>
          {SCENARIOS.map((sc, idx) => {
            const pickedId = picks[sc.id];
            const pickedOption = sc.options.find((o) => o.id === pickedId);
            const isCorrect = pickedOption?.limit === sc.correctLimit;
            return (
              <div
                key={sc.id}
                style={{
                  padding: "1.1rem",
                  border: "1px solid var(--line-strong)",
                  borderRadius: "8px",
                  background: "var(--paper)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                  <small>
                    CASE {String(idx + 1).padStart(2, "0")} · {sc.domain.toUpperCase()}
                  </small>
                  {pickedOption && (
                    <StatusTag kind={isCorrect ? "public" : "reading"}>
                      {isCorrect ? "Correct physical limit" : "Re-examine mechanism"}
                    </StatusTag>
                  )}
                </div>
                <p style={{ fontWeight: 600, margin: "0.45rem 0 0.75rem" }}>{sc.prompt}</p>
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  {sc.options.map((opt) => {
                    const selected = pickedId === opt.id;
                    return (
                      <button
                        type="button"
                        key={opt.id}
                        aria-pressed={selected}
                        onClick={() => setPicks((prev) => ({ ...prev, [sc.id]: opt.id }))}
                        style={{
                          textAlign: "left",
                          padding: "0.6rem 0.85rem",
                          borderColor: selected ? "var(--rust)" : "var(--line-strong)",
                          background: selected ? "var(--peach)" : "var(--page)",
                          fontWeight: selected ? 600 : 400,
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {pickedOption && (
                  <div
                    role="region"
                    aria-label={`Explanation for case ${idx + 1}`}
                    style={{
                      marginTop: "0.8rem",
                      padding: "0.75rem 0.9rem",
                      background: "var(--page)",
                      borderLeft: `3px solid ${isCorrect ? "var(--rust)" : "var(--ink)"}`,
                      borderRadius: "4px",
                      fontSize: "0.9rem",
                    }}
                  >
                    <p style={{ margin: "0 0 0.35rem" }}>
                      <strong>Causal mechanism:</strong> {sc.causalWhy}
                    </p>
                    <p style={{ margin: "0 0 0.35rem" }}>
                      <strong>Zero-GPU Lab Proof:</strong> {sc.labProof}
                    </p>
                    <p style={{ margin: "0 0 0.5rem" }}>
                      <strong>Disproof test:</strong> {sc.disproofTest}
                    </p>
                    <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", fontSize: "0.85rem" }}>
                      <Link href={`/learn/${sc.unitSlug}`}>Review full 3-Layer Unit →</Link>
                      <Link href={`/studio?workspace=${sc.workspace}`}>Inspect in Studio ↗</Link>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel" aria-label="16-Unit Course Mastery Matrix" style={{ marginTop: "1.25rem" }}>
        <small>PART B · 16-UNIT COURSE MASTERY MATRIX (LOCAL BROWSER PROGRESS)</small>
        <h2>Track your 3-Layer MML &amp; Transfer Puzzle coverage across the entire curriculum</h2>
        <div className="sd-unit-grid" style={{ marginTop: "0.9rem" }}>
          {units.map((u) => {
            const entry = mastery[u.slug];
            const layers = entry?.layersRead ?? [];
            return (
              <article key={u.slug} className="sd-unit-card">
                <div className="sd-unit-card__head">
                  <small>UNIT {String(u.order).padStart(2, "0")}</small>
                  <StatusTag kind={layers.length >= 3 ? "public" : "reading"}>
                    {layers.length}/3 layers
                  </StatusTag>
                </div>
                <h3>
                  <Link href={`/learn/${u.slug}`}>{u.title}</Link>
                </h3>
                <p className="sd-unit-card__q" style={{ fontSize: "0.85rem" }}>
                  Limit: <code>{u.whyLadder.fundamental_limit}</code>
                  {entry?.rubricPick ? ` · Transfer rubric: ${entry.rubricPick}` : " · Transfer puzzle pending"}
                </p>
                <div className="sd-unit-card__foot">
                  <Link href={`/learn/${u.slug}`}>{layers.length >= 3 ? "Revisit brief →" : "Continue unit →"}</Link>
                  <Link href={`/projects#${u.slug}`}>Lab →</Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <BoundaryNote id="assessment-boundary" variant="read" title="Assessment & study record boundary">
        Your reading progress and diagnostic exam responses stay strictly in your browser (localStorage). Exported JSON records are SHA-256 sealed for personal or team study portfolios and do not represent live DCS/PLC operational credentials.
      </BoundaryNote>
    </article>
  );
}
