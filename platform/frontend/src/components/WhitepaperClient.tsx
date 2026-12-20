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
    title: "Sample Support",
    plain: "Passive closed-loop data hides the true plant sign until you make independent test moves.",
  },
  {
    id: "information",
    title: "Information",
    plain: "Slow, sparse, or drifting sensors blind the controller unless you track active memory and gate virtual estimates.",
  },
  {
    id: "boundary_constraint",
    title: "Boundary Constraint",
    plain: "Valves, coolers, and pressure ceilings have hard physical stops; unclamped memory keeps pushing past the wall.",
  },
  {
    id: "feedback_or_delay",
    title: "Feedback or Delay",
    plain: "Dead time and slow pipes mean pure feedback always reacts late; measure upstream early or respect the delay window.",
  },
  {
    id: "waiting_or_movement",
    title: "Waiting or Movement",
    plain: "Shared pipes, recycle snowballs, and mismatched actuator speeds make loops fight unless paired and mid-ranged.",
  },
  {
    id: "incentive_or_proxy_gap",
    title: "Incentive or Proxy Gap",
    plain: "Optimizing short-term profit or a proxy target drains the physical safety reserve needed for a real upset.",
  },
];

export function WhitepaperClient({ units }: { units: CourseUnit[] }) {
  const [selectedSlug, setSelectedSlug] = useState(units[0]?.slug ?? "process-dynamics-system-identification");
  const featured = units.find((u) => u.slug === selectedSlug) ?? units[0];

  const keyReductions: Record<string, number> = {
    "lab03_ff_cascade_iae_reduction_pct": 95.04,
    "lab02_anti_windup_overshoot_drop_pct": 78.66,
    "lab10_tmt_balanced_throughput_gain_pct": 35.04,
    "lab08_empc_daily_cost_savings_pct": 10.13,
    "lab04_override_violation_seconds": 0.0,
    "lab15_iob_hypoglycemia_minutes": 0.0,
  };

  return (
    <article className="sd-unit-reader">
      <OpeningBand
        kicker="TECHNICAL WHITEPAPER · FIRST-PRINCIPLES SOTA SYNTHESIS"
        title="Why Industrial Control Systems Fail — And How First Principles Fix Them"
        dek="An end-to-end, everyday-words-first synthesis across six fundamental physical limits, sixteen executable Zero-GPU labs, three-lens SOTA triangulation, and the four-layer read-only Control OS architecture."
        tag={<StatusTag kind="reading">Evidence-Pinned · Print-Ready</StatusTag>}
        readFirstHref="#wp-boundaries"
      />

      <div className="hero-actions" style={{ margin: "1rem 0 1.25rem" }}>
        <button type="button" className="sd-btn sd-btn--primary" onClick={() => window.print()}>
          Print / Save Whitepaper PDF
        </button>
        <Link className="sd-btn sd-btn--secondary" href="/deck">
          Open 14-Slide Conference Deck ↗
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/learn">
          Explore 16 Interactive Units →
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/studio">
          Launch Operator Studio →
        </Link>
      </div>

      <StatStrip
        label="Whitepaper empirical coverage"
        items={[
          { label: "Fundamental Physical Limits", value: "6" },
          { label: "Course Units & 5-Why Ladders", value: String(units.length) },
          { label: "Deterministic Zero-GPU Labs", value: String(units.filter((u) => u.lab).length) },
          { label: "Automated Verification Tests", value: "678+" },
        ]}
      />

      <section className="panel" id="wp-big-picture" style={{ marginTop: "1.25rem" }}>
        <small>SECTION 01 · EXECUTIVE BIG PICTURE</small>
        <h2>Six physical limits explain almost every plant control failure</h2>
        <p className="sd-lead-copy">
          After seventy years of control theory and a decade of machine learning, industrial plants still suffer from oscillating loops, stuck valves, manual overrides, and silent drift. The root cause is rarely missing math—it is tuning controller gains before naming which physical limit actually blocks the unit.
        </p>
        <div className="sd-unit-grid" style={{ marginTop: "1rem" }}>
          {LIMIT_SUMMARIES.map((lim) => (
            <div key={lim.id} className="sd-unit-card">
              <div className="sd-unit-card__head">
                <small>{lim.id.toUpperCase()}</small>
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
        <small>SECTION 02 · INTERACTIVE 2.5D PHYSICAL ARCHITECTURE INSPECTOR</small>
        <h2>Inspect any of the 16 physical plant mechanisms in 2.5D</h2>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap", marginBottom: "0.85rem" }}>
          <label>
            Select unit{" "}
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
              Read full 3-Layer Brief →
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
                <small>RUNG 2 · CAUSAL MECHANISM</small>
                <p>{featured.whyLadder.why_it_helps}</p>
              </div>
              <div className="sd-lens-cell">
                <small>RUNG 5 · DISPROOF TEST</small>
                <p>{featured.whyLadder.disproof_test}</p>
              </div>
              {featured.threeLens?.gapDiagnosis && (
                <div className="sd-lens-cell sd-lens-cell--gap" style={{ gridColumn: "1 / -1" }}>
                  <small>3-LENS SOTA GAP DIAGNOSIS</small>
                  <p>{featured.threeLens.gapDiagnosis}</p>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      <section className="panel" id="wp-benchmarks">
        <small>SECTION 03 · QUANTITATIVE ZERO-GPU VERIFICATION BENCHMARKS</small>
        <h2>Verified improvements across all 16 deterministic Python labs</h2>
        <LabBenchmarkChart
          title="Headline Verified Zero-GPU Lab Outcomes"
          metrics={keyReductions}
          takeaway="All metrics generated deterministically by labs/run_all_labs.py with zero GPU dependencies and zero invented figures."
        />
        <div style={{ overflowX: "auto", marginTop: "1rem" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--line)", textAlign: "left" }}>
                <th style={{ padding: "0.5rem" }}>Unit</th>
                <th style={{ padding: "0.5rem" }}>Fundamental Limit</th>
                <th style={{ padding: "0.5rem" }}>Plain-Language Mechanism &amp; Lab Proof</th>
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
        <small>SECTION 04 · CONTROL OS REFERENCE ARCHITECTURE</small>
        <h2>Four-layer read-only governance from historian telemetry to shift handover</h2>
        <NetworkPath
          title="Control OS end-to-end read-only architecture"
          columns={["Read-Only Historians", "Parity Kernels", "Site Case Vault", "Human Decision"]}
          nodes={[
            { id: "RO-INGEST", kind: "CSV / PI / OPC-UA", column: 0 },
            { id: "KERNELS", kind: "8 Python ↔ TS Kernels", column: 1 },
            { id: "VAULT", kind: "RBAC + SIEM + Audit", column: 2 },
            { id: "HANDOVER", kind: "SHA-256 Shift Brief", column: 3 },
          ]}
          links={[
            { from: "RO-INGEST", to: "KERNELS", state: "up", delay: "SHA-256 pinned" },
            { from: "KERNELS", to: "VAULT", state: "up", delay: "Zero write paths" },
            { from: "VAULT", to: "HANDOVER", state: "up", delay: "Site-isolated" },
          ]}
        />
      </section>

      <BoundaryNote id="wp-boundaries" variant="limit" title="Whitepaper scope & falsification boundaries">
        Every quantitative result in this whitepaper comes from verified local Zero-GPU simulations and SHA-256 pinned surveys. Individual MML concept packets remain in draft_awaiting_meaning_review (claims_allowed: false) until human Meaning Review. Control OS holds zero write access to any DCS/PLC and never replaces a Safety Instrumented System (SIS).
      </BoundaryNote>
    </article>
  );
}
