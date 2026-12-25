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
    domain: "Water Tank · Quiet Operating Records",
    prompt:
      "A team fits a straight-line model to 30 days of quiet operating records while the automatic controller is on. The fit says opening the inlet valve lowers the tank level (-0.40), even though opening the valve physically adds water.",
    correctLimit: "sample_support",
    options: [
      { id: "a", label: "Missing test movement — the controller hid the real tank; make planned independent valve steps first", limit: "sample_support" },
      { id: "b", label: "Hard physical stop — the level gauge is stuck at 100%", limit: "boundary_constraint" },
      { id: "c", label: "Wrong goal — power prices changed overnight", limit: "incentive_or_proxy_gap" },
    ],
    causalWhy:
      "While the automatic controller is on, it pushes opposite to outside upsets. Quiet records therefore show the controller fighting upsets, not how the tank responds to an independent valve move.",
    labProof: "Test 01: Quiet automatic records gave -0.4002; planned valve steps recovered the real gain (+2.10 at low level → +4.10 at high level).",
    disproofTest: "If making small, planned valve steps still produces a negative slope, check the valve wiring or reverse-acting valve setup.",
    workspace: "loop-doctor",
  },
  {
    id: "diag-02",
    unitSlug: "practical-pid-anti-windup",
    domain: "Flow Control · Valve Stuck at 100%",
    prompt:
      "A temporary supply drop forces a valve all the way open to 100% for 5 minutes. When supply returns, the flow surges far past the target and stays too high before slowly coming back down.",
    correctLimit: "boundary_constraint",
    options: [
      { id: "a", label: "Missing readings — the flow meter stopped working during the drop", limit: "information" },
      { id: "b", label: "Hard physical stop — the controller's memory kept piling up after the valve hit 100% open", limit: "boundary_constraint" },
      { id: "c", label: "Two moves pulling together — another pipe is recycling flow back in", limit: "waiting_or_movement" },
    ],
    causalWhy:
      "The valve cannot open past 100%, but the controller's running sum keeps growing while the error lasts. When supply returns, that piled-up memory holds the valve wide open until the excess error unwinds it.",
    labProof: "Test 02: Stopping controller memory at the valve wall cut surges past target by 78.7% (22.24 → 4.75) and total error from 253.9 to 72.8.",
    disproofTest: "If clamping the controller's memory to the real valve position still causes the same surge, check for a sticking valve stem or a slow sensor.",
    workspace: "loop-doctor",
  },
  {
    id: "diag-03",
    unitSlug: "override-constraint-safety-control",
    domain: "High Pressure · Slow Safety Takeover",
    prompt:
      "A safety pressure controller waits behind a selector next to a normal flow controller. When pressure jumps toward the 80 bar ceiling, the safety controller takes 12.5 seconds to take over the valve and pressure reaches 95 bar.",
    correctLimit: "boundary_constraint",
    options: [
      { id: "a", label: "Hard physical stop — the waiting safety controller wound up away from the real valve position", limit: "boundary_constraint" },
      { id: "b", label: "Missing test movement — not enough pressure spikes happened last month", limit: "sample_support" },
      { id: "c", label: "Wrong goal — the plant price target ignored pressure limits", limit: "incentive_or_proxy_gap" },
    ],
    causalWhy:
      "While the safety controller is waiting, its internal memory drifts far away from the valve's real position. When pressure spikes, it wastes seconds unwinding before its command crosses the flow controller.",
    labProof: "Test 04: Pinning the waiting safety controller to the real valve position cut handoff time 12.5s → 0.3s and ceiling breaches 17.3s → 0.0s.",
    disproofTest: "If the waiting controller tracks the real valve position and takeover still takes more than 1 second, check selector wiring or valve travel speed.",
    workspace: "safety",
  },
  {
    id: "diag-04",
    unitSlug: "dead-time-slow-sensors-state-estimation",
    domain: "Long Pipe · Slower Flow Speed",
    prompt:
      "A delay-canceling controller tracked well at full flow. When plant flow slowed by 35% (making fluid take 35% longer to travel the pipe), the loop broke into 83% swings past target.",
    correctLimit: "feedback_or_delay",
    options: [
      { id: "a", label: "Waiting and travel time — the model's travel time no longer matches the real pipe; use a slower delay-safe rule or update delay with flow", limit: "feedback_or_delay" },
      { id: "b", label: "Wrong goal — electricity prices changed during the slowdown", limit: "incentive_or_proxy_gap" },
      { id: "c", label: "Missing readings — a lab sample arrived late", limit: "information" },
    ],
    causalWhy:
      "Delay cancellation only works when the model's travel time matches the real pipe. When real travel time grows by 35%, the mismatch pushes in the same direction as the swing instead of damping it.",
    labProof: "Test 05: A 35% delay error spiked swings past target to 83.0% (total error 32.15), while a slower delay-safe rule held 5.0% (total error 21.85).",
    disproofTest: "If updating the model delay directly from measured flow speed does not stop the swings, check for valve sticking or a gain shift.",
    workspace: "loop-doctor",
  },
  {
    id: "diag-05",
    unitSlug: "multivariable-coupling-plantwide-control",
    domain: "Shared Unit · Two Loops Fighting",
    prompt:
      "Two loops on the same unit run calmly one at a time, but when both run automatically together they drive each other off target, and a +15% feed increase turns into a +40% surge through the return pipe.",
    correctLimit: "waiting_or_movement",
    options: [
      { id: "a", label: "Two moves pulling together — the valves are paired backward across shared paths and the return pipe amplifies feed changes", limit: "waiting_or_movement" },
      { id: "b", label: "Missing test movement — the records were saved too slowly", limit: "sample_support" },
      { id: "c", label: "Missing readings — a chamber needs cleaning", limit: "information" },
    ],
    causalWhy:
      "When two valves both affect both measurements, pairing them the wrong way flips the effective direction of each loop as soon as the second loop closes. Unmanaged return pipes loop extra material back to the inlet again and again.",
    labProof: "Test 06: Wrong pairing drifted to 20.99 error vs 0.001 for right pairing; a +15% feed step grew into a +40.37% surge in the return pipe.",
    disproofTest: "If swapping which valve drives which target still diverges when both loops close, check sign settings or a shared supply limit.",
    workspace: "loop-doctor",
  },
  {
    id: "diag-06",
    unitSlug: "semiconductor-virtual-metrology-r2r",
    domain: "Chip Chamber · Cleaning Reset & Steady Drift",
    prompt:
      "Right after a chamber cleaning, a software estimate keeps reporting normal etch depth while real wafers come out off target, and a single-step correction steadily lags behind the chamber's gradual wear.",
    correctLimit: "information",
    options: [
      { id: "a", label: "Missing or late readings — require direct physical checks after cleaning and track both offset and wear speed", limit: "information" },
      { id: "b", label: "Hard physical stop — the wafer stage hit its mechanical limit", limit: "boundary_constraint" },
      { id: "c", label: "Wrong goal — factory power prices shifted", limit: "incentive_or_proxy_gap" },
    ],
    causalWhy:
      "Cleaning causes a sudden jump that the old software estimate cannot see. Meanwhile, correcting only the current offset always trails a steady wear ramp by a fixed gap.",
    labProof: "Test 12: Single-offset tracking lagged a steady ramp by +0.2623; tracking both offset and drift speed cut steady lag to -0.0011 and lowered error 0.370 → 0.276.",
    disproofTest: "If direct physical checks right after cleaning match the software estimate within normal noise, the cleaning did not shift the chamber.",
    workspace: "drift",
  },
  {
    id: "diag-07",
    unitSlug: "grid-energy-storage-dispatch-control",
    domain: "Grid Power Storage · Empty Reserve During a Trip",
    prompt:
      "A price-chasing controller sells stored grid electricity down to empty during peak hours. When a nearby generator suddenly shuts down, grid frequency drops to 58.98 Hz and trips protective breakers.",
    correctLimit: "incentive_or_proxy_gap",
    options: [
      { id: "a", label: "Wrong goal — chasing only price spreads sold the safety reserve; enforce a hard minimum energy reserve", limit: "incentive_or_proxy_gap" },
      { id: "b", label: "Waiting and travel time — the inverter takes 12 seconds to respond", limit: "feedback_or_delay" },
      { id: "c", label: "Missing test movement — electricity prices did not vary enough", limit: "sample_support" },
    ],
    causalWhy:
      "If the controller's goal counts only short-term revenue and gives zero value to keeping emergency energy ready, it rationally empties the exact reserve needed when a generator trips.",
    labProof: "Test 13: Selling down to empty tripped at 58.98 Hz (2.0 MWh short); holding a fixed reserve held 59.88 Hz with 0.0 MWh short.",
    disproofTest: "If holding the energy reserve still lets frequency drop below 59.5 Hz during the trip, the maximum power output (MW) rather than stored energy (MWh) is the real limit.",
    workspace: "economics",
  },
  {
    id: "diag-08",
    unitSlug: "oil-gas-refining-petrochemical-control",
    domain: "Fired Heater · One Crusted Pipe",
    prompt:
      "Four parallel furnace pipes are held to the exact same outlet temperature, but one pipe has thick crust inside and hits its 1050°C wall temperature ceiling early—forcing the whole unit to cut feed by 25%.",
    correctLimit: "boundary_constraint",
    options: [
      { id: "a", label: "Hard physical stop — balance pipe wall temperatures across passes instead of forcing equal outlet temperatures", limit: "boundary_constraint" },
      { id: "b", label: "Missing test movement — step the main fuel valve up and down", limit: "sample_support" },
      { id: "c", label: "Two moves pulling together — add delay cancellation to the stack damper", limit: "waiting_or_movement" },
    ],
    causalWhy:
      "Crust inside the clogged pipe blocks heat from reaching the fluid. Forcing the same outlet heat therefore drives the metal wall much hotter. Shifting feed away from the crusted pipe lets all four pipes stay safely below 1050°C.",
    labProof: "Test 10: Balancing pipe wall heat cut wall spread 52.8°C → 14.5°C and recovered +35.04% safe feed.",
    disproofTest: "If shifting feed off the hottest pipe does not lower its wall temperature, check for direct flame contact or a bad wall sensor.",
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
      authority_boundary: "Self-study record only. Not a live plant operating credential.",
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
    setExportNote(`Saved mastery record (${digest.slice(0, 12)}…).`);
  }

  return (
    <article className="sd-unit-reader">
      <OpeningBand
        kicker="FIRST-PRINCIPLES CHECK · MASTERY & DIAGNOSTIC EXAM"
        title="Can you diagnose unseen plant failures down to the physical limit?"
        dek="Track your progress across the course, then test your judgment on unseen real machine failures in plain everyday words — with the direct physical cause and test that would prove each answer wrong."
        tag={<StatusTag kind="reading">Plain Language · Direct Physical Cause</StatusTag>}
        readFirstHref="#assessment-boundary"
      />

      <div style={{ margin: "1.25rem 0" }}>
        <StatStrip
          label="Mastery and exam status"
          items={[
            { label: "Course Units Started", value: `${stats.unitsStarted} / ${units.length}` },
            { label: "All 3 Layers Read", value: `${stats.unitsAllLayers} / ${units.length}` },
            { label: "Cases Answered", value: `${stats.answered} / ${SCENARIOS.length}` },
            { label: "Correct Physical Limit", value: `${stats.correct} / ${SCENARIOS.length}` },
          ]}
        />
      </div>

      <div className="hero-actions" style={{ marginBottom: "1.25rem" }}>
        <button type="button" className="sd-btn sd-btn--primary" onClick={() => void downloadMasteryRecord()}>
          Download Mastery Record (JSON)
        </button>
        <button type="button" className="sd-btn sd-btn--secondary" onClick={() => window.print()}>
          Print / Save Report
        </button>
        <Link className="sd-btn sd-btn--quiet" href="/whitepaper">
          Read Plain-Language Paper →
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/deck">
          Open 14-Slide Deck ↗
        </Link>
      </div>
      {exportNote && (
        <p role="status" style={{ fontSize: "0.9rem", color: "var(--rust-dark, var(--rust))", marginBottom: "1rem" }}>
          <strong>{exportNote}</strong>
        </p>
      )}

      <section className="panel" aria-label="Eight-Scenario First-Principles Diagnostic Exam">
        <small>PART A · 8 REAL MACHINE FAILURES</small>
        <h2>Find the blocking physical limit before changing any controller number</h2>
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
                      {isCorrect ? "Correct physical limit" : "Check physical cause"}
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
                      <strong>Direct physical cause:</strong> {sc.causalWhy}
                    </p>
                    <p style={{ margin: "0 0 0.35rem" }}>
                      <strong>Verified test result:</strong> {sc.labProof}
                    </p>
                    <p style={{ margin: "0 0 0.5rem" }}>
                      <strong>What would prove this wrong:</strong> {sc.disproofTest}
                    </p>
                    <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", fontSize: "0.85rem" }}>
                      <Link href={`/learn/${sc.unitSlug}`}>Read full unit →</Link>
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
        <small>PART B · 16-UNIT READING PROGRESS (SAVED LOCALLY IN THIS BROWSER)</small>
        <h2>See which units you have finished and which ones are left</h2>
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
                  {entry?.rubricPick ? ` · Check: ${entry.rubricPick}` : " · Check pending"}
                </p>
                <div className="sd-unit-card__foot">
                  <Link href={`/learn/${u.slug}`}>{layers.length >= 3 ? "Revisit unit →" : "Continue unit →"}</Link>
                  <Link href={`/projects#${u.slug}`}>Test →</Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <BoundaryNote id="assessment-boundary" variant="read" title="Study record boundary">
        Your reading progress and answers stay only in this browser. Downloaded JSON files are for personal or team study and do not act as live plant operating credentials.
      </BoundaryNote>
    </article>
  );
}
