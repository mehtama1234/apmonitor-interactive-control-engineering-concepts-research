import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";
import { SiteChrome } from "../../components/SiteChrome";

const RULES = [
  [
    "Read-only authority",
    "Diagnosis requests analyze evidence; the application has no plant command path. Simulation controls change demo scenarios only.",
  ],
  [
    "Explicit outbound fields",
    "Diagnosis payloads are allowlisted numeric series and bounded parameters. Uploaded files, filenames, timestamps, source row positions, Plant Case IDs, and case notes are not sent in these diagnosis requests.",
  ],
  [
    "Remote consent & HTTPS",
    "For a remote API host, diagnosis and synthetic demo traffic require separate opt-ins. Remote diagnosis requires HTTPS. Local loopback API traffic is enabled for development.",
  ],
  [
    "Offline parity behavior",
    "All eight diagnosis routes (including LPM and excitation) have parity-tested TypeScript browser kernels with strict response validation; the catalog and lab replays can use committed snapshots. The studio labels which path served a result.",
  ],
  [
    "Research & evaluation scope",
    "This is an engineering research and demonstration platform. It does not prove site suitability, causal diagnosis, safety certification, or operating approval.",
  ],
];

const RBAC_ROLES = [
  { role: "viewer", readCases: "Yes (site-scoped)", pushCases: "No", auditLog: "Yes", withdrawCase: "No" },
  { role: "engineer", readCases: "Yes (site-scoped)", pushCases: "Yes (SHA-256 verified)", auditLog: "Yes", withdrawCase: "No" },
  { role: "reviewer", readCases: "Yes (site-scoped)", pushCases: "Yes (SHA-256 verified)", auditLog: "Yes", withdrawCase: "Yes (reason required)" },
  { role: "admin", readCases: "Yes (site-scoped)", pushCases: "Yes (SHA-256 verified)", auditLog: "Yes + SIEM", withdrawCase: "Yes (reason required)" },
];

export default function TrustPage() {
  const manifest = loadCourseManifest();
  const searchItems = buildSearchIndex(manifest);

  return (
    <SiteChrome active="trust" searchItems={searchItems}>
      <OpeningBand
        kicker="TRUST, PRIVACY & AUTHORITY BOUNDARIES"
        title="Know what the platform can see, and what it can do."
        dek="Control OS is engineered to keep data scope, cryptographic provenance, RBAC permissions, and read-only authority boundaries explicit at every step."
        readFirstHref="#trust-boundary"
        tag={<StatusTag kind="public">Zero plant write paths</StatusTag>}
      />

      <div style={{ margin: "1.25rem 0" }}>
        <StatStrip
          label="Trust and governance guarantees"
          items={[
            { label: "Plant Write / Setpoint Paths", value: "0" },
            { label: "Offline TypeScript Parity Kernels", value: "8/8" },
            { label: "Vault Storage Integrity", value: "SHA-256" },
            { label: "Audit Trail Format", value: "SIEM JSON" },
          ]}
        />
      </div>

      <section className="panel">
        <small>FIVE NON-NEGOTIABLE OPERATING RULES</small>
        <h2>Data handling, transport consent &amp; authority isolation</h2>
        <div className="sd-why-spine">
          {RULES.map(([title, body], i) => (
            <div className="sd-why-rung" key={title}>
              <span className="sd-why-rung__num">0{i + 1}</span>
              <div>
                <strong>{title}</strong>
                <p>{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <small>SITE CASE VAULT · ROLE-BASED ACCESS CONTROL (RBAC)</small>
        <h2>Signed HMAC actor roles &amp; auditable case lifecycle</h2>
        <div style={{ overflowX: "auto" }}>
          <table className="sd-checkgrid__table" aria-label="Site Case Vault RBAC permissions">
            <thead>
              <tr>
                <th>Actor Role</th>
                <th>Query Vault &amp; Memory</th>
                <th>Push Signed Plant Case</th>
                <th>Inspect Audit Log</th>
                <th>Withdraw Case (Audited)</th>
              </tr>
            </thead>
            <tbody>
              {RBAC_ROLES.map((r) => (
                <tr key={r.role}>
                  <th scope="row">
                    <code>{r.role}</code>
                  </th>
                  <td>{r.readCases}</td>
                  <td>{r.pushCases}</td>
                  <td>{r.auditLog}</td>
                  <td>{r.withdrawCase}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <BoundaryNote id="trust-boundary" variant="limit" title="Before a site evaluation">
        <p>
          Use a site-approved endpoint, data handling plan, and review process. Browser consent settings control whether this app sends allowlisted numeric payloads to the configured host; they do not establish organizational approval.
        </p>
        <p style={{ marginTop: "0.5rem" }}>
          <Link href="/workspaces">Explore workspace payloads and limits ↗</Link> ·{" "}
          <Link href="/platform">Inspect the 4-layer architecture ↗</Link>
        </p>
      </BoundaryNote>
    </SiteChrome>
  );
}
