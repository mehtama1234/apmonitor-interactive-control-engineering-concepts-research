"use client";
import { useState } from "react";
import Link from "next/link";
import { BoundaryNote, OpeningBand, StatusTag } from "@mehtama1234/signal-desk-ui";
import { EvidenceKindMatrix, type MatrixFinding } from "@mehtama1234/signal-desk-ui/charts";
import type { CourseUnit } from "../lib/courseManifest";

const LIMIT_DESCRIPTIONS: Record<string, string> = {
  boundary_constraint: "Hard physical actuator stops, safety ceilings, reserve floors, and irreversible trip walls.",
  feedback_or_delay: "Dead time, transport lag, slow assays, and causal disturbance propagation before feedback can react.",
  sample_support: "Closed-loop confounding, unexcited modes, and operating regimes with too few informative samples.",
  waiting_or_movement: "Cross-loop coupling, recycle snowballs, and spatial/thermal propagation bottlenecks.",
  information: "Unobserved states, sensor noise floors, and sparse metrology requiring estimation.",
  incentive_or_proxy_gap: "Economic dispatch objectives competing against physical reliability and safety reserves.",
};

export function LimitAtlasClient({
  units,
  limits,
}: {
  units: CourseUnit[];
  limits: string[];
}) {
  const [selectedLimit, setSelectedLimit] = useState<string>(limits[0] ?? "");

  const areas = limits.map((lim) => ({
    id: lim,
    name: lim.replaceAll("_", " "),
  }));

  const findings: MatrixFinding[] = units.map((u) => {
    const firstMetric = u.lab ? Object.entries(u.lab.metrics)[0] : null;
    return {
      n: u.order,
      title: u.lab?.topic ?? u.title,
      href: `/learn/${u.slug}`,
      area: u.whyLadder.fundamental_limit,
      kind: u.claimsAllowed ? "public" : "reading",
      figure: firstMetric
        ? `${firstMetric[0].replaceAll("_", " ")}: ${
            typeof firstMetric[1] === "number" ? Number(firstMetric[1].toFixed(2)) : String(firstMetric[1])
          }`
        : "MML brief",
      note: u.everydayWords.slice(0, 4).join(" · "),
    };
  });

  const activeUnits = units.filter((u) => u.whyLadder.fundamental_limit === selectedLimit);

  return (
    <>
      <OpeningBand
        kicker="FUNDAMENTAL-LIMIT ATLAS · EVIDENCE PROVENANCE MATRIX"
        title={
          <>
            Every control problem bottoms out in one of <em>six physical limits</em>.
          </>
        }
        dek="Explore how all sixteen course units and industrial domains connect through shared fundamental limits — with every claim tagged by its honest evidence class."
        readFirstHref="#atlas-boundary"
      />

      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>INTERACTIVE LIMIT EXPLORER</small>
        <h2>Click a fundamental limit to inspect connected units &amp; industrial domains</h2>
        <div className="sd-filter-row">
          {limits.map((lim) => (
            <button
              type="button"
              key={lim}
              className={`sd-btn sd-btn--sm ${selectedLimit === lim ? "sd-btn--primary" : "sd-btn--secondary"}`}
              onClick={() => setSelectedLimit(lim)}
            >
              {lim.replaceAll("_", " ")} ({units.filter((u) => u.whyLadder.fundamental_limit === lim).length})
            </button>
          ))}
        </div>
        {selectedLimit && (
          <div className="sd-ladder-card" style={{ marginBottom: "1rem" }}>
            <strong>{selectedLimit.replaceAll("_", " ").toUpperCase()}</strong>
            <p>{LIMIT_DESCRIPTIONS[selectedLimit] ?? "Shared physical or statistical boundary across units."}</p>
          </div>
        )}
        <div className="sd-unit-grid">
          {activeUnits.map((u) => (
            <article key={u.slug} className="sd-unit-card">
              <div className="sd-unit-card__head">
                <small>UNIT {String(u.order).padStart(2, "0")}</small>
                <StatusTag kind="reading">{u.studioWorkspace}</StatusTag>
              </div>
              <h3>
                <Link href={`/learn/${u.slug}`}>{u.lab?.topic ?? u.title}</Link>
              </h3>
              <p className="sd-unit-card__q">{u.whyLadder.why_that_matters}</p>
              <div className="sd-unit-card__foot">
                <Link href={`/learn/${u.slug}`}>Open unit →</Link>
                <Link href={`/projects#${u.slug}`}>Lab proof →</Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <small>SIGNAL DESK UI · EVIDENCE KIND MATRIX</small>
        <h2>Curriculum provenance by fundamental limit &amp; evidence status</h2>
        <EvidenceKindMatrix
          areas={areas}
          findings={findings}
          kinds={["public", "reading", "illustrative"]}
          label="Course units grouped by fundamental limit and evidence kind"
        />
      </section>

      <BoundaryNote id="atlas-boundary" variant="read" title="How this atlas is generated">
        This atlas is compiled automatically at build time from <code>signal-desk.json</code>, <code>mml/*.json</code>, <code>research/deep-surveys/*.md</code>, and <code>data/exports/lab-verification-results.json</code> — ready to reuse across any Signal Desk course repository.
      </BoundaryNote>
    </>
  );
}
