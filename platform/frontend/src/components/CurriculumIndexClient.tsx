"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import type { CourseUnit } from "../lib/courseManifest";

const MASTERY_KEY = "control-os.mastery.v1";

export function CurriculumIndexClient({
  units,
  limits,
  labCount,
}: {
  units: CourseUnit[];
  limits: string[];
  labCount: number;
}) {
  const [limitFilter, setLimitFilter] = useState<string>("");
  const [masteryMap, setMasteryMap] = useState<Record<string, { layersRead?: number[]; rubricPick?: string }>>({});

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(MASTERY_KEY);
      if (raw) setMasteryMap(JSON.parse(raw));
    } catch {}
  }, []);

  const visible = useMemo(
    () => (limitFilter ? units.filter((u) => u.whyLadder.fundamental_limit === limitFilter) : units),
    [units, limitFilter],
  );

  const completedCount = useMemo(
    () =>
      units.filter((u) => {
        const m = masteryMap[u.slug];
        return m && (m.layersRead?.length ?? 0) >= 2;
      }).length,
    [units, masteryMap],
  );

  return (
    <>
      <OpeningBand
        kicker="PLAIN-LANGUAGE CURRICULUM · ZERO PRIOR KNOWLEDGE ASSUMED"
        title={
          <>
            Sixteen control engineering units, from <em>everyday words</em> to repeatable labs.
          </>
        }
        dek="Every lesson starts in plain everyday words, asks five why questions down to one of six physical limits, tests your judgment on a fresh puzzle, and links to a repeatable laptop lab."
        readFirstHref="#curriculum-boundary"
      />

      <div style={{ margin: "1.25rem 0" }}>
        <StatStrip
          label="Measured physical improvements"
          items={[
            { label: "Valve-Wall Surge Cut", value: "−78.7%" },
            { label: "Early Shock Error Cut", value: "−95.0%" },
            { label: "Emergency Takeover", value: "12.5s → 0.3s" },
            { label: "Your Essays Explored", value: `${completedCount} explored` },
          ]}
        />
      </div>

      <div className="sd-filter-row" role="group" aria-label="Filter units by fundamental limit">
        <button
          type="button"
          className={`sd-btn sd-btn--sm ${limitFilter === "" ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => setLimitFilter("")}
        >
          All physical limits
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

      <div className="sd-unit-grid">
        {visible.map((u) => {
          const m = masteryMap[u.slug];
          const layersRead = m?.layersRead?.length ?? 0;
          return (
            <article key={u.slug} className="sd-unit-card">
              <div className="sd-unit-card__head">
                <small>
                  {(u.canonicalLesson?.physical_limit ?? u.whyLadder.fundamental_limit.replaceAll("_", " ")).toUpperCase()}
                </small>
                <StatusTag kind={u.claimsAllowed ? "public" : "reading"}>
                  {u.claimsAllowed ? "Verified" : "First Principles"}
                </StatusTag>
              </div>
              <h2>
                <Link href={`/learn/${u.slug}`}>{u.canonicalLesson?.headline ?? u.title}</Link>
              </h2>
              <p className="sd-unit-card__q">{u.canonicalLesson?.real_machine ?? u.question}</p>
              <div className="sd-word-chips">
                {u.everydayWords.slice(0, 5).map((w) => (
                  <span key={w} className="sd-tag sd-tag--reading">
                    {w}
                  </span>
                ))}
              </div>
              <div className="sd-unit-card__foot">
                <span>
                  {layersRead > 0 ? "In progress" : "Start from scratch"}
                  {m?.rubricPick ? ` · Puzzle: ${m.rubricPick}` : ""}
                </span>
                <div style={{ display: "flex", gap: "0.75rem" }}>
                  <Link href={`/learn/${u.slug}`}>Read deep why essay →</Link>
                  <Link href={`/studio?workspace=${u.studioWorkspace}`}>Studio ↗</Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <BoundaryNote id="curriculum-boundary" variant="limit" title="Review gate & evidence boundary">
        All draft MML packets retain <code>draft_awaiting_meaning_review</code> and <code>claims_allowed: false</code> until human Meaning Review completes. Lab metrics are repeatable computer checks, not live-plant field proof.
      </BoundaryNote>
    </>
  );
}
