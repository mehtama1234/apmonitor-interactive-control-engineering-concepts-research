import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import { buildSearchIndex, loadCourseManifest } from "../lib/courseManifest";
import { SiteChrome } from "../components/SiteChrome";

const surfaces = [
  ["/workspaces#fleet", "Plant & Fleet Pulse", "Triage simulated fleet states, inspect read-only telemetry paths, and review prioritized alarms."],
  ["/workspaces#loop-doctor", "Loop Doctor", "Review historian evidence, competing explanations, excitation support, and cross-loop schematics."],
  ["/workspaces#safety", "Safety Shield", "Explore constraint-aware recommendations, CBF-QP intervention bands, and falsifier gauges in simulation."],
  ["/workspaces#economics", "Economic Twin", "Compare bounded dispatch choices against time-of-use prices and physical reserve floors."],
  ["/workspaces#drift", "Drift Guardian", "Compare operating regimes, detect unmodeled drift, and flag sample-support gaps."],
  ["/workspaces#research", "First Principles & Vault", "Browse the research catalog, inspect Site Case Vault audit logs, and run reliability memory queries."],
];

export default function Home() {
  const manifest = loadCourseManifest();
  const searchItems = buildSearchIndex(manifest);
  const featured = manifest.units.slice(0, 6);

  return (
    <SiteChrome active="home" searchItems={searchItems}>
      <OpeningBand
        kicker="CONTROL ENGINEERING · FIRST PRINCIPLES TO DECISION SUPPORT"
        title={
          <>
            Make the next control decision <em>easier to explain</em>.
          </>
        }
        dek="Sixteen illustrated first-principles units, sixteen deterministic Zero-GPU labs, and a read-only operator Studio — built to ask deep 'why' questions down to six physical limits."
        readFirstHref="#home-boundary"
        tag={<StatusTag kind="reading">Read-only decision support</StatusTag>}
      />

      <div className="hero-actions" style={{ margin: "1.25rem 0" }}>
        <Link className="sd-btn sd-btn--primary" href="/studio">
          Open Operator Studio ↗
        </Link>
        <Link className="sd-btn sd-btn--secondary" href="/learn">
          Read 16 Illustrated Course Units →
        </Link>
        <Link className="sd-btn sd-btn--secondary" href="/projects">
          Live Playground &amp; 16 Labs
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/whitepaper">
          SOTA Whitepaper
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/deck">
          14-Slide Keynote Deck
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/assessment">
          Mastery Exam
        </Link>
      </div>

      <div style={{ margin: "1.25rem 0" }}>
        <StatStrip
          label="Platform overview"
          items={[
            { label: "Illustrated 3-Layer Units", value: String(manifest.unitCount) },
            { label: "Deterministic Zero-GPU Labs", value: String(manifest.labCount) },
            { label: "Physical Fundamental Limits", value: String(manifest.limits.length) },
            { label: "Interactive Studio Workspaces", value: "6" },
          ]}
        />
      </div>

      <BoundaryNote id="home-boundary" variant="read" title="Read-only decision support boundary">
        Simulation changes demo scenarios only. Diagnosis analyzes submitted evidence. Control OS never writes setpoints or issues plant commands.
      </BoundaryNote>

      <section className="section" style={{ paddingInline: 0 }}>
        <div className="section-heading">
          <p className="eyebrow">PLAIN WORDS FIRST · DEEP WHY QUESTIONS</p>
          <h2>Start with six core control puzzles.</h2>
          <p>
            Every unit avoids jargon and buzzwords: start in everyday words, trace the 5-Rung Why-Ladder to a hard physical limit, test yourself on a transfer puzzle, and inspect the verified lab proof.
          </p>
        </div>
        <div className="sd-unit-grid">
          {featured.map((u) => (
            <article key={u.slug} className="sd-unit-card">
              <div className="sd-unit-card__head">
                <small>
                  UNIT {String(u.order).padStart(2, "0")} · {u.whyLadder.fundamental_limit.replaceAll("_", " ").toUpperCase()}
                </small>
                <StatusTag kind="reading">3-Layer MML</StatusTag>
              </div>
              <h3>
                <Link href={`/learn/${u.slug}`}>{u.lab?.topic ?? u.title}</Link>
              </h3>
              <p className="sd-unit-card__q">{u.question}</p>
              <div className="sd-unit-card__foot">
                <Link href={`/learn/${u.slug}`}>Read &amp; test puzzle →</Link>
                <Link href={`/studio?workspace=${u.studioWorkspace}`}>Studio ↗</Link>
              </div>
            </article>
          ))}
        </div>
        <p className="section-link">
          <Link href="/learn">Browse all {manifest.unitCount} illustrated course units →</Link>
        </p>
      </section>

      <section className="section" style={{ paddingInline: 0 }}>
        <div className="section-heading">
          <p className="eyebrow">ONE INVESTIGATION, CONNECTED</p>
          <h2>From a signal that looks wrong to a documented next step.</h2>
          <p>Keep the evidence, the causal mechanism, and the limits of the analysis visible together.</p>
        </div>
        <div className="path-grid">
          <article>
            <b>01 · Observe</b>
            <h3>Bring the operating context</h3>
            <p>Review recorded lab scenarios, fleet summaries, or locally loaded historian evidence.</p>
          </article>
          <article>
            <b>02 · Explain</b>
            <h3>Test more than one cause</h3>
            <p>Compare loop interaction, operating regime, excitation support, and constraint behavior.</p>
          </article>
          <article>
            <b>03 · Decide</b>
            <h3>Leave a reviewable trail</h3>
            <p>Capture human checks, SHA-256 evidence references, and follow-up in the Plant Case workflow.</p>
          </article>
        </div>
      </section>

      <section className="section" style={{ paddingInline: 0 }}>
        <div className="section-heading">
          <p className="eyebrow">OPERATOR STUDIO WORKSPACES</p>
          <h2>One platform, six ways into the problem.</h2>
          <p>Each workspace is backed by the FastAPI kernel and deterministic offline TypeScript fallbacks.</p>
        </div>
        <div className="surface-grid">
          {surfaces.map(([href, title, copy], i) => (
            <Link className="surface-card" href={href} key={title}>
              <span>0{i + 1} / WORKSPACE</span>
              <h3>{title}</h3>
              <p>{copy}</p>
              <b>Explore →</b>
            </Link>
          ))}
        </div>
        <p className="section-link">
          <Link href="/workspaces">View all workspaces, boundaries &amp; research tools ↗</Link>
        </p>
      </section>
    </SiteChrome>
  );
}
