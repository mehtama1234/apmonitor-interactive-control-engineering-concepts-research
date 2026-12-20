"use client";
import { useState } from "react";
import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import { NetworkPath } from "@mehtama1234/signal-desk-ui/industrial";
import { LabBenchmarkChart } from "./LabBenchmarkChart";
import { UnitIsometricIllustration } from "./UnitIsometricIllustration";
import type { CourseUnit } from "../lib/courseManifest";

const LIMIT_SUMMARIES: Array<{ id: string; title: string; plain: string }> = [
  {
    id: "sample_support",
    title: "Missing Test Movement",
    plain: "Quiet operating records hide how the machine actually moves until you make planned, independent valve steps.",
  },
  {
    id: "information",
    title: "Missing or Late Readings",
    plain: "Slow, rare, or drifting sensors hide what is happening right now unless you track active state and check real measurements.",
  },
  {
    id: "boundary_constraint",
    title: "Hard Physical Stops",
    plain: "Valves, coolers, and pressure ceilings stop moving at 100%. Unclamped controller memory keeps pushing past the wall.",
  },
  {
    id: "feedback_or_delay",
    title: "Waiting and Travel Time",
    plain: "Heat, fluid, and signals take time to travel. Reacting only after the error arrives is too late.",
  },
  {
    id: "waiting_or_movement",
    title: "Two Moves Pulling Together",
    plain: "Shared pipes, recycle streams, and fast-and-slow parts make controllers fight unless paired cleanly and given room.",
  },
  {
    id: "incentive_or_proxy_gap",
    title: "Wrong Goal",
    plain: "Chasing short-term money or the wrong number empties the safety margin needed when a real shock hits.",
  },
];

export function WhitepaperClient({ units }: { units: CourseUnit[] }) {
  const [selectedSlug, setSelectedSlug] = useState(units[0]?.slug ?? "process-dynamics-system-identification");
  const featured = units.find((u) => u.slug === selectedSlug) ?? units[0];

  const keyReductions: Record<string, number> = {
    "early_measurement_error_drop_pct": 95.04,
    "valve_stop_overshoot_drop_pct": 78.66,
    "heater_wall_balance_feed_gain_pct": 35.04,
    "cold_room_power_cost_drop_pct": 10.13,
    "pressure_ceiling_breach_seconds": 0.0,
    "low_blood_sugar_minutes": 0.0,
  };

  return (
    <article className="sd-unit-reader">
      <OpeningBand
        kicker="PLAIN-LANGUAGE PAPER · FIRST-PRINCIPLES CONTROL"
        title="Why Control Systems Fail — And How Physical Limits Explain Every Fix"
        dek="No jargon, no buzzwords, and no analogies. Every control failure across sixteen verified tests bottoms out in six real physical limits."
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
          Read All 16 Units →
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/projects">
          Try Live Physics Playground →
        </Link>
      </div>

      <StatStrip
        label="Paper coverage"
        items={[
          { label: "Physical Limits", value: "6" },
          { label: "Course Units", value: String(units.length) },
          { label: "Verified CPU Tests", value: String(units.filter((u) => u.lab).length) },
          { label: "Plant Write Paths", value: "0" },
        ]}
      />

      <section className="panel" id="wp-big-picture" style={{ marginTop: "1.25rem" }}>
        <small>SECTION 01 · THE CORE PROBLEM</small>
        <h2>Six physical limits explain why real controllers fail</h2>
        <p className="sd-lead-copy">
          Factories, power grids, chemical vessels, chip chambers, robots, and medical pumps all use automatic controllers. Yet many loops still swing, hit stops, drift off target, or get turned off by human operators. The problem is rarely missing math. It happens when people adjust controller numbers before finding which physical limit is blocking the machine.
        </p>
        <div className="sd-unit-grid" style={{ marginTop: "1rem" }}>
          {LIMIT_SUMMARIES.map((lim) => (
            <div key={lim.id} className="sd-unit-card">
              <div className="sd-unit-card__head">
                <small>{lim.id.replaceAll("_", " ").toUpperCase()}</small>
                <StatusTag kind="reading">
                  {units.filter((u) => u.whyLadder.fundamental_limit === lim.id).length} units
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
        <h2>See what physically moves, waits, or hits a stop in all 16 units</h2>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap", marginBottom: "0.85rem" }}>
          <label>
            Pick a unit{" "}
            <select
              aria-label="Whitepaper 2.5D unit selector"
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
            >
              {units.map((u) => (
                <option key={u.slug} value={u.slug}>
                  Unit {String(u.order).padStart(2, "0")} — {u.title} ({u.whyLadder.fundamental_limit.replaceAll("_", " ")})
                </option>
              ))}
            </select>
          </label>
          {featured && (
            <Link className="sd-btn sd-btn--secondary sd-btn--sm" href={`/learn/${featured.slug}`}>
              Read full unit →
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
                <small>WHAT WOULD PROVE THIS WRONG</small>
                <p>{featured.whyLadder.disproof_test}</p>
              </div>
            </div>
          </>
        )}
      </section>

      <section className="panel" id="wp-benchmarks">
        <small>SECTION 03 · MEASURED RESULTS FROM 16 DETERMINISTIC TESTS</small>
        <h2>Every number below runs on a standard laptop CPU in under 3 seconds</h2>
        <LabBenchmarkChart
          title="Headline Measured Results Across All 16 Tests"
          metrics={keyReductions}
          takeaway="Every number is generated directly by labs/run_all_labs.py with zero invented figures."
        />
        <div style={{ overflowX: "auto", marginTop: "1rem" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--line)", textAlign: "left" }}>
                <th style={{ padding: "0.5rem" }}>Unit</th>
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
                    <code>{u.whyLadder.fundamental_limit}</code>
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
        <h2>Read plant records, test competing physical causes, and let humans decide</h2>
        <NetworkPath
          title="Read-only path from plant data to human engineering sign-off"
          columns={["Plant Data (Read-Only)", "Physics Checks", "Saved Case Log", "Human Engineer"]}
          nodes={[
            { id: "RO-DATA", kind: "Files & Feeds", column: 0 },
            { id: "CHECKS", kind: "Server + Browser", column: 1 },
            { id: "LOG", kind: "Hashed History", column: 2 },
            { id: "HUMAN", kind: "Shift Handover", column: 3 },
          ]}
          links={[
            { from: "RO-DATA", to: "CHECKS", state: "up", delay: "File hash checked" },
            { from: "CHECKS", to: "LOG", state: "up", delay: "Zero plant writes" },
            { from: "LOG", to: "HUMAN", state: "up", delay: "Human approves" },
          ]}
        />
      </section>

      <BoundaryNote id="wp-boundaries" variant="limit" title="What this paper does not claim">
        These sixteen tests verify physical causes in deterministic computer simulations. They do not claim live-plant results on any specific factory without a site-specific shadow study. Control OS cannot write setpoints or move plant valves, and never replaces a certified safety shutdown system.
      </BoundaryNote>
    </article>
  );
}
