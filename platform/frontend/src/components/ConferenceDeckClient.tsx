"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import { NetworkPath } from "@mehtama1234/signal-desk-ui/industrial";
import { LabBenchmarkChart } from "./LabBenchmarkChart";
import { UnitIsometricIllustration } from "./UnitIsometricIllustration";
import type { CourseUnit } from "../lib/courseManifest";

type SlideSpec = {
  id: number;
  kicker: string;
  title: string;
  subtitle: string;
  bullets: string[];
  visual?: "iso-id" | "iso-windup" | "iso-ff" | "iso-rga" | "iso-grid" | "iso-fab" | "chart" | "network";
  isoSlug?: string;
  isoLimit?: string;
  presenterNote: string;
};

const SLIDES: SlideSpec[] = [
  {
    id: 1,
    kicker: "CONFERENCE KEYNOTE · CONTROL OS & FIRST-PRINCIPLES ENGINEERING",
    title: "Why Industrial Control Systems Fail — And How First Principles Fix Them",
    subtitle: "6 Fundamental Physical Limits · 16 Executable Zero-GPU Labs · 4-Layer Read-Only Control OS",
    bullets: [
      "Seventy years of control theory and a decade of AI have not stopped plant loops from oscillating, saturating, or sitting in manual mode.",
      "Every failure across refineries, fabs, grids, reactors, robotics, and human physiology bottoms out in one of six physical limits.",
      "Control OS pairs everyday-words-first physics with read-only historian diagnostics and cryptographically sealed human sign-off.",
    ],
    presenterNote: "Open with the core paradox: plants do not fail for lack of equations. They fail when engineers or models tune gains before identifying which physical limit is actually blocking the loop.",
  },
  {
    id: 2,
    kicker: "SLIDE 02 · THE BIG PICTURE (THREE-LENS SOTA GAP)",
    title: "Where Academia, Industrial Labs, and Plant Reality Diverge",
    subtitle: "Why shipping black-box automation onto a live DCS fails — and what closes the gap",
    bullets: [
      "Academia Signal: Exact theorems (identifiability, Bode integrals, RGA, CBF-QP, Economic MPC) — assuming clean excitation and exact delays.",
      "Industrial Lab Signal: Neural surrogates and RL policies that overfit passive closed-loop logs and ignore wet cleans or safety reserves.",
      "Industry Production Reality: 120+ loops per operator, stuck valves, sparse assays, and strict DCS/SIS write boundaries.",
      "Gap Diagnosis: Bridge the gap with read-only physics verification and human review — never opaque plant write access.",
    ],
    presenterNote: "Emphasize that Control OS never holds write credentials to any DCS or PLC. The breakthrough is diagnostic clarity and falsifiable evidence, not bypassing human operators.",
  },
  {
    id: 3,
    kicker: "SLIDE 03 · THE TAXONOMY",
    title: "The Six Fundamental Limits Behind Every Control Failure",
    subtitle: "Stop naming symptoms — identify the physical bottleneck first",
    bullets: [
      "1. sample_support — Did closed-loop feedback hide the true plant sign in passive historian data?",
      "2. information — Are slow, sparse, or drifting sensors blinding the controller?",
      "3. boundary_constraint — Has a valve, cooler, or pressure ceiling hit a hard physical stop?",
      "4. feedback_or_delay — Does fluid, heat, or measurement arrive too late for pure feedback?",
      "5. waiting_or_movement — Are coupled loops, recycle streams, or mismatched actuator speeds fighting?",
      "6. incentive_or_proxy_gap — Does a profit-only target drain the reserve needed for a real upset?",
    ],
    presenterNote: "Walk the audience through these six limits as a diagnostic checklist they can take back to their plant tomorrow morning.",
  },
  {
    id: 4,
    kicker: "SLIDE 04 · THE METHOD",
    title: "The 5-Rung Why-Ladder: Asking 'Why?' Until You Hit Physics",
    subtitle: "Everyday words first · Zero jargon · Zero circular buzzwords",
    bullets: [
      "Rung 1 (What changed): The exact physical, structural, or algorithmic change introduced.",
      "Rung 2 (Why it helps): Direct causal mechanism — bans circular words like 'more robust' or 'works better'.",
      "Rung 3 (Fundamental limit): Which of the six physical limits is relaxed or guarded.",
      "Rung 4 (Simple picture): An everyday physical picture anyone can hold before seeing an equation.",
      "Rung 5 (Disproof test): The exact observable condition or experiment that would prove the explanation wrong.",
    ],
    presenterNote: "Point out that our automated CI gate enforces zero clichés and zero circular result-words across all 16 units.",
  },
  {
    id: 5,
    kicker: "SLIDE 05 · LIMIT 1: SAMPLE SUPPORT",
    title: "Why Passive Historian Data Lies About Your Plant",
    subtitle: "Lab 01 Proof: Closed-loop feedback reverses the apparent plant gain",
    bullets: [
      "In closed loop, the controller pushes opposite to disturbances — so passive logs show an apparent gain of -0.40 (wrong sign!).",
      "Planned multi-level step tests break feedback correlation and recover the true nonlinear tank gain (+2.10 at h=1 → +4.10 at h=4).",
      "Operational rule: Never fit a model or retune a loop until excitation support is verified.",
    ],
    visual: "iso-id",
    isoSlug: "process-dynamics-system-identification",
    isoLimit: "sample_support",
    presenterNote: "This is the #1 trap for ML teams entering industrial control: training a neural net on passive historian CSVs learns the controller's inverse, not the plant.",
  },
  {
    id: 6,
    kicker: "SLIDE 06 · LIMIT 2: INFORMATION",
    title: "Sparse Sensors, Virtual Metrology & Active Memory Guards",
    subtitle: "Lab 12 (Semiconductor Fab) & Lab 15 (Artificial Pancreas)",
    bullets: [
      "Semiconductor R2R (Lab 12): Single-EWMA lags a linearly drifting chamber (+0.262 bias); Double-EWMA eliminates steady bias (-0.001) when gated by physical metrology after wet cleans.",
      "Biological Safety (Lab 15): Under a 3.2× insulin sensitivity shift, naive dosing stacks insulin for 40 min of hypoglycemia; an Insulin-on-Board guard holds 0 min low (96.4 mg/dL min).",
    ],
    visual: "iso-fab",
    isoSlug: "semiconductor-virtual-metrology-r2r",
    isoLimit: "information",
    presenterNote: "Show how the exact same physical limit (delayed/sparse information) unifies a 300mm wafer etch chamber and a human artificial pancreas.",
  },
  {
    id: 7,
    kicker: "SLIDE 07 · LIMIT 3: BOUNDARY CONSTRAINT",
    title: "When Actuators Hit the Wall: Windup, Overrides & Runaway",
    subtitle: "Labs 02, 04, 09 & 10 — Respecting hard physical stops",
    bullets: [
      "Anti-Windup (Lab 02): Clamping integrator memory cuts PID overshoot 78.7% (22.24 → 4.75) and post-load IAE 253.9 → 72.8.",
      "Safety Override (Lab 04): External reset feedback cuts override handoff delay 12.5s → 0.3s and pressure violations 17.3s → 0.0s.",
      "Exothermic Runaway (Lab 09) & Fired Heaters (Lab 10): Balancing tube metal temperatures cuts pass spread 52.8°C → 14.5°C and unlocks +35.0% safe feed throughput.",
    ],
    visual: "iso-windup",
    isoSlug: "practical-pid-anti-windup",
    isoLimit: "boundary_constraint",
    presenterNote: "Highlight the 12.5s → 0.3s override handoff result from Lab 04: external reset feedback is a one-line structural fix that saves real equipment.",
  },
  {
    id: 8,
    kicker: "SLIDE 08 · LIMIT 4: FEEDBACK OR DELAY",
    title: "Beat Dead Time With Structure — Not Higher Feedback Gain",
    subtitle: "Labs 03, 05, 07 & 14 — Feedforward, Cascade, Smith vs SIMC, Gain Scheduling",
    bullets: [
      "Feedforward + Cascade (Lab 03): Measuring upstream disturbances early cuts integrated error by 95.0% (10.76 → 0.53).",
      "Dead-Time Mismatch (Lab 05): Exact Smith cuts IAE 21.85 → 11.71, but a 35% delay error spikes overshoot to 83% — delay-safe SIMC stays calm at 5%.",
      "Nuclear Pressurizer (Lab 14): Scheduling the 9:1 spray-to-heater gain ratio cuts thermal-fatigue reversals from 9 down to 3.",
    ],
    visual: "iso-ff",
    isoSlug: "feedforward-cascade-disturbance-structure",
    isoLimit: "feedback_or_delay",
    presenterNote: "Use Lab 05 as a cautionary tale against fragile model-based controllers when plant dead time shifts with flow rate.",
  },
  {
    id: 9,
    kicker: "SLIDE 09 · LIMIT 5: WAITING OR MOVEMENT",
    title: "Multivariable Coupling, Recycle Snowballs & Mid-Ranging",
    subtitle: "Labs 06, 11 & 16 — Stopping loops and actuators from fighting",
    bullets: [
      "RGA Pairing & Recycle (Lab 06): Negative-RGA pairing (-0.333) drifts to 20.99 error vs 0.001 for positive RGA (+1.333); +15% feed snowballs +40.4% in recycle.",
      "Dual-Fuel Mid-Ranging (Lab 11): Handing sustained load from fast coal to slow coke cuts saturation 36.5h → 5.75h and second-upset IAE 137.0 → 12.1.",
      "Robotics Steering (Lab 16): Velocity-normalized Stanley law holds 0.00m at 25 m/s where fixed-gain steering diverges to 10.05m.",
    ],
    visual: "iso-rga",
    isoSlug: "multivariable-coupling-plantwide-control",
    isoLimit: "waiting_or_movement",
    presenterNote: "Explain the recycle snowball effect in plain language: when material loops back into a unit, small feed changes amplify unless inventory is anchored.",
  },
  {
    id: 10,
    kicker: "SLIDE 10 · LIMIT 6: INCENTIVE OR PROXY GAP",
    title: "Why Profit-Only Dispatch Trips the Grid",
    subtitle: "Lab 08 (Economic MPC) & Lab 13 (Grid BESS Frequency Reserve)",
    bullets: [
      "Economic MPC (Lab 08): Using cold-storage thermal mass as a battery saves 10.1% daily electricity cost ($7.75 → $6.97) while respecting hard temperature limits.",
      "Grid BESS Reserve (Lab 13): Pure price arbitrage drains the battery and trips under-frequency protection at 58.98 Hz (2.0 MWh shortfall).",
      "Buffered SoC Reserve: Trades $300 arbitrage revenue to hold 59.88 Hz with 0.0 MWh shortfall during a generator trip.",
    ],
    visual: "iso-grid",
    isoSlug: "grid-energy-storage-dispatch-control",
    isoLimit: "incentive_or_proxy_gap",
    presenterNote: "This is the most intuitive example of incentive_or_proxy_gap: if your objective function ignores contingency reserves, the optimizer will cheerfully sell your safety margin.",
  },
  {
    id: 11,
    kicker: "SLIDE 11 · EMPIRICAL PROOF",
    title: "Sixteen Deterministic Zero-GPU Labs — Verified Numbers Only",
    subtitle: "Every claim in this talk reproduces in under 3 seconds on any laptop CPU",
    bullets: [
      "Zero external cloud GPUs, zero hand-waved benchmarks, zero unverified synthetic claims.",
      "All 16 Python labs run in CI on every commit via labs/run_all_labs.py --no-write.",
    ],
    visual: "chart",
    presenterNote: "Pause on this chart so attendees can inspect the exact measured reductions across all domains.",
  },
  {
    id: 12,
    kicker: "SLIDE 12 · CONTROL OS PLATFORM ARCHITECTURE",
    title: "Four-Layer Read-Only Stack From Plant Historian to Shift Handover",
    subtitle: "Modular, parity-tested, air-gap capable, and strictly read-only by construction",
    bullets: [
      "Pluggable Read-Only Ingest: CSV Dropzone, AVEVA PI Web API (GET-only), and OPC-UA Telemetry Bridge — all SHA-256 pinned.",
      "8/8 Python ↔ TypeScript Parity Kernels: Identical math online in FastAPI and offline in the operator's browser.",
      "Site Case Vault & Governance: HMAC-SHA256 RBAC, key rotation, Prometheus metrics, compliance export, and SHA-256 shift-handover briefs.",
    ],
    visual: "network",
    presenterNote: "Walk left-to-right across the NetworkPath diagram showing how evidence stays SHA-256 pinned at every hop.",
  },
  {
    id: 13,
    kicker: "SLIDE 13 · VERIFIED PRODUCTION HARDENING",
    title: "Built Like Mission-Critical Software — Not a Prototype",
    subtitle: "Automated 6-stage verification pipeline on every commit",
    bullets: [
      "514 Backend Pytest Tests + OpenAPI Safety Contract asserting zero plant-write/actuation routes.",
      "164 Frontend Node Tests + Course-Manifest Integrity Gate asserting zero Layer 1 clichés and preserved review gates.",
      "4 Full Playwright Browser E2E Suites + Docker Compose Smoke + Offline Release Provenance Attestation.",
    ],
    presenterNote: "Highlight that production engineering rigor (rate limits, security headers, minimal Docker runtime, RBAC site isolation) is built into the core.",
  },
  {
    id: 14,
    kicker: "SLIDE 14 · CLOSING & DISPROOF STANDARD",
    title: "Do Not Trust the Slides — Run the Disproof Tests Yourself",
    subtitle: "Explore the 16-Unit Course, Technical Whitepaper, Zero-GPU Labs & Operator Studio",
    bullets: [
      "Every unit carries an explicit disproof test and SHA-256 pinned primary survey.",
      "Individual MML briefs stay in draft_awaiting_meaning_review until a human engineer completes Meaning Review.",
      "Start anywhere: /learn (16 units) · /whitepaper (full synthesis) · /projects (16 labs) · /studio (live workspaces).",
    ],
    presenterNote: "Invite Q&A and point the audience to the interactive course, print-ready whitepaper, and live Operator Studio.",
  },
];

export function ConferenceDeckClient({ units }: { units: CourseUnit[] }) {
  const [index, setIndex] = useState(0);
  const [showNotes, setShowNotes] = useState(true);
  const [showGrid, setShowGrid] = useState(false);

  const total = SLIDES.length;
  const slide = SLIDES[index];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        setIndex((i) => Math.min(i + 1, total - 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === "Home") {
        setIndex(0);
      } else if (e.key === "End") {
        setIndex(total - 1);
      } else if (e.key.toLowerCase() === "n") {
        setShowNotes((v) => !v);
      } else if (e.key.toLowerCase() === "g") {
        setShowGrid((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [total]);

  const headlineMetrics: Record<string, number> = {
    "lab03_ff_cascade_iae_drop_pct": 95.04,
    "lab02_anti_windup_overshoot_drop_pct": 78.66,
    "lab10_fired_heater_throughput_gain_pct": 35.04,
    "lab08_empc_daily_cost_savings_pct": 10.13,
    "lab04_safety_violation_seconds": 0.0,
    "lab15_hypoglycemia_minutes": 0.0,
  };

  return (
    <section aria-label="Control OS Conference Keynote Deck">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
          marginBottom: "0.85rem",
        }}
      >
        <div>
          <small>CONFERENCE KEYNOTE PRESENTATION · USE ← / → KEYS</small>
          <h1 style={{ margin: "0.15rem 0 0", fontSize: "1.45rem" }}>
            Slide {index + 1} / {total} — {slide.title}
          </h1>
        </div>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            className="sd-btn sd-btn--secondary sd-btn--sm"
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(i - 1, 0))}
          >
            ← Prev
          </button>
          <button
            type="button"
            className="sd-btn sd-btn--primary sd-btn--sm"
            disabled={index === total - 1}
            onClick={() => setIndex((i) => Math.min(i + 1, total - 1))}
          >
            Next →
          </button>
          <button
            type="button"
            className="sd-btn sd-btn--quiet sd-btn--sm"
            onClick={() => setShowNotes((v) => !v)}
          >
            {showNotes ? "Hide Notes (N)" : "Show Notes (N)"}
          </button>
          <button
            type="button"
            className="sd-btn sd-btn--quiet sd-btn--sm"
            onClick={() => setShowGrid((v) => !v)}
          >
            {showGrid ? "Stage View (G)" : "All 14 Slides (G)"}
          </button>
          <Link className="sd-btn sd-btn--quiet sd-btn--sm" href="/whitepaper">
            Whitepaper ↗
          </Link>
        </div>
      </div>

      {/* Progress bar */}
      <div
        aria-hidden="true"
        style={{
          height: "5px",
          background: "var(--line)",
          borderRadius: "4px",
          overflow: "hidden",
          marginBottom: "1rem",
        }}
      >
        <div
          style={{
            width: `${((index + 1) / total) * 100}%`,
            height: "100%",
            background: "var(--accent)",
            transition: "width 180ms ease",
          }}
        />
      </div>

      {showGrid ? (
        <div className="sd-unit-grid">
          {SLIDES.map((s, idx) => (
            <button
              type="button"
              key={s.id}
              className="sd-unit-card"
              style={{
                textAlign: "left",
                cursor: "pointer",
                borderColor: idx === index ? "var(--accent)" : undefined,
              }}
              onClick={() => {
                setIndex(idx);
                setShowGrid(false);
              }}
            >
              <div className="sd-unit-card__head">
                <small>SLIDE {String(s.id).padStart(2, "0")}</small>
                <StatusTag kind={idx === index ? "public" : "reading"}>
                  {idx === index ? "Active" : "Jump"}
                </StatusTag>
              </div>
              <h3 style={{ margin: "0.35rem 0" }}>{s.title}</h3>
              <p className="sd-unit-card__q">{s.subtitle}</p>
            </button>
          ))}
        </div>
      ) : (
        <>
          {/* Widescreen Slide Stage */}
          <article
            className="panel"
            style={{
              minHeight: "480px",
              padding: "1.75rem 2rem",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: "1rem",
            }}
          >
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
                <small>{slide.kicker}</small>
                <StatusTag kind="reading">
                  {String(index + 1).padStart(2, "0")} / {total}
                </StatusTag>
              </div>
              <h2 style={{ fontSize: "1.85rem", margin: "0.4rem 0 0.35rem" }}>{slide.title}</h2>
              <p style={{ fontSize: "1.05rem", color: "var(--muted)", marginTop: 0 }}>{slide.subtitle}</p>

              <ul style={{ fontSize: "1rem", lineHeight: 1.6, marginTop: "0.9rem" }}>
                {slide.bullets.map((b, i) => (
                  <li key={i} style={{ marginBottom: "0.4rem" }}>
                    {b}
                  </li>
                ))}
              </ul>

              {slide.isoSlug && slide.isoLimit && (
                <div style={{ marginTop: "1rem" }}>
                  <UnitIsometricIllustration
                    slug={slide.isoSlug}
                    title={slide.title}
                    limit={slide.isoLimit}
                    compact
                  />
                </div>
              )}

              {slide.visual === "chart" && (
                <div style={{ marginTop: "1rem" }}>
                  <LabBenchmarkChart
                    title="Headline Verified Zero-GPU Lab Outcomes"
                    metrics={headlineMetrics}
                    takeaway={`All ${units.filter((u) => u.lab).length} labs verified deterministically via python3 labs/run_all_labs.py --no-write.`}
                  />
                </div>
              )}

              {slide.visual === "network" && (
                <div style={{ marginTop: "1rem" }}>
                  <NetworkPath
                    title="Control OS 4-layer read-only governance stack"
                    columns={["Read-Only Historians", "Parity Kernels", "Site Case Vault", "Shift Handover"]}
                    nodes={[
                      { id: "RO-INGEST", kind: "CSV / PI / OPC-UA", column: 0 },
                      { id: "KERNELS", kind: "FastAPI + Browser TS", column: 1 },
                      { id: "VAULT", kind: "RBAC + SIEM Audit", column: 2 },
                      { id: "BRIEF", kind: "SHA-256 Handover", column: 3 },
                    ]}
                    links={[
                      { from: "RO-INGEST", to: "KERNELS", state: "up", delay: "SHA-256 pinned" },
                      { from: "KERNELS", to: "VAULT", state: "up", delay: "Zero write paths" },
                      { from: "VAULT", to: "BRIEF", state: "up", delay: "Site-isolated" },
                    ]}
                  />
                </div>
              )}

              {index === 0 && (
                <div style={{ marginTop: "1.1rem" }}>
                  <StatStrip
                    label="Keynote scope"
                    items={[
                      { label: "Fundamental Limits", value: "6" },
                      { label: "Course Units", value: String(units.length) },
                      { label: "Zero-GPU Labs", value: String(units.filter((u) => u.lab).length) },
                      { label: "Plant Write Paths", value: "0" },
                    ]}
                  />
                </div>
              )}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderTop: "1px solid var(--line)",
                paddingTop: "0.75rem",
                fontSize: "0.84rem",
                color: "var(--muted)",
              }}
            >
              <span>Control OS · First-Principles Control Engineering Keynote</span>
              <span>Read-only decision support · Zero plant write paths</span>
            </div>
          </article>

          {showNotes && (
            <aside className="panel" aria-label="Presenter notes" style={{ marginTop: "0.85rem" }}>
              <small>PRESENTER NOTES · SLIDE {String(slide.id).padStart(2, "0")}</small>
              <p style={{ margin: "0.35rem 0 0" }}>{slide.presenterNote}</p>
            </aside>
          )}
        </>
      )}
    </section>
  );
}
