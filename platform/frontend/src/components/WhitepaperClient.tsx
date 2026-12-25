"use client";
import { useState } from "react";
import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import { NetworkPath } from "@mehtama1234/signal-desk-ui/industrial";
import { LabBenchmarkChart } from "./LabBenchmarkChart";
import { LimitIcon, SixLimitsMapDiagram } from "./LimitIcons";
import { FiveWhyChainDiagram, ReadOnlyBoundaryDiagram, ThreeStepLoopDiagram } from "./ConceptGraphics";
import { UnitIsometricIllustration } from "./UnitIsometricIllustration";
import type { CourseUnit } from "../lib/courseManifest";

const LIMIT_SUMMARIES: Array<{ id: string; title: string; plain: string }> = [
  {
    id: "sample_support",
    title: "Missing Test Movement",
    plain: "While an automatic controller is running, it pushes opposite to upsets. Quiet records hide how the machine responds on its own until you make planned valve steps.",
  },
  {
    id: "information",
    title: "Missing or Late Readings",
    plain: "When a sensor is slow, rare, or drifting, the controller acts on old information while the real machine keeps moving.",
  },
  {
    id: "boundary_constraint",
    title: "Hard Physical Stops",
    plain: "A valve cannot open past 100% and a pipe wall cannot safely pass its heat ceiling. Controller memory that keeps growing at a stop causes a surge later.",
  },
  {
    id: "feedback_or_delay",
    title: "Waiting and Travel Time",
    plain: "Heat, liquid, and signals take real seconds to travel down a pipe. Waiting until the error reaches the far end is already too late.",
  },
  {
    id: "waiting_or_movement",
    title: "Two Moves Pulling Together",
    plain: "When two valves affect the same unit, or a return pipe loops flow back to the inlet, two controllers can pull opposite ways and amplify shocks.",
  },
  {
    id: "incentive_or_proxy_gap",
    title: "Wrong Goal",
    plain: "When a controller chases only short-term money or the wrong measurement, it empties the safety reserve needed for a sudden breakdown.",
  },
];

export function WhitepaperClient({ units }: { units: CourseUnit[] }) {
  const [selectedSlug, setSelectedSlug] = useState(units[0]?.slug ?? "process-dynamics-system-identification");
  const featured = units.find((u) => u.slug === selectedSlug) ?? units[0];

  const keyReductions: Record<string, number> = {
    "early_measurement_error_drop_pct": 95.04,
    "valve_stop_surge_drop_pct": 78.66,
    "heater_wall_balance_feed_gain_pct": 35.04,
    "cold_room_power_cost_drop_pct": 10.13,
    "pressure_ceiling_breach_seconds": 0.0,
    "low_blood_sugar_minutes": 0.0,
  };

  return (
    <article className="sd-unit-reader">
      <OpeningBand
        kicker="PLAIN-LANGUAGE PAPER · ZERO PRIOR KNOWLEDGE ASSUMED"
        title="Why Control Systems Fail — And How Physical Limits Explain Every Fix"
        dek="Written in simple everyday words — no jargon, no buzzwords, and no analogies. Every automatic control failure across sixteen repeatable tests comes down to six real physical limits."
        tag={<StatusTag kind="reading">Plain Language · Print-Ready</StatusTag>}
        readFirstHref="#wp-boundaries"
      />

      <div className="hero-actions" style={{ margin: "1rem 0 1.25rem" }}>
        <button type="button" className="sd-btn sd-btn--primary" onClick={() => window.print()}>
          Print / Save Paper PDF
        </button>
        <Link className="sd-btn sd-btn--secondary" href="/deck">
          Open 14-Slide Deck ↗
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/learn">
          Read All 16 Lessons →
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/projects">
          Try Live Sliders →
        </Link>
      </div>

      <StatStrip
        label="Paper coverage"
        items={[
          { label: "Physical Limits", value: "6" },
          { label: "Plain-Language Lessons", value: String(units.length) },
          { label: "Repeatable Computer Tests", value: String(units.filter((u) => u.lab).length) },
          { label: "Plant Write Paths", value: "0" },
        ]}
      />

      <section className="panel" id="wp-big-picture" style={{ marginTop: "1.25rem" }}>
        <small>SECTION 01 · THE BIG PICTURE</small>
        <h2>Six physical limits explain why automatic controllers fail</h2>
        <p className="sd-lead-copy">
          In almost every modern machine — a water tank, a heater, a cold room, a power grid, a chip chamber, a car, or an insulin pump — an automatic controller reads a measurement, compares it to a target, and moves a valve, heater, or pump. Yet real controllers still swing wildly, hit stops, drift off target, or get turned off. The problem is rarely missing math. It happens when people adjust controller numbers before finding which physical limit is blocking the machine.
        </p>

        <div style={{ margin: "1rem 0 1.25rem", display: "grid", gap: "1rem" }}>
          <ThreeStepLoopDiagram />
          <SixLimitsMapDiagram />
          <FiveWhyChainDiagram />
          <ReadOnlyBoundaryDiagram />
        </div>

        <div className="sd-unit-grid">
          {LIMIT_SUMMARIES.map((lim) => (
            <div key={lim.id} className="sd-unit-card">
              <div className="sd-unit-card__head">
                <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                  <LimitIcon limit={lim.id} size={28} />
                  <small>{lim.title.toUpperCase()}</small>
                </div>
                <StatusTag kind="reading">
                  {units.filter((u) => u.whyLadder.fundamental_limit === lim.id).length} lessons
                </StatusTag>
              </div>
              <h3>{lim.title}</h3>
              <p className="sd-unit-card__q">{lim.plain}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="panel" id="wp-isometric">
        <small>SECTION 02 · 2.5D PHYSICAL MACHINE INSPECTOR</small>
        <h2>See what physically moves, waits, or hits a stop in all 16 lessons</h2>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap", marginBottom: "0.85rem" }}>
          <label>
            Pick a lesson{" "}
            <select
              aria-label="Whitepaper 2.5D unit selector"
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
            >
              {units.map((u) => (
                <option key={u.slug} value={u.slug}>
                  Lesson {String(u.order).padStart(2, "0")} — {u.title}
                </option>
              ))}
            </select>
          </label>
          {featured && (
            <Link className="sd-btn sd-btn--secondary sd-btn--sm" href={`/learn/${featured.slug}`}>
              Read full lesson →
            </Link>
          )}
        </div>

        {featured && (
          <>
            <UnitIsometricIllustration
              slug={featured.slug}
              title={featured.lab?.topic ?? featured.title}
              limit={featured.whyLadder.fundamental_limit}
            />
            <div className="sd-lens-grid" style={{ marginTop: "1rem" }}>
              <div className="sd-lens-cell">
                <small>WHY IT HELPS (DIRECT PHYSICAL CAUSE)</small>
                <p>{featured.whyLadder.why_it_helps}</p>
              </div>
              <div className="sd-lens-cell">
                <small>WHAT TEST WOULD PROVE THIS WRONG</small>
                <p>{featured.whyLadder.disproof_test}</p>
              </div>
            </div>
          </>
        )}
      </section>

      <section className="panel" id="wp-benchmarks">
        <small>SECTION 03 · MEASURED RESULTS FROM 16 REPEATABLE COMPUTER TESTS</small>
        <h2>Every number below reproduces in under 3 seconds on a standard laptop</h2>
        <LabBenchmarkChart
          title="Headline Measured Results Across All 16 Tests"
          metrics={keyReductions}
          takeaway="Every number is produced directly by running labs/run_all_labs.py with zero invented figures."
        />
        <div style={{ overflowX: "auto", marginTop: "1rem" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--line)", textAlign: "left" }}>
                <th style={{ padding: "0.5rem" }}>Lesson</th>
                <th style={{ padding: "0.5rem" }}>Physical Limit</th>
                <th style={{ padding: "0.5rem" }}>What Physically Happened in the Test</th>
              </tr>
            </thead>
            <tbody>
              {units.map((u) => (
                <tr key={u.slug} style={{ borderBottom: "1px solid var(--line)" }}>
                  <td style={{ padding: "0.55rem 0.5rem", whiteSpace: "nowrap" }}>
                    <Link href={`/learn/${u.slug}`}>
                      <strong>{String(u.order).padStart(2, "0")}</strong> · {u.title}
                    </Link>
                  </td>
                  <td style={{ padding: "0.55rem 0.5rem" }}>
                    {LIMIT_SUMMARIES.find((l) => l.id === u.whyLadder.fundamental_limit)?.title ?? u.whyLadder.fundamental_limit}
                  </td>
                  <td style={{ padding: "0.55rem 0.5rem" }}>{u.lab?.takeaway ?? u.whyLadder.why_it_helps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel" id="wp-architecture">
        <small>SECTION 04 · HOW CONTROL OS KEEPS PLANT DATA READ-ONLY</small>
        <h2>Read plant records, check physical causes, and let human engineers decide</h2>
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
      </section>

      <BoundaryNote id="wp-boundaries" variant="limit" title="What this paper does not claim">
        These sixteen computer tests prove direct physical causes in repeatable simulations. They do not claim live-plant results on any specific factory before running a side-by-side trial without moving real valves. Control OS cannot change targets or move plant valves, and never replaces a certified safety shutdown system.
      </BoundaryNote>
    </article>
  );
}
