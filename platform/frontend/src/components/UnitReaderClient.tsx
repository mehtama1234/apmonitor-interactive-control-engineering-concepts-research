"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import type { CourseUnit } from "../lib/courseManifest";

type MasteryState = {
  layersRead: number[];
  rubricPick?: "strong" | "partial" | "misconception";
};

const MASTERY_KEY = "control-os.mastery.v1";

function loadMastery(slug: string): MasteryState {
  if (typeof window === "undefined") return { layersRead: [1] };
  try {
    const all = JSON.parse(window.localStorage.getItem(MASTERY_KEY) || "{}");
    const entry = all[slug];
    if (entry && Array.isArray(entry.layersRead)) return entry;
  } catch {}
  return { layersRead: [1] };
}

function saveMastery(slug: string, next: MasteryState) {
  if (typeof window === "undefined") return;
  try {
    const all = JSON.parse(window.localStorage.getItem(MASTERY_KEY) || "{}");
    all[slug] = next;
    window.localStorage.setItem(MASTERY_KEY, JSON.stringify(all));
  } catch {}
}

export function UnitReaderClient({
  unit,
  prevUnit,
  nextUnit,
}: {
  unit: CourseUnit;
  prevUnit: { slug: string; title: string } | null;
  nextUnit: { slug: string; title: string } | null;
}) {
  const [layer, setLayer] = useState<1 | 2 | 3>(1);
  const [rung, setRung] = useState<number>(0);
  const [selectedWord, setSelectedWord] = useState<string>(unit.concepts[0]?.word ?? "");
  const [userPrediction, setUserPrediction] = useState("");
  const [revealRubric, setRevealRubric] = useState(false);
  const [mastery, setMastery] = useState<MasteryState>({ layersRead: [1] });

  useEffect(() => {
    setMastery(loadMastery(unit.slug));
  }, [unit.slug]);

  function selectLayer(next: 1 | 2 | 3) {
    setLayer(next);
    setMastery((prev) => {
      const layersRead = Array.from(new Set([...prev.layersRead, next])).sort();
      const updated = { ...prev, layersRead };
      saveMastery(unit.slug, updated);
      return updated;
    });
  }

  function recordRubric(pick: "strong" | "partial" | "misconception") {
    setMastery((prev) => {
      const updated = { ...prev, rubricPick: pick };
      saveMastery(unit.slug, updated);
      return updated;
    });
  }

  const ladderSteps = [
    { key: "1. What changed", text: unit.whyLadder.what_changed },
    { key: "2. Why it helps (causal mechanism)", text: unit.whyLadder.why_it_helps },
    { key: `3. Fundamental limit (${unit.whyLadder.fundamental_limit.replaceAll("_", " ")})`, text: unit.whyLadder.why_that_matters },
    { key: "4. Simple physical picture", text: unit.whyLadder.simple_picture },
    { key: "5. Disproof test (falsifier)", text: unit.whyLadder.disproof_test },
  ];

  const labStats = unit.lab
    ? Object.entries(unit.lab.metrics)
        .slice(0, 4)
        .map(([k, v]) => ({
          label: k.replaceAll("_", " "),
          value: typeof v === "number" ? String(Number(v.toFixed(3))) : String(v),
        }))
    : [];

  return (
    <article className="sd-unit-reader">
      <div className="sd-unit-breadcrumb">
        <Link href="/learn">← All {16} Course Units</Link>
        <span>
          Unit {String(unit.order).padStart(2, "0")} · {unit.whyLadder.fundamental_limit.replaceAll("_", " ")}
        </span>
      </div>

      <OpeningBand
        kicker={`UNIT ${String(unit.order).padStart(2, "0")} · ${unit.whyLadder.fundamental_limit.replaceAll("_", " ").toUpperCase()}`}
        title={unit.title}
        dek={unit.question}
        tag={
          <StatusTag kind={unit.claimsAllowed ? "public" : "reading"}>
            {unit.claimsAllowed ? "Verified brief" : "Draft · awaiting meaning review"}
          </StatusTag>
        }
        readFirstHref="#unit-boundary"
        doesNotEstablish={
          unit.evidence.what_proof_does_not_establish
            ? [unit.evidence.what_proof_does_not_establish]
            : undefined
        }
      />

      <div className="sd-layer-bar" role="tablist" aria-label="Explanation depth layers">
        <button
          type="button"
          role="tab"
          aria-selected={layer === 1}
          className={`sd-btn ${layer === 1 ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => selectLayer(1)}
        >
          Layer 1 · Everyday Words {mastery.layersRead.includes(1) ? "✓" : ""}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={layer === 2}
          className={`sd-btn ${layer === 2 ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => selectLayer(2)}
        >
          Layer 2 · Analogy &amp; Transfer Puzzle {mastery.layersRead.includes(2) ? "✓" : ""}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={layer === 3}
          className={`sd-btn ${layer === 3 ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => selectLayer(3)}
        >
          Layer 3 · Formal Terms, Survey &amp; Lab {mastery.layersRead.includes(3) ? "✓" : ""}
        </button>
        <Link className="sd-btn sd-btn--quiet" href={`/studio?workspace=${unit.studioWorkspace}`}>
          Open in Studio ↗
        </Link>
      </div>

      {layer === 1 && (
        <section className="panel">
          <small>LAYER 1 · EVERYDAY WORDS FIRST</small>
          <h2>Plain-language core answer</h2>
          <p className="sd-lead-copy">{unit.layer1PlainAnswer}</p>

          <h3>Declared everyday words</h3>
          <div className="sd-word-chips">
            {unit.concepts.map((c) => (
              <button
                type="button"
                key={c.word}
                className={`sd-tag ${selectedWord === c.word ? "sd-tag--proposal" : "sd-tag--reading"}`}
                onClick={() => setSelectedWord(c.word)}
              >
                {c.word}
              </button>
            ))}
          </div>
          {selectedWord && (
            <p className="sd-word-def">
              <strong>{selectedWord}:</strong>{" "}
              {unit.concepts.find((c) => c.word === selectedWord)?.meaning}
            </p>
          )}

          <h3>5-Rung Why-Ladder (down to the fundamental limit)</h3>
          <div className="sd-ladder-tabs">
            {ladderSteps.map((s, idx) => (
              <button
                type="button"
                key={s.key}
                className={`sd-btn sd-btn--sm ${rung === idx ? "sd-btn--primary" : "sd-btn--secondary"}`}
                onClick={() => setRung(idx)}
              >
                {s.key}
              </button>
            ))}
          </div>
          <div className="sd-ladder-card">
            <strong>{ladderSteps[rung].key}</strong>
            <p>{ladderSteps[rung].text}</p>
          </div>
        </section>
      )}

      {layer === 2 && (
        <section className="panel">
          <small>LAYER 2 · FAMILIAR ANALOGY &amp; UNFAMILIAR TRANSFER</small>
          <h2>Everyday picture &amp; where the analogy breaks</h2>
          <p>{unit.familiarSituation.example}</p>
          <BoundaryNote variant="limit" title="What this analogy does not preserve">
            {unit.familiarSituation.what_analogy_does_not_preserve}
          </BoundaryNote>

          <div style={{ marginTop: "1.25rem" }}>
            <small>ACTIVE TRANSFER PUZZLE</small>
            <h3>Test your mental model in a new setting</h3>
            <p>{unit.transfer.scenario}</p>
            <p>
              <strong>Prompt:</strong> {unit.transfer.question}
            </p>
            <textarea
              rows={3}
              value={userPrediction}
              onChange={(e) => setUserPrediction(e.target.value)}
              placeholder="Write your prediction before revealing the rubric…"
              style={{ width: "100%", padding: "10px", marginBottom: "0.75rem" }}
            />
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
              <button
                type="button"
                className="sd-btn sd-btn--primary sd-btn--sm"
                onClick={() => setRevealRubric((v) => !v)}
              >
                {revealRubric ? "Hide grading rubric" : "Check against rubric"}
              </button>
              {mastery.rubricPick && (
                <span className="sd-tag sd-tag--reading">Self-check: {mastery.rubricPick}</span>
              )}
            </div>
            {revealRubric && (
              <div className="sd-rubric-grid">
                <div className="sd-rubric-card">
                  <strong>Strong reasoning</strong>
                  <p>{unit.rubric.strong}</p>
                  <button type="button" className="sd-btn sd-btn--secondary sd-btn--sm" onClick={() => recordRubric("strong")}>
                    Matched strong
                  </button>
                </div>
                <div className="sd-rubric-card">
                  <strong>Partial reasoning</strong>
                  <p>{unit.rubric.partial}</p>
                  <button type="button" className="sd-btn sd-btn--secondary sd-btn--sm" onClick={() => recordRubric("partial")}>
                    Matched partial
                  </button>
                </div>
                <div className="sd-rubric-card">
                  <strong>Common misconception</strong>
                  <p>{unit.rubric.misconception}</p>
                  <button type="button" className="sd-btn sd-btn--secondary sd-btn--sm" onClick={() => recordRubric("misconception")}>
                    Caught misconception
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {layer === 3 && (
        <section className="panel">
          <small>LAYER 3 · FORMAL TERMS, EVIDENCE &amp; DEEP SURVEY</small>
          <h2>Anchored technical terms</h2>
          <dl className="sd-terms-list">
            {unit.preciseTerms.map((pt) => (
              <div key={pt.term} className="sd-term-row">
                <dt>{pt.term}</dt>
                <dd>{pt.plain_anchor}</dd>
              </div>
            ))}
          </dl>

          <h3>Mechanism &amp; challenge check</h3>
          <ol>
            {unit.mechanism.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
          <p className="sd-challenge-box">{unit.challenge}</p>

          {unit.lab && (
            <div style={{ marginTop: "1.25rem" }}>
              <small>DETERMINISTIC ZERO-GPU LAB PROOF · {unit.lab.lab_id}</small>
              <h3>{unit.lab.topic}</h3>
              <p>{unit.lab.takeaway}</p>
              {labStats.length > 0 && <StatStrip items={labStats} label="Verified lab metrics" />}
            </div>
          )}

          {unit.surveySections.length > 0 && (
            <div style={{ marginTop: "1.5rem" }}>
              <small>DEEP SURVEY WRITEUP · {unit.evidence.source}</small>
              <h2>Full research synthesis</h2>
              {unit.surveySections.map((sec, i) => (
                <details key={i} open={i < 2} className="sd-survey-section">
                  <summary>{sec.heading}</summary>
                  {sec.body.map((p, j) => (
                    <p key={j}>{p}</p>
                  ))}
                </details>
              ))}
            </div>
          )}

          <p className="sd-prov sd-prov--rule" style={{ marginTop: "1.25rem" }}>
            Source: <code>{unit.evidence.source}</code> · Scope: <code>{unit.evidence.inspection_scope}</code> ·
            SHA-256: <code>{unit.evidence.source_sha256.slice(0, 16)}</code>
          </p>
        </section>
      )}

      <BoundaryNote id="unit-boundary" variant="limit" title="Scope boundary & review gate">
        <p>{unit.boundary}</p>
        <p>
          Review status: <code>{unit.reviewStatus}</code> · <code>claims_allowed: {String(unit.claimsAllowed)}</code>
        </p>
      </BoundaryNote>

      <nav className="sd-unit-pager" aria-label="Unit pagination">
        {prevUnit ? (
          <Link className="sd-btn sd-btn--secondary" href={`/learn/${prevUnit.slug}`}>
            ← {prevUnit.title}
          </Link>
        ) : (
          <span />
        )}
        {nextUnit ? (
          <Link className="sd-btn sd-btn--primary" href={`/learn/${nextUnit.slug}`}>
            {nextUnit.title} →
          </Link>
        ) : (
          <Link className="sd-btn sd-btn--primary" href="/projects">
            Explore all 16 Labs →
          </Link>
        )}
      </nav>
    </article>
  );
}
