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
        kicker="FIRST-PRINCIPLES CURRICULUM · 3-LAYER MML & DEEP SURVEYS"
        title={
          <>
            Sixteen control engineering units, from <em>everyday words</em> to deterministic labs.
          </>
        }
        dek="Every unit opens in plain language, climbs the 5-Rung Why-Ladder to one of the 6 fundamental limits, tests transfer in an unfamiliar setting, and pins a Zero-GPU Python verification lab."
        readFirstHref="#curriculum-boundary"
      />

      <div style={{ margin: "1.25rem 0" }}>
        <StatStrip
          label="Curriculum summary"
          items={[
            { label: "Deep surveys & MML units", value: String(units.length) },
            { label: "Deterministic Python labs", value: String(labCount) },
            { label: "Fundamental limits covered", value: String(limits.length) },
            { label: "Your units explored (2+ layers)", value: `${completedCount}/${units.length}` },
          ]}
        />
      </div>

      <div className="sd-filter-row" role="group" aria-label="Filter units by fundamental limit">
        <button
          type="button"
          className={`sd-btn sd-btn--sm ${limitFilter === "" ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => setLimitFilter("")}
        >
          All limits ({units.length})
        </button>
        {limits.map((lim) => (
          <button
            type="button"
            key={lim}
            className={`sd-btn sd-btn--sm ${limitFilter === lim ? "sd-btn--primary" : "sd-btn--secondary"}`}
            onClick={() => setLimitFilter(lim)}
          >
            {lim.replaceAll("_", " ")} ({units.filter((u) => u.whyLadder.fundamental_limit === lim).length})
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
                  UNIT {String(u.order).padStart(2, "0")} · {u.whyLadder.fundamental_limit.replaceAll("_", " ").toUpperCase()}
                </small>
                <StatusTag kind={u.claimsAllowed ? "public" : "reading"}>
                  {u.claimsAllowed ? "Verified" : "Draft review"}
                </StatusTag>
              </div>
              <h2>
                <Link href={`/learn/${u.slug}`}>{u.lab?.topic ?? u.title}</Link>
              </h2>
              <p className="sd-unit-card__q">{u.question}</p>
              <div className="sd-word-chips">
                {u.everydayWords.slice(0, 5).map((w) => (
                  <span key={w} className="sd-tag sd-tag--reading">
                    {w}
                  </span>
                ))}
              </div>
              <div className="sd-unit-card__foot">
                <span>
                  {layersRead > 0 ? `${layersRead}/3 layers read` : "Unread"}
                  {m?.rubricPick ? ` · Puzzle: ${m.rubricPick}` : ""}
                </span>
                <div style={{ display: "flex", gap: "0.75rem" }}>
                  <Link href={`/learn/${u.slug}`}>Read unit →</Link>
                  <Link href={`/studio?workspace=${u.studioWorkspace}`}>Studio ↗</Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <BoundaryNote id="curriculum-boundary" variant="limit" title="Review gate & evidence boundary">
        All draft MML packets retain <code>draft_awaiting_meaning_review</code> and <code>claims_allowed: false</code> until human Meaning Review completes. Lab metrics are deterministic simulation checks, not field efficacy proof.
      </BoundaryNote>
    </>
  );
}
