import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import { buildSearchIndex, loadCourseManifest } from "../lib/courseManifest";
import { SiteChrome } from "../components/SiteChrome";
import { ThreeStepLoopDiagram } from "../components/ConceptGraphics";

const surfaces = [
  ["/workspaces#fleet", "Plant & Fleet Pulse", "Scan simulated plant units, trace read-only data paths, and review prioritized alerts."],
  ["/workspaces#loop-doctor", "Loop Doctor", "Check recorded plant data, compare rival causes, verify independent valve moves, and trace connected units."],
  ["/workspaces#safety", "Safety Shield", "Test hard safety walls, idle-backup handoffs, and safety margin gauges inside a safe simulation."],
  ["/workspaces#economics", "Economic Twin", "Compare hourly electricity price savings against locked physical emergency reserves."],
  ["/workspaces#drift", "Drift Guardian", "Compare past and present operating windows to spot slow drift and missing measurements."],
  ["/workspaces#research", "First Principles & Vault", "Browse the plain-language course, inspect saved case audit logs, and search past plant cases."],
];

export default function Home() {
  const manifest = loadCourseManifest();
  const searchItems = buildSearchIndex(manifest);
  const featured = manifest.units.slice(0, 6);

  return (
    <SiteChrome active="home" searchItems={searchItems}>
      <OpeningBand
        kicker="CONTROL ENGINEERING"
        title={
          <>
            Make the next control decision <em>easier to explain</em>.
          </>
        }
        dek="Illustrated lessons in plain everyday words, live physics experiments, and a read-only operator Studio — tracing real machine failures down to six physical limits."
        readFirstHref="#home-boundary"
        tag={<StatusTag kind="reading">Read-only decision support</StatusTag>}
      />

      <div className="hero-actions" style={{ margin: "1.25rem 0" }}>
        <Link className="sd-btn sd-btn--primary" href="/studio">
          Open Operator Studio ↗
        </Link>
        <Link className="sd-btn sd-btn--secondary" href="/learn">
          Explore the Course →
        </Link>
        <Link className="sd-btn sd-btn--secondary" href="/projects">
          Live Physics Playground
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/whitepaper">
          Whitepaper
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/deck">
          Keynote Deck
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/strategy">
          Market &amp; Patents
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/assessment">
          Diagnostic Exam
        </Link>
      </div>

      <div style={{ margin: "1.25rem 0" }}>
        <StatStrip
          label="Measured physical improvements"
          items={[
            { label: "Valve-Wall Surge Cut", value: "−78.7%" },
            { label: "Early Shock Error Cut", value: "−95.0%" },
            { label: "Emergency Takeover", value: "12.5s → 0.3s" },
            { label: "Safe Furnace Feed Gain", value: "+35.0%" },
          ]}
        />
      </div>

      <BoundaryNote id="home-boundary" variant="read" title="Read-only decision support boundary">
        Simulation changes demo scenarios only. Diagnosis analyzes submitted plant records. Control OS never writes target settings or moves real plant valves.
      </BoundaryNote>

      <section className="section" style={{ paddingInline: 0 }}>
        <div className="section-heading">
          <p className="eyebrow">HOW REAL MACHINES BEHAVE</p>
          <h2>Why Do Automatic Machines Swing Wildly When You Push Harder?</h2>
          <p>
            Start from scratch in plain everyday words, trace why a machine breaks down to physical bedrock, and inspect the exact measured before-and-after proof.
          </p>
        </div>
        <div style={{ margin: "0 0 1.25rem" }}>
          <ThreeStepLoopDiagram />
        </div>
        <div className="sd-unit-grid">
          {featured.map((u) => (
            <article key={u.slug} className="sd-unit-card">
              <div className="sd-unit-card__head">
                <small>
                  {(u.canonicalLesson?.physical_limit ?? u.whyLadder.fundamental_limit.replaceAll("_", " ")).toUpperCase()}
                </small>
                <StatusTag kind="reading">First Principles</StatusTag>
              </div>
              <h3>
                <Link href={`/learn/${u.slug}`}>{u.canonicalLesson?.headline ?? u.title}</Link>
              </h3>
              <p className="sd-unit-card__q">{u.canonicalLesson?.real_machine ?? u.question}</p>
              <div className="sd-unit-card__foot">
                <Link href={`/learn/${u.slug}`}>Read deep why essay →</Link>
                <Link href={`/studio?workspace=${u.studioWorkspace}`}>Studio ↗</Link>
              </div>
            </article>
          ))}
        </div>
        <p className="section-link">
          <Link href="/learn">Explore every physical failure essay →</Link>
        </p>
      </section>

      <section className="section" style={{ paddingInline: 0 }}>
        <div className="section-heading">
          <p className="eyebrow">HOW AN INVESTIGATION WORKS</p>
          <h2>From a signal that looks wrong to a documented next step.</h2>
          <p>Keep the measured evidence, the physical cause, and the limits of the check visible together.</p>
        </div>
        <div className="path-grid">
          <article>
            <b>Observe</b>
            <h3>Bring the real plant record</h3>
            <p>Review recorded examples, fleet summaries, or locally loaded plant data files.</p>
          </article>
          <article>
            <b>Explain</b>
            <h3>Test more than one cause</h3>
            <p>Compare connected valves, changing operating conditions, test-move support, and hard physical stops.</p>
          </article>
          <article>
            <b>Decide</b>
            <h3>Leave a reviewable trail</h3>
            <p>Save human checks, file fingerprints, and follow-up outcomes inside a Plant Case record.</p>
          </article>
        </div>
      </section>

      <section className="section" style={{ paddingInline: 0 }}>
        <div className="section-heading">
          <p className="eyebrow">OPERATOR STUDIO</p>
          <h2>Every Plant Problem Shares One Evidence Trail — Never Blind Guessing.</h2>
          <p>Each workspace runs the exact same physics checks on the server and directly offline inside your browser.</p>
        </div>
        <div className="surface-grid">
          {surfaces.map(([href, title, copy]) => (
            <Link className="surface-card" href={href} key={title}>
              <span>READ-ONLY WORKSPACE</span>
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
