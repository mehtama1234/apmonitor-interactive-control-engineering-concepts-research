"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import { fetchPlatformReadiness } from "../lib/caseVaultClient";

type ApiEndpoint = {
  method: "GET" | "POST";
  path: string;
  layer: "Observability & Health" | "Read-Only Historian Ingest" | "Diagnostic Physics Kernels" | "RBAC Site Case Vault";
  auth: "Public (Read-Only)" | "Bearer HMAC RBAC";
  summary: string;
  curl: string;
};

const ENDPOINTS: ApiEndpoint[] = [
  // Observability & Health
  {
    method: "GET",
    path: "/api/v1/health",
    layer: "Observability & Health",
    auth: "Public (Read-Only)",
    summary: "Liveness check returning Control OS version, build revision header, and read-only authority boundary.",
    curl: "curl -s http://localhost:8000/api/v1/health | jq",
  },
  {
    method: "GET",
    path: "/api/v1/ready",
    layer: "Observability & Health",
    auth: "Public (Read-Only)",
    summary: "Readiness probe inspecting Vault SQLite health, key-rotation state, and registered read-only connectors.",
    curl: "curl -s http://localhost:8000/api/v1/ready | jq",
  },
  {
    method: "GET",
    path: "/api/v1/metrics",
    layer: "Observability & Health",
    auth: "Public (Read-Only)",
    summary: "Prometheus text exposition format (request counters, latency histograms, status codes, uptime).",
    curl: "curl -s http://localhost:8000/api/v1/metrics",
  },
  {
    method: "GET",
    path: "/api/v1/catalog/overview",
    layer: "Observability & Health",
    auth: "Public (Read-Only)",
    summary: "Returns the 16 course labs, MML concept cards, and verified lab snapshots for Studio.",
    curl: "curl -s http://localhost:8000/api/v1/catalog/overview | jq '.labs | length'",
  },
  {
    method: "POST",
    path: "/api/v1/sandbox/{lab_id}/run",
    layer: "Observability & Health",
    auth: "Public (Read-Only)",
    summary: "Runs a bounded Zero-GPU simulation scenario for one of the 16 control labs (never touches a live plant).",
    curl: "curl -s -X POST http://localhost:8000/api/v1/sandbox/lab02/run -H 'Content-Type: application/json' -d '{\"params\":{}}' | jq",
  },

  // Read-Only Historian Ingest
  {
    method: "GET",
    path: "/api/v1/ingest/connectors",
    layer: "Read-Only Historian Ingest",
    auth: "Public (Read-Only)",
    summary: "Lists registered read-only historian connectors (csv_dropzone, pi_web_api, opcua_bridge) and config state.",
    curl: "curl -s http://localhost:8000/api/v1/ingest/connectors | jq",
  },
  {
    method: "GET",
    path: "/api/v1/ingest/tags",
    layer: "Read-Only Historian Ingest",
    auth: "Public (Read-Only)",
    summary: "Lists readable tags from the selected read-only connector (?connector_id=csv_dropzone|pi_web_api|opcua_bridge).",
    curl: "curl -s 'http://localhost:8000/api/v1/ingest/tags?connector_id=csv_dropzone' | jq",
  },
  {
    method: "POST",
    path: "/api/v1/ingest/window",
    layer: "Read-Only Historian Ingest",
    auth: "Public (Read-Only)",
    summary: "Fetches a bounded, quality-filtered, SHA-256 pinned historian time window from any configured read-only connector.",
    curl: "curl -s -X POST http://localhost:8000/api/v1/ingest/window -H 'Content-Type: application/json' -d '{\"connector_id\":\"csv_dropzone\",\"tag\":\"TIC-101\",\"max_samples\":500}' | jq",
  },
  {
    method: "POST",
    path: "/api/v1/ingest/fleet-triage",
    layer: "Read-Only Historian Ingest",
    auth: "Public (Read-Only)",
    summary: "Batch-triages up to 64 loops (LPM + excitation support + optional drift comparability) into prioritized buckets.",
    curl: "curl -s -X POST http://localhost:8000/api/v1/ingest/fleet-triage -H 'Content-Type: application/json' -d '{\"loops\":[{\"tag\":\"PIC-401\",\"pv\":[50,52,55,58,61,63,65,66],\"sp\":[50,50,50,50,50,50,50,50],\"op\":[100,100,100,100,100,100,100,100]}]}' | jq",
  },
  {
    method: "POST",
    path: "/api/v1/ingest/dropzone-triage",
    layer: "Read-Only Historian Ingest",
    auth: "Public (Read-Only)",
    summary: "Scans all compatible tags in the configured read-only CSV dropzone and returns a SHA-256 pinned triage report.",
    curl: "curl -s -X POST http://localhost:8000/api/v1/ingest/dropzone-triage | jq",
  },
  {
    method: "POST",
    path: "/api/v1/ingest/shift-handover",
    layer: "Read-Only Historian Ingest",
    auth: "Public (Read-Only)",
    summary: "Synthesizes a deterministic, SHA-256 sealed Markdown + JSON shift-handover briefing mapped to fundamental limits.",
    curl: "curl -s -X POST http://localhost:8000/api/v1/ingest/shift-handover -H 'Content-Type: application/json' -d '{\"shift_label\":\"Day-to-Night\",\"unit_name\":\"Unit 4\",\"loops\":[{\"tag\":\"PIC-401\",\"pv\":[50,52,55,58,61,63,65,66],\"sp\":[50,50,50,50,50,50,50,50],\"op\":[100,100,100,100,100,100,100,100]}]}' | jq",
  },

  // Diagnostic Physics Kernels
  {
    method: "GET",
    path: "/api/v1/diagnose/fleet-demo",
    layer: "Diagnostic Physics Kernels",
    auth: "Public (Read-Only)",
    summary: "Returns the 120-loop simulated fleet dataset for Operator Studio triage heatmap exploration.",
    curl: "curl -s http://localhost:8000/api/v1/diagnose/fleet-demo | jq 'length'",
  },
  {
    method: "POST",
    path: "/api/v1/diagnose/lpm",
    layer: "Diagnostic Physics Kernels",
    auth: "Public (Read-Only)",
    summary: "Loop Performance Monitor: classifies saturation, valve stiction, disturbance coupling, oscillation, manual, or healthy.",
    curl: "curl -s -X POST http://localhost:8000/api/v1/diagnose/lpm -H 'Content-Type: application/json' -d '{\"u\":[50,51,52,51,50,49,50,51],\"y\":[50,50.2,50.5,50.3,50.1,49.8,50,50.1]}' | jq",
  },
  {
    method: "POST",
    path: "/api/v1/diagnose/excitation",
    layer: "Diagnostic Physics Kernels",
    auth: "Public (Read-Only)",
    summary: "Screens closed-loop sample_support before model fitting or retuning to catch passive confounding.",
    curl: "curl -s -X POST http://localhost:8000/api/v1/diagnose/excitation -H 'Content-Type: application/json' -d '{\"u\":[50,55,60,55,50,45,40,45],\"y\":[50,52,55,54,51,48,46,48]}' | jq",
  },
  {
    method: "POST",
    path: "/api/v1/diagnose/rga",
    layer: "Diagnostic Physics Kernels",
    auth: "Public (Read-Only)",
    summary: "Computes Relative Gain Array pairing stability to catch negative-RGA loop fighting before commissioning.",
    curl: "curl -s -X POST http://localhost:8000/api/v1/diagnose/rga -H 'Content-Type: application/json' -d '{\"gain_matrix\":[[1.0,2.0],[2.0,1.0]]}' | jq",
  },
  {
    method: "POST",
    path: "/api/v1/diagnose/cross-loop",
    layer: "Diagnostic Physics Kernels",
    auth: "Public (Read-Only)",
    summary: "Attributes lead-lag propagation across multiple coupled unit loops using aligned numeric windows.",
    curl: "curl -s -X POST http://localhost:8000/api/v1/diagnose/cross-loop -H 'Content-Type: application/json' -d '{\"loops\":[]}' | jq",
  },
  {
    method: "POST",
    path: "/api/v1/diagnose/drift",
    layer: "Diagnostic Physics Kernels",
    auth: "Public (Read-Only)",
    summary: "Audits baseline vs. follow-up operating regime comparability and flags virtual-metrology drift.",
    curl: "curl -s -X POST http://localhost:8000/api/v1/diagnose/drift -H 'Content-Type: application/json' -d '{\"baseline_pv\":[50,50,50,50,50,50,50,50],\"baseline_sp\":[50,50,50,50,50,50,50,50],\"followup_pv\":[55,55,55,55,55,55,55,55],\"followup_sp\":[50,50,50,50,50,50,50,50]}' | jq",
  },
  {
    method: "POST",
    path: "/api/v1/diagnose/economic-dispatch",
    layer: "Diagnostic Physics Kernels",
    auth: "Public (Read-Only)",
    summary: "Compares time-of-use arbitrage proposals against hard physical SoC/thermal reserve floors.",
    curl: "curl -s -X POST http://localhost:8000/api/v1/diagnose/economic-dispatch -H 'Content-Type: application/json' -d '{}' | jq",
  },
  {
    method: "POST",
    path: "/api/v1/diagnose/safety-shield",
    layer: "Diagnostic Physics Kernels",
    auth: "Public (Read-Only)",
    summary: "Layer C CBF-QP safety shield audit computing intervention margins and hard physical boundary enforcement.",
    curl: "curl -s -X POST http://localhost:8000/api/v1/diagnose/safety-shield -H 'Content-Type: application/json' -d '{}' | jq",
  },
  {
    method: "POST",
    path: "/api/v1/diagnose/counterfactual",
    layer: "Diagnostic Physics Kernels",
    auth: "Public (Read-Only)",
    summary: "Simulates bounded feedforward + safety-shield counterfactuals on a recorded unit upset window.",
    curl: "curl -s -X POST http://localhost:8000/api/v1/diagnose/counterfactual -H 'Content-Type: application/json' -d '{}' | jq",
  },

  // RBAC Site Case Vault
  {
    method: "GET",
    path: "/api/v1/cases",
    layer: "RBAC Site Case Vault",
    auth: "Bearer HMAC RBAC",
    summary: "Lists all site-scoped Plant Cases visible to the authenticated actor's site_id.",
    curl: "curl -s http://localhost:8000/api/v1/cases -H 'Authorization: Bearer $TOKEN' | jq",
  },
  {
    method: "POST",
    path: "/api/v1/cases",
    layer: "RBAC Site Case Vault",
    auth: "Bearer HMAC RBAC",
    summary: "Submits a verified Plant Case bundle into the append-only Site Case Vault (requires writer role).",
    curl: "curl -s -X POST http://localhost:8000/api/v1/cases -H 'Authorization: Bearer $TOKEN' -H 'Content-Type: application/json' -d '{\"bundle\":{},\"reason\":\"Initial submission\"}' | jq",
  },
  {
    method: "GET",
    path: "/api/v1/cases/memory/query",
    layer: "RBAC Site Case Vault",
    auth: "Bearer HMAC RBAC",
    summary: "Queries cross-shift Reliability Memory by tag, failure signature, or text across site-scoped vaulted cases.",
    curl: "curl -s 'http://localhost:8000/api/v1/cases/memory/query?tag=PIC-401' -H 'Authorization: Bearer $TOKEN' | jq",
  },
  {
    method: "GET",
    path: "/api/v1/cases/audit/export",
    layer: "RBAC Site Case Vault",
    auth: "Bearer HMAC RBAC",
    summary: "Exports a tamper-evident, SHA-256 sealed compliance manifest of all active and withdrawn site cases.",
    curl: "curl -s http://localhost:8000/api/v1/cases/audit/export -H 'Authorization: Bearer $TOKEN' | jq",
  },
  {
    method: "GET",
    path: "/api/v1/cases/{case_id}",
    layer: "RBAC Site Case Vault",
    auth: "Bearer HMAC RBAC",
    summary: "Retrieves the latest canonical revision and lineage metadata for a specific site-scoped Plant Case.",
    curl: "curl -s http://localhost:8000/api/v1/cases/CASE-001 -H 'Authorization: Bearer $TOKEN' | jq",
  },
  {
    method: "GET",
    path: "/api/v1/cases/{case_id}/audit-log",
    layer: "RBAC Site Case Vault",
    auth: "Bearer HMAC RBAC",
    summary: "Returns the chronological SIEM-compatible actor/role audit trail for a specific Plant Case.",
    curl: "curl -s http://localhost:8000/api/v1/cases/CASE-001/audit-log -H 'Authorization: Bearer $TOKEN' | jq",
  },
  {
    method: "POST",
    path: "/api/v1/cases/{case_id}/revisions",
    layer: "RBAC Site Case Vault",
    auth: "Bearer HMAC RBAC",
    summary: "Appends a parent-SHA-256 linked revision to an existing Plant Case (optimistic concurrency protected).",
    curl: "curl -s -X POST http://localhost:8000/api/v1/cases/CASE-001/revisions -H 'Authorization: Bearer $TOKEN' -H 'Content-Type: application/json' -d '{\"bundle\":{},\"parent_sha256\":\"...\",\"reason\":\"Follow-up check\"}' | jq",
  },
  {
    method: "POST",
    path: "/api/v1/cases/{case_id}/withdraw",
    layer: "RBAC Site Case Vault",
    auth: "Bearer HMAC RBAC",
    summary: "Marks a Plant Case as withdrawn with mandatory reason while preserving full append-only audit history.",
    curl: "curl -s -X POST http://localhost:8000/api/v1/cases/CASE-001/withdraw -H 'Authorization: Bearer $TOKEN' -H 'Content-Type: application/json' -d '{\"reason\":\"Superseded by unit turnaround\"}' | jq",
  },
];

const LAYERS = [
  "All",
  "Observability & Health",
  "Read-Only Historian Ingest",
  "Diagnostic Physics Kernels",
  "RBAC Site Case Vault",
] as const;

export function ApiReferenceClient() {
  const [layer, setLayer] = useState<(typeof LAYERS)[number]>("All");
  const [query, setQuery] = useState("");
  const [copiedPath, setCopiedPath] = useState("");
  const [probeMsg, setProbeMsg] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ENDPOINTS.filter((ep) => {
      if (layer !== "All" && ep.layer !== layer) return false;
      if (!q) return true;
      return (
        ep.path.toLowerCase().includes(q) ||
        ep.summary.toLowerCase().includes(q) ||
        ep.layer.toLowerCase().includes(q)
      );
    });
  }, [layer, query]);

  async function copyCurl(ep: ApiEndpoint) {
    try {
      await navigator.clipboard.writeText(ep.curl);
      setCopiedPath(`${ep.method} ${ep.path}`);
    } catch {
      setCopiedPath(`Copy unavailable for ${ep.path}`);
    }
  }

  async function probeBackend() {
    try {
      setProbeMsg("Checking local Control OS FastAPI backend…");
      const ready = await fetchPlatformReadiness();
      setProbeMsg(
        `Live FastAPI ready (${ready.env ?? "dev"} · ${ready.authority_boundary}) · Vault: ${ready.vault?.storage ?? "sqlite"} (${ready.vault?.cases ?? 0} cases).`,
      );
    } catch (e) {
      setProbeMsg(
        `Offline / static bundle mode (${e instanceof Error ? e.message : String(e)}). Start FastAPI locally on port 8000 to execute live curl calls.`,
      );
    }
  }

  return (
    <article className="sd-unit-reader">
      <OpeningBand
        kicker="CONTROL OS API & OT/IT INTEGRATION REFERENCE · OPENAPI 3.1"
        title="Every endpoint is read-only toward the plant — zero actuation routes exist."
        dek="Browse all 28 FastAPI operations across observability, pluggable read-only historian connectors, eight parity-tested diagnostic kernels, and the append-only RBAC Site Case Vault."
        tag={<StatusTag kind="reading">Zero Plant Write Paths · Contract Tested</StatusTag>}
        readFirstHref="#api-boundary"
      />

      <div style={{ margin: "1.25rem 0" }}>
        <StatStrip
          label="API surface overview"
          items={[
            { label: "Documented Operations", value: String(ENDPOINTS.length) },
            { label: "Plant Write / Actuation Routes", value: "0" },
            { label: "Read-Only Historian Connectors", value: "3" },
            { label: "RBAC-Protected Vault Routes", value: String(ENDPOINTS.filter((e) => e.auth === "Bearer HMAC RBAC").length) },
          ]}
        />
      </div>

      <div className="hero-actions" style={{ marginBottom: "1rem" }}>
        <button type="button" className="sd-btn sd-btn--primary" onClick={() => void probeBackend()}>
          Probe Local Backend Readiness
        </button>
        <Link className="sd-btn sd-btn--secondary" href="/platform">
          Back to Platform Architecture →
        </Link>
        <Link className="sd-btn sd-btn--quiet" href="/trust">
          Review RBAC &amp; Trust Matrix
        </Link>
      </div>

      {probeMsg && (
        <p role="status" style={{ fontSize: "0.9rem", color: "var(--rust-dark, var(--rust))", marginBottom: "0.85rem" }}>
          <strong>{probeMsg}</strong>
        </p>
      )}
      {copiedPath && (
        <p role="status" style={{ fontSize: "0.85rem", color: "var(--muted)", marginBottom: "0.85rem" }}>
          Copied curl command for <code>{copiedPath}</code>.
        </p>
      )}

      <section className="panel">
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", marginBottom: "0.9rem" }}>
          <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
            {LAYERS.map((l) => (
              <button
                type="button"
                key={l}
                className={`sd-btn sd-btn--sm ${layer === l ? "sd-btn--primary" : "sd-btn--secondary"}`}
                onClick={() => setLayer(l)}
              >
                {l}
              </button>
            ))}
          </div>
          <input
            type="search"
            aria-label="Filter API endpoints"
            placeholder="Filter path or keyword…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              padding: "0.45rem 0.7rem",
              borderRadius: "6px",
              border: "1px solid var(--line-strong)",
              background: "var(--paper)",
              minWidth: "220px",
            }}
          />
        </div>

        <div style={{ display: "grid", gap: "0.75rem" }}>
          {filtered.map((ep) => (
            <div
              key={`${ep.method}-${ep.path}`}
              style={{
                padding: "0.95rem 1.1rem",
                border: "1px solid var(--line-strong)",
                borderRadius: "8px",
                background: "var(--paper)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                <div style={{ display: "flex", gap: "0.55rem", alignItems: "center", flexWrap: "wrap" }}>
                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      padding: "0.18rem 0.5rem",
                      borderRadius: "4px",
                      background: ep.method === "GET" ? "var(--sand)" : "var(--peach)",
                      color: "var(--ink)",
                      border: "1px solid var(--line-strong)",
                    }}
                  >
                    {ep.method}
                  </span>
                  <code style={{ fontSize: "0.95rem", fontWeight: 600 }}>{ep.path}</code>
                </div>
                <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                  <StatusTag kind={ep.auth === "Bearer HMAC RBAC" ? "public" : "reading"}>
                    {ep.auth}
                  </StatusTag>
                  <button
                    type="button"
                    className="sd-btn sd-btn--quiet sd-btn--sm"
                    onClick={() => void copyCurl(ep)}
                  >
                    Copy curl
                  </button>
                </div>
              </div>
              <p style={{ margin: "0.45rem 0 0.5rem", fontSize: "0.92rem" }}>{ep.summary}</p>
              <pre
                style={{
                  margin: 0,
                  padding: "0.5rem 0.7rem",
                  borderRadius: "5px",
                  background: "var(--page)",
                  border: "1px solid var(--line)",
                  fontSize: "0.8rem",
                  overflowX: "auto",
                }}
              >
                {ep.curl}
              </pre>
            </div>
          ))}
        </div>
      </section>

      <BoundaryNote id="api-boundary" variant="limit" title="OT/IT Security & Zero-Write Contract">
        Every commit runs test_openapi_and_multiconnector.py against FastAPI app.openapi() to enforce that zero plant-write, setpoint-command, or actuator-override paths exist anywhere in the API surface. All Vault mutations require signed HMAC-SHA256 bearer tokens with strict site isolation.
      </BoundaryNote>
    </article>
  );
}
