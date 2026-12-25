"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import { LabBenchmarkChart } from "./LabBenchmarkChart";
import { UnitIllustration } from "./UnitIllustration";
import { UnitIsometricIllustration } from "./UnitIsometricIllustration";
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

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith("**") && tok.endsWith("**")) {
      return <strong key={i}>{tok.slice(2, -2)}</strong>;
    }
    if (tok.startsWith("`") && tok.endsWith("`")) {
      return <code key={i}>{tok.slice(1, -1)}</code>;
    }
    return <span key={i}>{tok}</span>;
  });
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
  const [visualMode, setVisualMode] = useState<"iso" | "2d">("iso");
  const [selectedWord, setSelectedWord] = useState<string>(unit.concepts[0]?.word ?? "");
  const [showChallenge, setShowChallenge] = useState(false);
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
    { num: "01", label: "What changed", text: unit.whyLadder.what_changed },
    { num: "02", label: "Why it helps physically (direct cause and effect)", text: unit.whyLadder.why_it_helps },
    {
      num: "03",
      label: `Why that matters — Fundamental limit: ${unit.whyLadder.fundamental_limit.replaceAll("_", " ")}`,
      text: unit.whyLadder.why_that_matters,
    },
    { num: "04", label: "Simple everyday physical picture", text: unit.whyLadder.simple_picture },
    { num: "05", label: "Check that would prove this wrong", text: unit.whyLadder.disproof_test },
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
        <Link href="/learn">← All First-Principles Essays</Link>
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

      <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end", marginBottom: "0.45rem" }}>
        <button
          type="button"
          className={`sd-btn sd-btn--sm ${visualMode === "iso" ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => setVisualMode("iso")}
        >
          2.5D Isometric Plant
        </button>
        <button
          type="button"
          className={`sd-btn sd-btn--sm ${visualMode === "2d" ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => setVisualMode("2d")}
        >
          2D Limit Mechanism
        </button>
      </div>

      {visualMode === "iso" ? (
        <UnitIsometricIllustration
          slug={unit.slug}
          limit={unit.whyLadder.fundamental_limit}
          title={unit.lab?.topic ?? unit.title}
        />
      ) : (
        <UnitIllustration
          limit={unit.whyLadder.fundamental_limit}
          title={unit.lab?.topic ?? unit.title}
        />
      )}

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
          <small>FIRST-PRINCIPLES ESSAY · EVERYDAY WORDS FIRST</small>
          {unit.canonicalLesson ? (
            <>
              <h2>{unit.canonicalLesson.headline}</h2>
              <p style={{ marginTop: 0, color: "var(--muted)", fontSize: "0.92rem" }}>
                <strong>Real Machine:</strong> {unit.canonicalLesson.real_machine} ·{" "}
                <strong>Physical Limit:</strong> {unit.canonicalLesson.physical_limit} ·{" "}
                <strong>Canonical Source:</strong> <code>{unit.canonicalLesson.source_path}</code>
              </p>

              <div
                style={{
                  background: "var(--paper)",
                  border: "1px solid var(--rule)",
                  borderLeft: "4px solid var(--espresso)",
                  borderRadius: "8px",
                  padding: "1rem 1.15rem",
                  marginBottom: "1.25rem",
                }}
              >
                <small style={{ color: "var(--espresso)", fontWeight: 700 }}>
                  START FROM SCRATCH · WHAT IS PHYSICALLY INSIDE THIS MACHINE
                </small>
                {unit.canonicalLesson.start_from_scratch.split(/\n\n+/).map((para, i) => (
                  <p key={i} style={{ marginTop: i === 0 ? "0.45rem" : "0.65rem", marginBottom: 0 }}>
                    {renderInlineMarkdown(para)}
                  </p>
                ))}
              </div>

              <h3>Five Deep &ldquo;Why?&rdquo; Questions From Physical First Principles</h3>
              <ol className="sd-why-spine">
                {unit.canonicalLesson.why_chain.map((step, idx) => (
                  <li key={step.question} className="sd-why-rung">
                    <span className="sd-why-rung__num">{String(idx + 1).padStart(2, "0")}</span>
                    <div>
                      <strong>{step.question}</strong>
                      {step.answer.split(/\n\n+/).map((para, pIdx) => (
                        <p key={pIdx} style={{ marginTop: pIdx === 0 ? "0.35rem" : "0.55rem", marginBottom: 0 }}>
                          {renderInlineMarkdown(para)}
                        </p>
                      ))}
                    </div>
                  </li>
                ))}
              </ol>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                  gap: "0.9rem",
                  marginTop: "1.1rem",
                  marginBottom: "1.25rem",
                }}
              >
                <div
                  style={{
                    background: "var(--paper)",
                    border: "1px solid var(--rule)",
                    borderTop: "3px solid var(--rust)",
                    borderRadius: "8px",
                    padding: "0.95rem 1.1rem",
                  }}
                >
                  <small style={{ color: "var(--rust)", fontWeight: 700 }}>MEASURED BEFORE-AND-AFTER PROOF</small>
                  <ul style={{ margin: "0.5rem 0 0 1.1rem", padding: 0 }}>
                    {unit.canonicalLesson.measured_proof
                      .split("\n")
                      .map((l) => l.trim())
                      .filter((l) => l.startsWith("- "))
                      .map((bullet, bIdx) => (
                        <li key={bIdx} style={{ marginBottom: "0.4rem" }}>
                          {renderInlineMarkdown(bullet.slice(2))}
                        </li>
                      ))}
                  </ul>
                </div>

                <div
                  style={{
                    background: "var(--paper)",
                    border: "1px solid var(--rule)",
                    borderTop: "3px solid var(--espresso)",
                    borderRadius: "8px",
                    padding: "0.95rem 1.1rem",
                  }}
                >
                  <small style={{ color: "var(--espresso)", fontWeight: 700 }}>
                    WHAT EXACT OBSERVATION WOULD PROVE THIS WRONG?
                  </small>
                  <p style={{ marginTop: "0.5rem", marginBottom: 0 }}>
                    {renderInlineMarkdown(unit.canonicalLesson.disproof_test)}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              <h2>Plain-language core answer</h2>
              <p className="sd-lead-copy">{unit.layer1PlainAnswer}</p>
              <h3>5-Rung Why-Ladder (keep asking &ldquo;why&rdquo; until you hit a physical limit)</h3>
              <ol className="sd-why-spine">
                {ladderSteps.map((s) => (
                  <li key={s.num} className="sd-why-rung">
                    <span className="sd-why-rung__num">{s.num}</span>
                    <div>
                      <strong>{s.label}</strong>
                      <p>{s.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}

          <h3>Declared everyday words (click to inspect)</h3>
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

          <div className="sd-challenge-box" style={{ marginTop: "1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
              <strong>Deep &ldquo;Why&rdquo; Stress-Test: Challenge this explanation</strong>
              <button
                type="button"
                className="sd-btn sd-btn--secondary sd-btn--sm"
                onClick={() => setShowChallenge((v) => !v)}
              >
                {showChallenge ? "Hide objection & check" : "Reveal objection & check"}
              </button>
            </div>
            {showChallenge && <p style={{ marginTop: "0.65rem", marginBottom: 0 }}>{unit.challenge}</p>}
          </div>
        </section>
      )}

      {layer === 2 && (
        <section className="panel">
          <small>LAYER 2 · FAMILIAR ANALOGY &amp; UNFAMILIAR TRANSFER</small>
          <h2>Everyday picture &amp; where the analogy breaks</h2>
          <div className="sd-rubric-grid" style={{ marginBottom: "1rem" }}>
            <div className="sd-rubric-card">
              <small>FAMILIAR SITUATION</small>
              <p style={{ margin: 0 }}>{unit.familiarSituation.example}</p>
            </div>
            <div className="sd-rubric-card" style={{ borderLeft: "3px solid var(--rust)" }}>
              <small>WHAT THE ANALOGY DOES NOT PRESERVE</small>
              <p style={{ margin: 0 }}>{unit.familiarSituation.what_analogy_does_not_preserve}</p>
            </div>
          </div>

          <div style={{ marginTop: "1.25rem" }}>
            <small>ACTIVE TRANSFER PUZZLE</small>
            <h3>Test your mental model in a completely different setting</h3>
            <p>{unit.transfer.scenario}</p>
            <p>
              <strong>Deep Why Prompt:</strong> {unit.transfer.question}
            </p>
            <textarea
              rows={3}
              value={userPrediction}
              onChange={(e) => setUserPrediction(e.target.value)}
              placeholder="Write your prediction in plain words before revealing the rubric…"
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
          <small>LAYER 3 · FORMAL TERMS, EVIDENCE &amp; DETAILED RESEARCH WRITEUP</small>
          <h2>Anchored technical terms</h2>
          <dl className="sd-terms-list">
            {unit.preciseTerms.map((pt) => (
              <div key={pt.term} className="sd-term-row">
                <dt>{pt.term}</dt>
                <dd>{pt.plain_anchor}</dd>
              </div>
            ))}
          </dl>

          <h3>Step-by-step physical chain of cause and effect</h3>
          <ol>
            {unit.mechanism.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
          {unit.relationships.length > 0 && (
            <>
              <h3>Key physical relationships</h3>
              <ul>
                {unit.relationships.map((rel, i) => (
                  <li key={i}>{rel}</li>
                ))}
              </ul>
            </>
          )}
          <p className="sd-challenge-box">{unit.challenge}</p>

          {unit.lab && (
            <div style={{ marginTop: "1.25rem" }}>
              <small>REPEATABLE LAPTOP SIMULATION PROOF · {unit.lab.lab_id}</small>
              <h3>{unit.lab.topic}</h3>
              <p>{unit.lab.takeaway}</p>
              {labStats.length > 0 && <StatStrip items={labStats} label="Verified lab metrics" />}
              <div style={{ marginTop: "0.85rem" }}>
                <LabBenchmarkChart
                  title={unit.lab.topic}
                  metrics={unit.lab.metrics}
                  takeaway={unit.lab.takeaway}
                />
              </div>
            </div>
          )}

          {unit.threeLens && (unit.threeLens.academia || unit.threeLens.gapDiagnosis) && (
            <div style={{ marginTop: "1.5rem" }}>
              <small>THREE-LENS SOTA TRIANGULATION · ACADEMIA · INDUSTRIAL LAB · INDUSTRY</small>
              <h2>Where theory, lab recipes, and plant reality diverge</h2>
              <div className="sd-lens-grid">
                {unit.threeLens.academia && (
                  <div className="sd-lens-cell">
                    <small>ACADEMIA SIGNAL</small>
                    <p>{unit.threeLens.academia}</p>
                  </div>
                )}
                {unit.threeLens.industrialLab && (
                  <div className="sd-lens-cell">
                    <small>INDUSTRIAL LAB SIGNAL</small>
                    <p>{unit.threeLens.industrialLab}</p>
                  </div>
                )}
                {unit.threeLens.industry && (
                  <div className="sd-lens-cell">
                    <small>INDUSTRY PRODUCTION REALITY</small>
                    <p>{unit.threeLens.industry}</p>
                  </div>
                )}
                {unit.threeLens.gapDiagnosis && (
                  <div className="sd-lens-cell sd-lens-cell--gap">
                    <small>GAP DIAGNOSIS</small>
                    <p>{unit.threeLens.gapDiagnosis}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {unit.surveySections.length > 0 && (
            <div style={{ marginTop: "1.5rem" }}>
              <small>DEEP SURVEY WRITEUP · {unit.evidence.source}</small>
              <h2>Full research synthesis</h2>
              {unit.surveySections.map((sec, i) => (
                <details key={i} open={i < 3} className="sd-survey-section">
                  <summary>{sec.heading}</summary>
                  {sec.body.map((p, j) =>
                    p.startsWith("- ") ? (
                      <ul key={j} className="sd-survey-list">
                        {p.split(/\s+-\s+/).map((item, k) => (
                          <li key={k}>{renderInlineMarkdown(item.replace(/^-\s+/, ""))}</li>
                        ))}
                      </ul>
                    ) : (
                      <p key={j}>{renderInlineMarkdown(p)}</p>
                    ),
                  )}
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
            Explore Live Physics Simulations →
          </Link>
        )}
      </nav>
    </article>
  );
}
