"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { BoundaryNote, OpeningBand, StatusTag } from "@mehtama1234/signal-desk-ui";

type WorkspaceSpec = {
  id: string;
  n: string;
  layer: "fleet" | "layer-a" | "layer-b" | "layer-c" | "layer-d";
  layerLabel: string;
  name: string;
  kind: string;
  body: string;
  input: string;
  analysis: string;
  catches: string;
  limits: string;
  learnHref: string;
};

const ITEMS: WorkspaceSpec[] = [
  {
    id: "fleet",
    n: "01",
    layer: "fleet",
    layerLabel: "Fleet & Ingest",
    name: "Plant & Fleet Pulse",
    kind: "Fleet overview",
    body: "Scan simulated plant units, run read-only batch checks on uploaded CSV files with SHA-256 fingerprints, trace data health, and review prioritized alerts.",
    input: "Simulated plant fleet, lab replay, or read-only CSV file folders",
    analysis: "Fleet health scan · Batch file checks · Live alert list and data path view",
    catches: "Valves stuck at 0% or 100%, sticking-valve swings, loops switched to manual, and quiet records with no test moves.",
    limits: "The demo fleet is simulated, not a live plant; all file and server connectors are strictly read-only.",
    learnHref: "/learn/practical-pid-anti-windup",
  },
  {
    id: "loop-doctor",
    n: "02",
    layer: "layer-a",
    layerLabel: "Layer A & B · Diagnosis",
    name: "Loop Doctor",
    kind: "Evidence review",
    body: "Inspect plant CSV files with SHA-256 fingerprints, verify independent valve movement, check valve-to-sensor pairing, trace connected units, test safe fix ideas, and save Plant Cases.",
    input: "Measured value, target, valve command, and multi-unit CSV exports",
    analysis: "Fault scan · Test-move check · Valve pairing · Cross-unit timing · Safe fix preview · Plant Cases",
    catches: "Quiet logs that hide true plant direction, upstream shocks spreading across units, backwards valve pairing, and blind retuning guesses.",
    limits: "Patterns in past records never prove physical cause by themselves without a field inspection.",
    learnHref: "/learn/multivariable-coupling-plantwide-control",
  },
  {
    id: "safety",
    n: "03",
    layer: "layer-c",
    layerLabel: "Layer C · Safety Shield",
    name: "Safety Shield",
    kind: "Safety wall simulation",
    body: "Test hard safety ceilings and idle-backup valve tracking against pressure or heat surges, with synced trend charts and safety-margin gauges.",
    input: "Pressure or temperature surge CSV or simulated upset + safety ceiling",
    analysis: "Safety ceiling check · Idle-backup valve tracking · Safety-margin gauge",
    catches: "Hidden memory piling up inside an idle safety controller, slow emergency handoffs, and safety ceiling breaches.",
    limits: "A read-only engineering simulation, never a certified plant emergency shutdown system.",
    learnHref: "/learn/override-constraint-safety-control",
  },
  {
    id: "economics",
    n: "04",
    layer: "layer-b",
    layerLabel: "Layer B · Economic Twin",
    name: "Economic Twin",
    kind: "Price vs reserve comparison",
    body: "Compare profit-only selling against reserve-protected planning across 24-hour electricity prices, showing battery charge and sudden generator-outage survival.",
    input: "24-hour power price CSV + locked reserve floor, ramp limits, and outage size",
    analysis: "Hourly price planning · Emergency reserve survival check",
    catches: "Short-term profit rules that drain emergency energy reserves right before a sudden power outage.",
    limits: "Illustrative scenarios support human review; they never dispatch real grid or market bids.",
    learnHref: "/learn/grid-energy-storage-dispatch-control",
  },
  {
    id: "drift",
    n: "05",
    layer: "layer-a",
    layerLabel: "Layer A · Drift Guardian",
    name: "Drift Guardian",
    kind: "Before/after comparison",
    body: "Compare past and present operating windows to spot slow drift, detect software-estimate errors after chamber cleaning, and flag unfair before/after comparisons.",
    input: "Aligned baseline and current measured/target data",
    analysis: "Operating drift check · Fair before/after comparison gate",
    catches: "Slow equipment wear, unchecked software estimates after maintenance cleans, and mismatched before/after claims.",
    limits: "Spotting a shift prompts a physical check; it is not proof of a single root cause.",
    learnHref: "/learn/semiconductor-virtual-metrology-r2r",
  },
  {
    id: "research",
    n: "06",
    layer: "layer-d",
    layerLabel: "Layer D · Vault & Memory",
    name: "First Principles & Site Case Vault",
    kind: "Case archive & memory",
    body: "Search saved site cases (keeping contradicting cases visible and abstaining when evidence is thin), save signed Plant Cases, inspect audit logs, and withdraw old records cleanly.",
    input: "Verified Plant Case files, signed site tokens, and evidence-pinned course cards",
    analysis: "Case memory search · Signed SQLite Vault · Structured audit log · Auditable withdrawal",
    catches: "Cherry-picking past wins by hiding counterexamples, silent file edits, and unreviewed claims.",
    limits: "Past cases and course lessons never replace formal site engineering approval.",
    learnHref: "/atlas",
  },
];

export function WorkspacesDirectoryClient() {
  const [layerFilter, setLayerFilter] = useState<string>("");
  const visible = useMemo(
    () => (layerFilter ? ITEMS.filter((x) => x.layer === layerFilter) : ITEMS),
    [layerFilter],
  );

  return (
    <>
      <OpeningBand
        kicker="WORKSPACE DIRECTORY · SIX READ-ONLY INVESTIGATION TOOLS"
        title="Start with the question you need to answer."
        dek="Each workspace opens inside Control OS Studio with identical physics checks on the server and offline in your browser — with clear inputs, caught failures, and strict read-only limits."
        readFirstHref="#workspaces-boundary"
      />

      <div className="sd-filter-row" role="group" aria-label="Filter workspaces by layer">
        <button
          type="button"
          className={`sd-btn sd-btn--sm ${layerFilter === "" ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => setLayerFilter("")}
        >
          All 6 Workspaces
        </button>
        <button
          type="button"
          className={`sd-btn sd-btn--sm ${layerFilter === "fleet" ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => setLayerFilter("fleet")}
        >
          Fleet &amp; Ingest
        </button>
        <button
          type="button"
          className={`sd-btn sd-btn--sm ${layerFilter === "layer-a" ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => setLayerFilter("layer-a")}
        >
          Layer A · Diagnosis &amp; Drift
        </button>
        <button
          type="button"
          className={`sd-btn sd-btn--sm ${layerFilter === "layer-b" ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => setLayerFilter("layer-b")}
        >
          Layer B · Economics
        </button>
        <button
          type="button"
          className={`sd-btn sd-btn--sm ${layerFilter === "layer-c" ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => setLayerFilter("layer-c")}
        >
          Layer C · Safety Shield
        </button>
        <button
          type="button"
          className={`sd-btn sd-btn--sm ${layerFilter === "layer-d" ? "sd-btn--primary" : "sd-btn--secondary"}`}
          onClick={() => setLayerFilter("layer-d")}
        >
          Layer D · Vault &amp; Memory
        </button>
      </div>

      <div className="sd-sota-list">
        {visible.map((x) => (
          <article id={x.id} className="sd-sota-card" key={x.id}>
            <div className="sd-unit-card__head">
              <small>
                {x.n} / {x.kind.toUpperCase()} · {x.layerLabel.toUpperCase()}
              </small>
              <StatusTag kind="reading">Read-only · API + Offline TS</StatusTag>
            </div>
            <h3>{x.name}</h3>
            <p>{x.body}</p>
            <div className="sd-lens-grid">
              <div className="sd-lens-cell">
                <small>INPUTS</small>
                <p>{x.input}</p>
              </div>
              <div className="sd-lens-cell">
                <small>CONNECTED ANALYSES</small>
                <p>{x.analysis}</p>
              </div>
              <div className="sd-lens-cell">
                <small>FAILURE MODES CAUGHT</small>
                <p>{x.catches}</p>
              </div>
              <div className="sd-lens-cell sd-lens-cell--gap">
                <small>AUTHORITY BOUNDARY</small>
                <p>{x.limits}</p>
              </div>
            </div>
            <div className="sd-project-actions" style={{ marginTop: "0.9rem", marginBottom: 0 }}>
              <Link className="sd-btn sd-btn--primary sd-btn--sm" href={`/studio?workspace=${x.id}`}>
                Open workspace ↗
              </Link>
              <Link className="sd-btn sd-btn--secondary sd-btn--sm" href={x.learnHref}>
                Related First-Principles Brief →
              </Link>
            </div>
          </article>
        ))}
      </div>

      <section className="panel" style={{ marginTop: "1.5rem" }}>
        <small>PROSPECTIVE EVALUATION ROUTES</small>
        <h2>Blinded &amp; sealed field-evaluation workflows</h2>
        <div className="sd-rubric-grid">
          <article className="sd-rubric-card">
            <small>SINGLE-LOOP SEALED WORKFLOW</small>
            <h3 style={{ margin: 0 }}>Historian Pilot</h3>
            <p style={{ margin: 0 }}>
              Single-review workflow for an unaided check on a saved Plant Case with SHA-256 source pinning.
            </p>
            <Link className="sd-btn sd-btn--secondary sd-btn--sm" href="/pilot">
              Open pilot ↗
            </Link>
          </article>
          <article className="sd-rubric-card">
            <small>PROSPECTIVE STUDY WORKFLOW</small>
            <h3 style={{ margin: 0 }}>Shadow Study</h3>
            <p style={{ margin: 0 }}>
              Paired blinded review workflow for prospective evaluation with registered bundles and tamper checks.
            </p>
            <Link className="sd-btn sd-btn--secondary sd-btn--sm" href="/study">
              Open shadow study ↗
            </Link>
          </article>
        </div>
      </section>

      <BoundaryNote id="workspaces-boundary" variant="read" title="Offline & online execution parity">
        Every diagnosis workspace displays whether a result was computed by the configured FastAPI backend or the parity-tested offline TypeScript kernel.
      </BoundaryNote>
    </>
  );
}
