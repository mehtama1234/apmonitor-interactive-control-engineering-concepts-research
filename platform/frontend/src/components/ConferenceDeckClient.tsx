"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import { NetworkPath } from "@mehtama1234/signal-desk-ui/industrial";
import { LabBenchmarkChart } from "./LabBenchmarkChart";
import { LimitIcon, SixLimitsMapDiagram } from "./LimitIcons";
import { UnitIsometricIllustration } from "./UnitIsometricIllustration";
import type { CourseUnit } from "../lib/courseManifest";

type SlideSpec = {
  id: number;
  kicker: string;
  title: string;
  subtitle: string;
  bullets: string[];
  visual?: "map" | "chart" | "network";
  isoSlug?: string;
  isoLimit?: string;
  presenterNote: string;
};

const SLIDES: SlideSpec[] = [
  {
    id: 1,
    kicker: "CONFERENCE DECK · ZERO PRIOR KNOWLEDGE ASSUMED",
    title: "Why Automatic Control Systems Fail — And How Physical Limits Fix Them",
    subtitle: "6 Physical Limits · 16 Repeatable Computer Tests · Read-Only Decision Support",
    bullets: [
      "An automatic controller reads a measurement, compares it to a target, and moves a valve, heater, or pump.",
      "Yet real controllers in factories, grids, vehicles, and medical pumps still swing wildly, hit stops, drift off target, or get switched off.",
      "This talk explains every root cause in simple everyday words — no jargon, no buzzwords, and no analogies.",
    ],
    presenterNote: "Open with the core puzzle: machines do not fail because people lack math. They fail when people adjust controller numbers before finding which physical limit is blocking the machine.",
  },
  {
    id: 2,
    kicker: "SLIDE 02 · WHY CLASSROOM MATH, MODELS, AND PLANTS DISAGREE",
    title: "Three Views of the Same Machine",
    subtitle: "Why handing valve control to an opaque program breaks on real plant floors",
    bullets: [
      "Classroom math proves exact rules, but often assumes clean test moves and valves that never stick.",
      "Software models are trained on quiet stored plant records where the automatic controller already hid the machine's true direction.",
      "Real plant floors have hundreds of controllers per operator, sticking valves, rare lab tests, and strict safety walls.",
      "The fix: check six physical limits on read-only plant records first, then let human engineers decide.",
    ],
    presenterNote: "Make clear that Control OS never changes targets or moves valves. Clear physical evidence beats opaque automation.",
  },
  {
    id: 3,
    kicker: "SLIDE 03 · THE BIG PICTURE",
    title: "Every Control Failure Bottoms Out in Six Physical Limits",
    subtitle: "Find the blocking physical limit before changing any controller number",
    bullets: [
      "Every single failure across all 16 lessons traces directly to one of the six physical limits shown below.",
    ],
    visual: "map",
    presenterNote: "Walk across the 6-Limit Map so anyone in the room — technical or executive — can follow the rest of the talk effortlessly.",
  },
  {
    id: 4,
    kicker: "SLIDE 04 · FIVE PLAIN WHY QUESTIONS",
    title: "How to Explain Any Fix Without Fooling Yourself",
    subtitle: "Ban empty words like 'improves results' or 'is steadier'",
    bullets: [
      "1. What exact move, sensor reading, or rule changed?",
      "2. Why does that help physically? Trace the direct chain of cause and effect.",
      "3. Which of the six physical limits does it respect?",
      "4. What real fluid, heat, force, or signal is moving or waiting?",
      "5. What exact test would prove this explanation wrong?",
    ],
    presenterNote: "If you cannot name an observation that would prove your explanation wrong, you do not understand the machine yet.",
  },
  {
    id: 5,
    kicker: "SLIDE 05 · LIMIT 1: MISSING TEST MOVEMENT",
    title: "Why Quiet Plant Records Show the Wrong Direction",
    subtitle: "Test 01: An active controller hides how the tank moves on its own",
    bullets: [
      "While an automatic controller is running, it pushes opposite to outside upsets. Fitting a model to quiet records gave the wrong direction (-0.40).",
      "Making planned, independent valve steps broke that tie and recovered the real response (+2.10 at low level → +4.10 at high level).",
      "Rule: Never fit a model or adjust a controller until you confirm independent valve movement in the records.",
    ],
    isoSlug: "process-dynamics-system-identification",
    isoLimit: "sample_support",
    presenterNote: "This is the single most common trap when software teams fit models to stored factory logs.",
  },
  {
    id: 6,
    kicker: "SLIDE 06 · LIMIT 2: MISSING OR LATE READINGS",
    title: "Drifting Chambers & Active Doses You Cannot See Yet",
    subtitle: "Test 12 (Chip-Making Chamber) & Test 15 (Insulin Dosing)",
    bullets: [
      "Chip chamber (Test 12): Tracking both current offset and wear speed cut steady lag (+0.262 → -0.001), backed by direct physical checks right after cleaning.",
      "Insulin dosing (Test 15): Counting insulin already active in the body cut dangerously low blood-sugar time from 40 minutes down to 0 minutes.",
    ],
    isoSlug: "semiconductor-virtual-metrology-r2r",
    isoLimit: "information",
    presenterNote: "Both failures happen when a controller acts on a late or missing reading without accounting for what is already moving.",
  },
  {
    id: 7,
    kicker: "SLIDE 07 · LIMIT 3: HARD PHYSICAL STOPS",
    title: "What Happens When a Valve or Pipe Wall Hits Its Limit",
    subtitle: "Tests 02, 04, 09 & 10 — Respecting 100% stops and heat ceilings",
    bullets: [
      "Valve stop (Test 02): Stopping controller memory at 100% open cut surges past target by 78.7% (22.24 → 4.75).",
      "Safety takeover (Test 04): Keeping the waiting safety controller pinned to the real valve position cut takeover time 12.5s → 0.3s (0.0s above ceiling).",
      "Heater walls (Test 10): Balancing pipe wall heat cut wall spread 52.8°C → 14.5°C and recovered +35.0% safe feed.",
    ],
    isoSlug: "practical-pid-anti-windup",
    isoLimit: "boundary_constraint",
    presenterNote: "Once a valve hits its mechanical stop, any extra memory the controller piles up turns into a delayed surge.",
  },
  {
    id: 8,
    kicker: "SLIDE 08 · LIMIT 4: WAITING AND TRAVEL TIME",
    title: "You Cannot Beat Travel Delay by Pushing Harder",
    subtitle: "Tests 03, 05, 07 & 14 — Measure shocks early or slow down to match delay",
    bullets: [
      "Early measurement (Test 03): Measuring an incoming shock early and moving a fast inner valve cut total error by 95.0% (10.76 → 0.53).",
      "Long pipe delay (Test 05): Exact delay cancellation cut error 21.85 → 11.71, but a 35% flow slowdown caused 83% swings. A slower delay-safe rule held 5%.",
      "Unequal power (Test 14): Matching a 9:1 cooling-to-heating power ratio cut back-and-forth valve reversals from 9 down to 3.",
    ],
    isoSlug: "feedforward-cascade-disturbance-structure",
    isoLimit: "feedback_or_delay",
    presenterNote: "Reacting only after an error arrives at the far end of a long pipe is always late.",
  },
  {
    id: 9,
    kicker: "SLIDE 09 · LIMIT 5: TWO MOVES PULLING TOGETHER",
    title: "Stopping Two Controllers From Fighting the Same Machine",
    subtitle: "Tests 06, 11 & 16 — Clean pairing, steady load handoff, and speed scaling",
    bullets: [
      "Shared unit & return pipe (Test 06): Wrong pairing drifted to 20.99 error vs 0.001 for right pairing; a +15% feed increase grew +40.4% through the return pipe.",
      "Fast and slow fuels (Test 11): Letting slow fuel carry steady heating load cut fast-fuel wall time 36.5h → 5.75h and final error 8.0°C → 0.34°C.",
      "High-speed steering (Test 16): Scaling steering angle down as speed rises held 0.00m error at 25 m/s where fixed steering drifted 10.05m.",
    ],
    isoSlug: "multivariable-coupling-plantwide-control",
    isoLimit: "waiting_or_movement",
    presenterNote: "Pair valves with the output they affect most, and let slow parts carry steady load so fast parts stay ready for shocks.",
  },
  {
    id: 10,
    kicker: "SLIDE 10 · LIMIT 6: WRONG GOAL",
    title: "When Chasing Short-Term Money Empties Your Safety Margin",
    subtitle: "Test 08 (Cold Room Pricing) & Test 13 (Grid Storage Reserve)",
    bullets: [
      "Cold room (Test 08): Cooling harder during cheap electricity hours cut daily power cost 10.1% ($7.75 → $6.97) while staying inside safe temperature walls.",
      "Grid storage (Test 13): Selling stored power down to empty let grid speed drop from 60 to 58.98 cycles/sec during a generator shutdown.",
      "Fixed reserve: Locking a hard energy reserve aside kept grid speed at 59.88 cycles/sec with zero shortfall.",
    ],
    isoSlug: "grid-energy-storage-dispatch-control",
    isoLimit: "incentive_or_proxy_gap",
    presenterNote: "An optimizer that scores only price spreads will sell the exact energy needed to survive a sudden breakdown.",
  },
  {
    id: 11,
    kicker: "SLIDE 11 · MEASURED RESULTS",
    title: "All Sixteen Computer Tests Run in Under Three Seconds",
    subtitle: "Every number in this talk reproduces cleanly on a standard laptop",
    bullets: [
      "Zero invented benchmarks and zero hidden tuning tricks.",
      "Run python3 labs/run_all_labs.py --no-write to reproduce every number yourself.",
    ],
    visual: "chart",
    presenterNote: "Pause here so people can check the exact measured reductions.",
  },
  {
    id: 12,
    kicker: "SLIDE 12 · HOW CONTROL OS WORKS SAFELY",
    title: "Read-Only From Plant Readings to Human Shift Handover",
    subtitle: "Same physics checks on the server and directly inside the browser",
    bullets: [
      "Reads plant files and live readings with zero ability to change targets or move real valves.",
      "Runs the exact same physics checks on the server and offline inside the browser.",
      "Saves every review and shift-handover summary with a digital fingerprint so nobody can silently alter past records.",
    ],
    visual: "network",
    presenterNote: "Trace left-to-right showing that human engineers stay in charge at every step.",
  },
  {
    id: 13,
    kicker: "VERIFIED PLANT SAFETY",
    title: "Safety Boundaries Checked Before Every Release",
    subtitle: "Read-only guarantees and plain language verified automatically",
    bullets: [
      "Automated contract checks prove zero plant-write or valve-command routes exist anywhere in the system.",
      "Every browser check matches the server physics engine identically so offline plant reviews stay trustworthy.",
      "Every writeup and slide is screened automatically to keep jargon, buzzwords, and empty claims out.",
    ],
    presenterNote: "Read-only safety and plain language are enforced by automated checks on every change, not just promised on slides.",
  },
  {
    id: 14,
    kicker: "TRY IT YOURSELF",
    title: "Do Not Take Our Word for It — Run the Disproof Tests",
    subtitle: "Explore the lessons, live sliders, paper, and diagnostic exam",
    bullets: [
      "Every lesson states the exact observation that would prove its explanation wrong.",
      "Try the live sliders on /projects, read the paper on /whitepaper, or test yourself on /assessment.",
      "Inspect real read-only diagnostics in /studio.",
    ],
    presenterNote: "Open the floor for questions and invite attendees to try the live sliders.",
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
    "early_measurement_error_drop_pct": 95.04,
    "valve_stop_surge_drop_pct": 78.66,
    "heater_wall_balance_feed_gain_pct": 35.04,
    "cold_room_power_cost_drop_pct": 10.13,
    "pressure_ceiling_breach_seconds": 0.0,
    "low_blood_sugar_minutes": 0.0,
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
          <small>CONFERENCE DECK · USE ← / → KEYS</small>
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
            Read Paper ↗
          </Link>
        </div>
      </div>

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
            background: "var(--rust)",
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
                borderColor: idx === index ? "var(--rust)" : undefined,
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
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  {slide.isoLimit && <LimitIcon limit={slide.isoLimit} size={24} />}
                  <small>{slide.kicker}</small>
                </div>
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

              {slide.visual === "map" && (
                <div style={{ marginTop: "1rem" }}>
                  <SixLimitsMapDiagram />
                </div>
              )}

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
                    title="Headline Measured Results Across All 16 Tests"
                    metrics={headlineMetrics}
                    takeaway={`All ${units.filter((u) => u.lab).length} tests reproduce cleanly via python3 labs/run_all_labs.py --no-write.`}
                  />
                </div>
              )}

              {slide.visual === "network" && (
                <div style={{ marginTop: "1rem" }}>
                  <NetworkPath
                    title="Read-only path from plant readings to human engineering sign-off"
                    columns={["Plant Readings (Read-Only)", "Physics Checks", "Permanent Review Log", "Human Engineer"]}
                    nodes={[
                      { id: "RO-DATA", kind: "Files & Feeds", column: 0 },
                      { id: "CHECKS", kind: "Server + Browser", column: 1 },
                      { id: "LOG", kind: "Fingerprinted Log", column: 2 },
                      { id: "HUMAN", kind: "Shift Handover", column: 3 },
                    ]}
                    links={[
                      { from: "RO-DATA", to: "CHECKS", state: "up", delay: "File fingerprint checked" },
                      { from: "CHECKS", to: "LOG", state: "up", delay: "Zero plant writes" },
                      { from: "LOG", to: "HUMAN", state: "up", delay: "Human approves" },
                    ]}
                  />
                </div>
              )}

              {index === 0 && (
                <div style={{ marginTop: "1.1rem" }}>
                  <StatStrip
                    label="Talk scope"
                    items={[
                      { label: "Physical Limits", value: "6" },
                      { label: "Plain-Language Lessons", value: String(units.length) },
                      { label: "Repeatable Tests", value: String(units.filter((u) => u.lab).length) },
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
              <span>Control OS · Plain-Language First-Principles Control</span>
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
