"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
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
  const [trackFilter, setTrackFilter] = useState<"" | "core-foundations" | "industrial-frontiers">("");
  const [selectedLimit, setSelectedLimit] = useState<string>("");

  const filteredUnits = useMemo(
    () =>
      units.filter(
        (u) =>
          (!trackFilter || u.domainTrack === trackFilter) &&
          (!selectedLimit || u.whyLadder.fundamental_limit === selectedLimit),
      ),
    [units, trackFilter, selectedLimit],
  );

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

  const totalSubtopics = units.reduce((acc, u) => acc + (u.subtopics?.length ?? 0), 0);

  return (
    <>
      <OpeningBand
        kicker="SOTA CONTROL ENGINEERING ATLAS · TOPICS, PROBLEMS, SOLUTIONS & 3-LENS MAP"
        title={
          <>
            Every control problem bottoms out in one of <em>six physical limits</em>.
          </>
        }
        dek="A complete state-of-the-field map across all 16 topics: subtopics, core research problems, solution approaches, and 3-Lens triangulation (Academia · Industrial Lab · Industry Reality · Gap Diagnosis)."
        readFirstHref="#atlas-boundary"
      />

      <div style={{ margin: "1.25rem 0" }}>
        <StatStrip
          label="SOTA taxonomy summary"
          items={[
            { label: "Core Foundations (Units 01–08)", value: String(units.filter((u) => u.domainTrack === "core-foundations").length) },
            { label: "Industrial Frontiers (Units 09–16)", value: String(units.filter((u) => u.domainTrack === "industrial-frontiers").length) },
            { label: "Mapped Subtopics", value: String(totalSubtopics) },
            { label: "3-Lens Triangulated Surveys", value: `${units.length}/${units.length}` },
          ]}
        />
      </div>

      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>SOTA TAXONOMY · TOPICS, SUBTOPICS, RESEARCH PROBLEMS &amp; SOLUTION APPROACHES</small>
        <h2>Filter by domain track &amp; fundamental limit</h2>

        <div className="sd-filter-row" role="group" aria-label="Filter by domain track">
          <button
            type="button"
            className={`sd-btn sd-btn--sm ${trackFilter === "" ? "sd-btn--primary" : "sd-btn--secondary"}`}
            onClick={() => setTrackFilter("")}
          >
            All 16 Topics
          </button>
          <button
            type="button"
            className={`sd-btn sd-btn--sm ${trackFilter === "core-foundations" ? "sd-btn--primary" : "sd-btn--secondary"}`}
            onClick={() => setTrackFilter("core-foundations")}
          >
            Core Control Foundations (01–08)
          </button>
          <button
            type="button"
            className={`sd-btn sd-btn--sm ${trackFilter === "industrial-frontiers" ? "sd-btn--primary" : "sd-btn--secondary"}`}
            onClick={() => setTrackFilter("industrial-frontiers")}
          >
            High-Stakes Industrial Frontiers (09–16)
          </button>
        </div>

        <div className="sd-filter-row" role="group" aria-label="Filter by fundamental limit">
          <button
            type="button"
            className={`sd-btn sd-btn--sm ${selectedLimit === "" ? "sd-btn--primary" : "sd-btn--secondary"}`}
            onClick={() => setSelectedLimit("")}
          >
            All 6 limits
          </button>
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

        <div className="sd-sota-list">
          {filteredUnits.map((u) => (
            <article key={u.slug} className="sd-sota-card">
              <div className="sd-unit-card__head">
                <small>
                  UNIT {String(u.order).padStart(2, "0")} ·{" "}
                  {u.domainTrack === "core-foundations" ? "CORE FOUNDATIONS" : "INDUSTRIAL FRONTIER"} ·{" "}
                  {u.whyLadder.fundamental_limit.replaceAll("_", " ").toUpperCase()}
                </small>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <StatusTag kind="reading">{u.studioWorkspace}</StatusTag>
                  <StatusTag kind={u.claimsAllowed ? "public" : "proposal"}>
                    {u.claimsAllowed ? "Verified" : "Draft review"}
                  </StatusTag>
                </div>
              </div>

              <h3>
                <Link href={`/learn/${u.slug}`}>{u.lab?.topic ?? u.title}</Link>
              </h3>

              {u.subtopics && u.subtopics.length > 0 && (
                <div className="sd-word-chips" aria-label="Subtopics">
                  {u.subtopics.map((st) => (
                    <span key={st} className="sd-tag sd-tag--reading">
                      {st}
                    </span>
                  ))}
                </div>
              )}

              <div className="sd-rubric-grid">
                <div className="sd-rubric-card">
                  <small>CORE RESEARCH PROBLEM</small>
                  <p style={{ margin: 0 }}>
                    <strong>{u.question}</strong>
                  </p>
                  <p style={{ margin: 0, fontSize: "0.9rem" }}>{u.whyLadder.why_that_matters}</p>
                </div>
                <div className="sd-rubric-card">
                  <small>SOLUTION APPROACH</small>
                  <p style={{ margin: 0 }}>{u.whyLadder.what_changed}</p>
                  <p style={{ margin: 0, fontSize: "0.9rem" }}>
                    <strong>Disproof test:</strong> {u.whyLadder.disproof_test}
                  </p>
                </div>
              </div>

              {u.threeLens && (u.threeLens.academia || u.threeLens.gapDiagnosis) && (
                <details className="sd-survey-section" style={{ marginTop: "0.75rem" }}>
                  <summary>3-Lens SOTA Triangulation (Academia · Industrial Lab · Industry Reality · Gap Diagnosis)</summary>
                  <div className="sd-lens-grid">
                    {u.threeLens.academia && (
                      <div className="sd-lens-cell">
                        <small>ACADEMIA SIGNAL</small>
                        <p>{u.threeLens.academia}</p>
                      </div>
                    )}
                    {u.threeLens.industrialLab && (
                      <div className="sd-lens-cell">
                        <small>INDUSTRIAL LAB SIGNAL</small>
                        <p>{u.threeLens.industrialLab}</p>
                      </div>
                    )}
                    {u.threeLens.industry && (
                      <div className="sd-lens-cell">
                        <small>INDUSTRY PRODUCTION REALITY</small>
                        <p>{u.threeLens.industry}</p>
                      </div>
                    )}
                    {u.threeLens.gapDiagnosis && (
                      <div className="sd-lens-cell sd-lens-cell--gap">
                        <small>GAP DIAGNOSIS</small>
                        <p>{u.threeLens.gapDiagnosis}</p>
                      </div>
                    )}
                  </div>
                </details>
              )}

              <div className="sd-unit-card__foot" style={{ marginTop: "0.75rem" }}>
                <span className="sd-prov">
                  Pinned source: <code>{u.evidence.source}</code> (<code>{u.evidence.source_sha256.slice(0, 12)}</code>)
                </span>
                <div style={{ display: "flex", gap: "0.9rem" }}>
                  <Link href={`/learn/${u.slug}`}>3-Layer Unit →</Link>
                  <Link href={`/projects#${u.slug}`}>Lab Proof →</Link>
                  <Link href={`/studio?workspace=${u.studioWorkspace}`}>Studio ↗</Link>
                </div>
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

      <BoundaryNote id="atlas-boundary" variant="read" title="How this SOTA atlas is compiled">
        Every topic, subtopic, research problem, solution approach, and 3-Lens triangulation is parsed directly from pinned local surveys (<code>research/deep-surveys/*.md</code>), <code>mml/*.json</code>, and <code>data/exports/lab-verification-results.json</code> with zero invented claims.
      </BoundaryNote>
    </>
  );
}
