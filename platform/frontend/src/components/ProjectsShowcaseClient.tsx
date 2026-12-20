"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import { FirstPrinciplesSandbox } from "./FirstPrinciplesSandbox";
import type { CourseUnit } from "../lib/courseManifest";

export function ProjectsShowcaseClient({
  units,
  limits,
  generatedAt,
}: {
  units: CourseUnit[];
  limits: string[];
  generatedAt: string;
}) {
  const [limitFilter, setLimitFilter] = useState("");
  const labUnits = useMemo(
    () =>
      units.filter(
        (u) => u.lab !== null && (!limitFilter || u.whyLadder.fundamental_limit === limitFilter),
      ),
    [units, limitFilter],
  );

  return (
    <>
      <OpeningBand
        kicker="DETERMINISTIC ZERO-GPU LABS · VERIFIED SIMULATIONS"
        title={
          <>
            Sixteen executable control projects, paired with <em>disproof tests</em>.
          </>
        }
        dek={`Every project runs deterministically with zero GPU requirements (data/exports/lab-verification-results.json${generatedAt ? ` · generated ${generatedAt.slice(0, 10)}` : ""}). Inspect exact numerical outcomes alongside the first-principles writeup and live Studio workspace.`}
        readFirstHref="#projects-boundary"
      />

      <FirstPrinciplesSandbox />

      <div className="sd-filter-row" role="group" aria-label="Filter labs by fundamental limit">
        <button
          type="button"
          className={`sd-btn sd-btn--sm ${limitFilter === "" ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => setLimitFilter("")}
        >
          All labs ({units.filter((u) => u.lab).length})
        </button>
        {limits.map((lim) => (
          <button
            type="button"
            key={lim}
            className={`sd-btn sd-btn--sm ${limitFilter === lim ? "sd-btn--primary" : "sd-btn--secondary"}`}
            onClick={() => setLimitFilter(lim)}
          >
            {lim.replaceAll("_", " ")}
          </button>
        ))}
      </div>

      <div className="sd-project-list">
        {labUnits.map((u) => {
          const lab = u.lab!;
          const metricItems = Object.entries(lab.metrics)
            .slice(0, 4)
            .map(([k, v]) => ({
              label: k.replaceAll("_", " "),
              value: typeof v === "number" ? String(Number(v.toFixed(3))) : String(v),
            }));
          return (
            <section key={u.slug} id={u.slug} className="panel sd-project-card">
              <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "0.75rem", flexWrap: "wrap" }}>
                <div>
                  <small>
                    LAB {String(u.order).padStart(2, "0")} · <code>{lab.lab_id}</code> ·{" "}
                    {lab.fundamental_limit.replaceAll("_", " ").toUpperCase()}
                  </small>
                  <h2>{lab.topic}</h2>
                </div>
                <StatusTag kind="illustrative">Deterministic simulation</StatusTag>
              </header>

              <p>{lab.takeaway}</p>
              {metricItems.length > 0 && <StatStrip items={metricItems} label={`${lab.lab_id} metrics`} />}

              <p style={{ marginTop: "0.85rem", fontSize: "0.92rem" }}>
                <strong>Disproof test:</strong> {u.whyLadder.disproof_test}
              </p>

              <div className="sd-project-actions">
                <Link className="sd-btn sd-btn--primary sd-btn--sm" href={`/studio?workspace=${u.studioWorkspace}`}>
                  Launch in Studio ↗
                </Link>
                <Link className="sd-btn sd-btn--secondary sd-btn--sm" href={`/learn/${u.slug}`}>
                  Read 3-Layer Unit &amp; Survey →
                </Link>
                <span className="sd-prov">
                  Source SHA-256: <code>{u.evidence.source_sha256.slice(0, 12)}</code>
                </span>
              </div>
            </section>
          );
        })}
      </div>

      <BoundaryNote id="projects-boundary" variant="limit" title="Simulation scope">
        Zero-GPU labs establish deterministic mathematical behavior under documented plant models. They do not substitute for site-specific commissioning, prospective shadow-study evidence, or safety instrumented system (SIS) certification.
      </BoundaryNote>
    </>
  );
}
