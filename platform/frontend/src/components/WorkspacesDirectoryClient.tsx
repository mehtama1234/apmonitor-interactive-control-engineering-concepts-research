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
    kind: "Fleet triage",
    body: "Triage simulated fleet diagnosis summaries, run read-only historian dropzone batch triage with SHA-256 pinning, trace telemetry health via NetworkPath, and acknowledge/shelve prioritized alarms.",
    input: "Synthetic fleet demo, lab replay, or read-only CSV dropzone tags",
    analysis: "Fleet LPM classification · Batch dropzone triage · Signal Desk AlarmList & NetworkPath",
    catches: "Saturated valves, stiction hunting, manual-mode loops, and low-excitation holds across a site.",
    limits: "Demo fleet is not a live plant connection; connector ingestion is strictly read-only.",
    learnHref: "/learn/practical-pid-anti-windup",
  },
  {
    id: "loop-doctor",
    n: "02",
    layer: "layer-a",
    layerLabel: "Layer A & B · Diagnosis",
    name: "Loop Doctor",
    kind: "Evidence review",
    body: "Review historian CSVs with SHA-256 pinning, run LPM & excitation support checks, inspect RGA pairing, trace cross-loop lead-lag via ProcessSchematic, simulate counterfactual feedforward + CBF-QP remediation, and manage Plant Cases.",
    input: "Mapped PV, SP, OP, and multi-loop unit CSV exports",
    analysis: "LPM · Excitation Support · RGA · Cross-Loop · Counterfactual · Plant Case Bundles",
    catches: "Closed-loop confounding, upstream disturbance cascades, negative-RGA pairing, and unverified tuning guesses.",
    limits: "Association and classification do not establish causal direction without physical verification.",
    learnHref: "/learn/multivariable-coupling-plantwide-control",
  },
  {
    id: "safety",
    n: "03",
    layer: "layer-c",
    layerLabel: "Layer C · Safety Shield",
    name: "Safety Shield",
    kind: "Constraint simulation",
    body: "Stress-test Layer C CBF-QP safety ceilings and external-reset anti-windup against surge scenarios with synchronized crosshair trend inspection, CBF intervention bands, and FalsifierGauge margin meters.",
    input: "Pressure/temperature surge CSV or synthetic scenario frames + safety ceiling & alpha",
    analysis: "CBF-QP Safety Audit · External-Reset Anti-Windup · FalsifierGauge",
    catches: "Idle override integrator windup, delayed safety handoffs, and safety ceiling violations.",
    limits: "A bounded engineering simulation, never a certified Safety Instrumented System (SIS).",
    learnHref: "/learn/override-constraint-safety-control",
  },
  {
    id: "economics",
    n: "04",
    layer: "layer-b",
    layerLabel: "Layer B · Economic Twin",
    name: "Economic Twin",
    kind: "Scenario comparison",
    body: "Compare profit-only arbitrage against Layer C reserve-shielded dispatch over 24-hour time-of-use tariffs with synchronized SOC crosshair trends and contingency trip markers.",
    input: "24h tariff CSV + reserve floor, ramp bounds, and contingency draw",
    analysis: "Economic MPC Dispatch · Reserve-Floor Survival Audit",
    catches: "Economic objectives that silently drain emergency reserves before a sudden contingency trip.",
    limits: "Illustrative scenarios support engineering review; they never authorize market dispatch.",
    learnHref: "/learn/grid-energy-storage-dispatch-control",
  },
  {
    id: "drift",
    n: "05",
    layer: "layer-a",
    layerLabel: "Layer A · Drift Guardian",
    name: "Drift Guardian",
    kind: "Regime comparison",
    body: "Compare baseline and current operating windows to detect mean/variance regime shifts, virtual-metrology drift after wet cleans, and sample-support comparability gaps.",
    input: "Aligned baseline and current PV/SP series",
    analysis: "Regime-Drift Diagnosis · Sample-Support Comparability Gate",
    catches: "Unmodeled plant drift, post-maintenance virtual-sensor bias, and non-comparable before/after claims.",
    limits: "A detected regime shift is a prompt for investigation, not a root-cause proof.",
    learnHref: "/learn/semiconductor-virtual-metrology-r2r",
  },
  {
    id: "research",
    n: "06",
    layer: "layer-d",
    layerLabel: "Layer D · Vault & Memory",
    name: "First Principles & Site Case Vault",
    kind: "Governance & memory",
    body: "Query local or Site Case Vault reliability memory (with counterexamples kept visible and low-support abstention), push signed Plant Cases, inspect Vault audit logs, and perform auditable case withdrawals.",
    input: "Verified Plant Casebooks, Bearer RBAC tokens, and pinned research cards",
    analysis: "Reliability Memory · SQLite RBAC Vault · SIEM Audit Log · Auditable Withdrawal",
    catches: "Selection bias from hiding counterexamples, silent bundle tampering, and unreviewed claims.",
    limits: "Research findings and historical memory do not constitute site approval.",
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
        kicker="WORKSPACE DIRECTORY · SIX SPECIALIZED ENGINEERING SURFACES"
        title="Start with the question you need to answer."
        dek="Each workspace opens a live route in Control OS Studio with FastAPI execution and parity-tested offline TypeScript fallbacks — plus explicit inputs, failure modes caught, and authority boundaries."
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
