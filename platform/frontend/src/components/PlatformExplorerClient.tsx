"use client";
import { useState } from "react";
import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import { NetworkPath } from "@mehtama1234/signal-desk-ui/industrial";

const LAYERS = [
  {
    id: "layer-a",
    code: "LAYER A",
    name: "Identification, Excitation & Regime Drift",
    limit: "sample_support & information",
    summary:
      "Verifies whether historian data actually contains enough independent excitation before anyone fits a model or retunes a loop, and flags regime shifts or virtual-metrology drift.",
    endpoints: ["/api/v1/diagnose/lpm", "/api/v1/diagnose/excitation", "/api/v1/diagnose/drift"],
    tsKernel: "processCharacterization.ts · driftGuardian.ts",
    catches: "Closed-loop confounding, silent sensor drift, unexcited modes, and non-comparable operating regimes.",
    workspace: "/studio?workspace=drift",
  },
  {
    id: "layer-b",
    code: "LAYER B",
    name: "Multivariable Coupling & Economic Dispatch",
    limit: "waiting_or_movement & incentive_or_proxy_gap",
    summary:
      "Attributes cross-loop lead-lag propagation, evaluates RGA pairing stability, and compares economic arbitrage proposals against hard physical reserve and ramp constraints.",
    endpoints: ["/api/v1/diagnose/rga", "/api/v1/diagnose/cross-loop", "/api/v1/diagnose/economic"],
    tsKernel: "multiLoop.ts · economicDispatch.ts",
    catches: "Negative-RGA pairing instability, recycle snowball surges, and profit-only dispatch draining emergency reserves.",
    workspace: "/studio?workspace=economics",
  },
  {
    id: "layer-c",
    code: "LAYER C",
    name: "CBF-QP Safety Shield & Anti-Windup Guard",
    limit: "boundary_constraint & feedback_or_delay",
    summary:
      "Simulates Control Barrier Function (CBF-QP) safety ceilings, external-reset anti-windup handoffs, and feedforward disturbance rejection before any recommendation reaches a review.",
    endpoints: ["/api/v1/diagnose/safety", "/api/v1/diagnose/counterfactual"],
    tsKernel: "safetyAudit.ts · multiLoop.ts",
    catches: "Actuator saturation windup, idle override handoff lag, and delayed safety-ceiling excursions.",
    workspace: "/studio?workspace=safety",
  },
  {
    id: "layer-d",
    code: "LAYER D",
    name: "Site Case Vault, RBAC & Governed Reliability Memory",
    limit: "human accountability & provenance",
    summary:
      "Persists SHA-256-sealed Plant Cases in an append-only SQLite Vault with HMAC RBAC tokens, auditable case withdrawal, SIEM JSON audit logging, and abstention-aware reliability memory.",
    endpoints: ["/api/v1/cases", "/api/v1/cases/{id}/withdraw", "/api/v1/cases/{id}/audit", "/api/v1/ingest/dropzone-triage"],
    tsKernel: "plantCase.ts · plantCasebook.ts · reliabilityMemory.ts · caseVaultClient.ts",
    catches: "Silent case tampering, unattributed edits, confirmation bias (hides counterexamples), and low-support memory guesses.",
    workspace: "/studio?workspace=research",
  },
];

const VERTICALS = [
  { name: "Oil, Gas & Refining", slug: "oil-gas-refining-petrochemical-control", limit: "waiting_or_movement", focus: "Distillation coupling, fired-heater constraints, recycle snowball" },
  { name: "Mining & Metals", slug: "mining-metals-sparse-assay-control", limit: "information", focus: "Sparse lab assays, grinding circuit dead-time, ore hardness drift" },
  { name: "Semiconductor Fabs", slug: "semiconductor-virtual-metrology-r2r", limit: "sample_support", focus: "Virtual metrology drift, EWMA run-to-run gating after wet cleans" },
  { name: "Grid & Energy Storage", slug: "grid-energy-storage-dispatch-control", limit: "incentive_or_proxy_gap", focus: "TOU arbitrage vs Layer C reserve floor under contingency trips" },
  { name: "Nuclear & Fusion", slug: "nuclear-fusion-protection-plasma-control", limit: "boundary_constraint", focus: "Hard trip walls, fast disruption boundaries, zero-violation envelopes" },
  { name: "Biomedical & Human", slug: "biological-human-sparse-safety-control", limit: "feedback_or_delay", focus: "Sparse glucose/physiological sensing, asymmetric hypoglycemia risk" },
  { name: "Robotics & Motion", slug: "motion-robotics-contact-allocation", limit: "boundary_constraint", focus: "Actuator torque allocation, contact switches, high-bandwidth limits" },
  { name: "Exothermic Reactors", slug: "exothermic-runaway-nonlinear-stabilization", limit: "boundary_constraint", focus: "Thermal runaway bifurcation, cooling saturation, nonlinear gain jumps" },
];

export function PlatformExplorerClient() {
  const [activeLayer, setActiveLayer] = useState(LAYERS[0].id);
  const current = LAYERS.find((l) => l.id === activeLayer) ?? LAYERS[0];

  return (
    <>
      <OpeningBand
        kicker="CONTROL OS ARCHITECTURE · EVIDENCE TO DECISION"
        title="An evidence-to-action workflow, with the boundaries in view."
        dek="Control OS unites read-only historian ingestion, parity-tested FastAPI + offline TypeScript physics kernels, a 4-layer control safety architecture, and a cryptographically sealed Site Case Vault."
        readFirstHref="#platform-boundary"
        tag={<StatusTag kind="reading">Read-only · Zero plant write paths</StatusTag>}
      />

      <div className="hero-actions" style={{ margin: "1.25rem 0" }}>
        <Link className="sd-btn sd-btn--primary" href="/studio">
          Open Operator Studio ↗
        </Link>
        <Link className="sd-btn sd-btn--secondary" href="/workspaces">
          Explore 6 Workspaces →
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/trust">
          Review Trust &amp; RBAC Boundaries
        </Link>
      </div>

      <div style={{ margin: "1.25rem 0" }}>
        <StatStrip
          label="Platform architectural metrics"
          items={[
            { label: "Control OS Stack Layers", value: "4" },
            { label: "Python ↔ TypeScript Parity Kernels", value: "8/8" },
            { label: "Industrial Verticals Modeled", value: "8" },
            { label: "Automated Verification Tests", value: "662+" },
          ]}
        />
      </div>

      <section className="panel">
        <small>END-TO-END READ-ONLY SIGNAL FLOW</small>
        <h2>From raw historian telemetry to cryptographically sealed human sign-off</h2>
        <NetworkPath
          title="Control OS platform telemetry, diagnosis, and governance architecture"
          columns={["Plant Historian (RO)", "Control OS Kernel", "Site Case Vault", "Human Review"]}
          nodes={[
            { id: "DROPZONE", kind: "CSV / PI Web API", column: 0 },
            { id: "PARITY", kind: "FastAPI + Browser TS", column: 1 },
            { id: "SQLITE", kind: "RBAC + SIEM Audit", column: 2 },
            { id: "OPERATOR", kind: "Studio / Pilot / Study", column: 3 },
          ]}
          links={[
            { from: "DROPZONE", to: "PARITY", state: "up", delay: "SHA-256 pinned" },
            { from: "PARITY", to: "SQLITE", state: "up", delay: "append-only" },
            { from: "SQLITE", to: "OPERATOR", state: "up", delay: "read-only" },
          ]}
          initial="DROPZONE"
        />
      </section>

      <section className="panel">
        <small>INTERACTIVE 4-LAYER ARCHITECTURE INSPECTOR</small>
        <h2>Click any Control OS layer to inspect endpoints, kernels, and failure modes caught</h2>
        <div className="sd-filter-row" role="tablist" aria-label="Control OS architecture layers">
          {LAYERS.map((l) => (
            <button
              type="button"
              role="tab"
              aria-selected={l.id === activeLayer}
              key={l.id}
              className={`sd-btn sd-btn--sm ${l.id === activeLayer ? "sd-btn--primary" : "sd-btn--secondary"}`}
              onClick={() => setActiveLayer(l.id)}
            >
              {l.code} · {l.name.split(" ")[0]}
            </button>
          ))}
        </div>

        <article className="sd-sota-card" style={{ marginTop: "0.75rem" }}>
          <div className="sd-unit-card__head">
            <small>
              {current.code} · FUNDAMENTAL LIMIT: {current.limit.toUpperCase()}
            </small>
            <StatusTag kind="public">Parity-tested offline + API</StatusTag>
          </div>
          <h3>{current.name}</h3>
          <p>{current.summary}</p>
          <div className="sd-rubric-grid">
            <div className="sd-rubric-card">
              <small>FASTAPI ENDPOINTS</small>
              <p style={{ margin: 0 }}>
                {current.endpoints.map((ep) => (
                  <code key={ep} style={{ display: "block", marginBottom: "4px" }}>
                    {ep}
                  </code>
                ))}
              </p>
            </div>
            <div className="sd-rubric-card">
              <small>OFFLINE TYPESCRIPT KERNEL</small>
              <p style={{ margin: 0 }}>
                <code>{current.tsKernel}</code>
              </p>
              <small style={{ marginTop: "6px" }}>FAILURE MODES CAUGHT</small>
              <p style={{ margin: 0, fontSize: "0.9rem" }}>{current.catches}</p>
            </div>
          </div>
          <div className="sd-unit-card__foot" style={{ marginTop: "0.75rem" }}>
            <span>Read-only analysis · Human remains decision authority</span>
            <Link className="sd-btn sd-btn--primary sd-btn--sm" href={current.workspace}>
              Open {current.code} in Studio ↗
            </Link>
          </div>
        </article>
      </section>

      <section className="panel">
        <small>BREADTH ACROSS 8 HIGH-STAKES INDUSTRIAL VERTICALS</small>
        <h2>One first-principles control architecture, validated across eight physical domains</h2>
        <div className="sd-unit-grid">
          {VERTICALS.map((v) => (
            <article key={v.slug} className="sd-unit-card">
              <div className="sd-unit-card__head">
                <small>{v.limit.replaceAll("_", " ").toUpperCase()}</small>
                <StatusTag kind="reading">Vertical</StatusTag>
              </div>
              <h3>
                <Link href={`/learn/${v.slug}`}>{v.name}</Link>
              </h3>
              <p className="sd-unit-card__q">{v.focus}</p>
              <div className="sd-unit-card__foot">
                <Link href={`/learn/${v.slug}`}>3-Layer Brief →</Link>
                <Link href={`/projects#${v.slug}`}>Zero-GPU Lab →</Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <BoundaryNote id="platform-boundary" variant="limit" title="Deployment & safety boundary">
        Control OS is an engineering decision-support, diagnosis, and bounded-simulation platform. It does not hold write credentials to any DCS/PLC, does not replace a Safety Instrumented System (SIS), and does not claim prospective field efficacy without site-specific Phase 4 shadow-study evidence.
      </BoundaryNote>
    </>
  );
}
