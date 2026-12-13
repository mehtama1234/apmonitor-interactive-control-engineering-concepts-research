"use client";
import { useEffect, useMemo, useState } from "react";
import { maxPlantCasebookBytes, verifyPlantCasebook } from "../lib/plantCasebook";
import { createPlantCaseBundle, type PlantCaseBundle } from "../lib/plantCase";
import { getActivePlantCase, workspaceRecordsForCase } from "../lib/caseWorkspaceStore";
import {
  buildReliabilityMemoryIndex,
  formatMemoryBriefText,
  queryReliabilityMemory,
} from "../lib/reliabilityMemory";
import {
  fetchCaseAuditLog,
  fetchPlatformReadiness,
  pushCaseToVault,
  queryVaultMemory,
  withdrawCaseInVault,
} from "../lib/caseVaultClient";

const CASE_STORAGE_KEY = "loop-doctor.cases.v1";

function loadLocalOrdinaryBundles(): PlantCaseBundle[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CASE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const bundles: PlantCaseBundle[] = [];
    for (const review of parsed) {
      if (!review || typeof review !== "object" || typeof review.id !== "string") continue;
      let workspaces: PlantCaseBundle["workspaces"] = {
        crossLoop: { status: "not_run" },
        drift: { status: "not_run" },
        safety: { status: "not_run" },
        economic: { status: "not_run" },
      };
      try {
        const stored = workspaceRecordsForCase(review.id);
        workspaces = {
          crossLoop: stored.crossLoop ?? { status: "not_run" },
          drift: stored.drift ?? { status: "not_run" },
          safety: stored.safety ?? { status: "not_run" },
          economic: stored.economic ?? { status: "not_run" },
        };
      } catch {
        // Keep default empty workspace summaries if local workspace history is unavailable.
      }
      const baseline = review.baseline && typeof review.baseline === "object" ? review.baseline : undefined;
      const sources =
        baseline && typeof baseline.sha256 === "string"
          ? [{ id: "baseline", name: String(baseline.name ?? "baseline"), sha256: baseline.sha256 }]
          : [];
      bundles.push({
        schema: "control-os.plant-case.v1",
        caseId: review.id,
        createdAt: typeof review.created === "string" ? review.created : new Date().toISOString(),
        sources,
        record: { review },
        workspaces,
        bundleSha256: "local-browser-snapshot",
      });
    }
    return bundles;
  } catch {
    return [];
  }
}

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ReliabilityMemoryPanel() {
  const [bundles, setBundles] = useState<PlantCaseBundle[]>([]);
  const [sourceLabel, setSourceLabel] = useState("Local browser Plant Cases");
  const [tagFilter, setTagFilter] = useState("");
  const [textFilter, setTextFilter] = useState("");
  const [wsTagFilter, setWsTagFilter] = useState("");
  const [excludeSim, setExcludeSim] = useState(true);
  const [vaultToken, setVaultToken] = useState("");
  const [withdrawReason, setWithdrawReason] = useState("");
  const [vaultSummary, setVaultSummary] = useState<string>("");
  const [auditEntries, setAuditEntries] = useState<Array<{ action: string; actor_id: string; actor_role: string; created_at: string; detail: Record<string, unknown> }>>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    setBundles(loadLocalOrdinaryBundles());
  }, []);

  const index = useMemo(() => buildReliabilityMemoryIndex(bundles), [bundles]);
  const queryResult = useMemo(
    () =>
      queryReliabilityMemory(index, {
        tag: tagFilter,
        text: textFilter,
        workspaceTag: wsTagFilter,
        excludeSimulatedOnly: excludeSim,
      }),
    [index, tagFilter, textFilter, wsTagFilter, excludeSim],
  );

  async function importCasebook(file: File) {
    try {
      setError("");
      if (file.size > maxPlantCasebookBytes) {
        throw Error("Use a verified casebook JSON under 64 MB.");
      }
      const parsed = JSON.parse(await file.text());
      if (!(await verifyPlantCasebook(parsed))) {
        throw Error("Casebook failed canonical SHA-256 and member verification.");
      }
      setBundles(parsed.cases.map((item: { bundle: PlantCaseBundle }) => item.bundle));
      setSourceLabel(`Verified casebook · ${file.name}`);
      setVaultSummary("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function runVaultQuery() {
    try {
      setError("");
      setVaultSummary("");
      const res = await queryVaultMemory(vaultToken, {
        tag: tagFilter,
        text: textFilter,
        signature: wsTagFilter,
        excludeSimulatedOnly: excludeSim,
      });
      setVaultSummary(
        `Site Vault (${res.site_id}): ${res.total_indexed} indexed · ${res.supporting_cases?.length ?? 0} supporting · ${res.counterexamples?.length ?? 0} counterexamples · ${res.abstain ? `ABSTAIN (${res.abstention_reason})` : "Supported"}`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function pushActiveCaseToVault() {
    try {
      setError("");
      setVaultSummary("");
      const activeId = getActivePlantCase();
      if (!activeId) throw Error("Select an active ordinary Plant Case before pushing to the Site Vault.");
      const local = loadLocalOrdinaryBundles().find((b) => b.caseId === activeId);
      if (!local) throw Error("Active Plant Case could not be found in local browser storage.");
      const signed = await createPlantCaseBundle({
        caseId: local.caseId,
        createdAt: local.createdAt,
        sources: local.sources,
        record: local.record,
        workspaces: local.workspaces,
      });
      const res = await pushCaseToVault(signed, vaultToken, "Synced from Control OS Studio");
      setVaultSummary(
        `Pushed case ${res.case_id} (rev ${res.revision_number}, ${String(res.bundle_sha256).slice(0, 12)}) to Site Vault (${res.site_id}) as ${res.actor_role}.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function inspectActiveCaseAuditLog() {
    try {
      setError("");
      setAuditEntries([]);
      const activeId = getActivePlantCase();
      if (!activeId) throw Error("Select an active ordinary Plant Case before inspecting its Vault audit log.");
      const res = await fetchCaseAuditLog(activeId, vaultToken);
      setAuditEntries(res.entries ?? []);
      setVaultSummary(`Loaded ${res.entries?.length ?? 0} Vault audit record(s) for ${activeId}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function withdrawActiveCaseFromVault() {
    try {
      setError("");
      const activeId = getActivePlantCase();
      if (!activeId) throw Error("Select an active ordinary Plant Case before withdrawing from the Site Vault.");
      if (withdrawReason.trim().length < 5) {
        throw Error("Enter a withdrawal reason (at least 5 characters) for the audit trail.");
      }
      const res = await withdrawCaseInVault(activeId, vaultToken, withdrawReason.trim());
      setWithdrawReason("");
      setVaultSummary(
        `Withdrew case ${res.case_id} (${res.status}) in Site Vault (${res.site_id}) as ${res.actor_role}. Reason: ${res.reason}`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <section className="panel">
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "0.75rem", flexWrap: "wrap" }}>
        <div>
          <small>PHASE 6 · SITE-SCOPED GOVERNED RELIABILITY MEMORY</small>
          <h2>Cross-case pattern &amp; counterexample index</h2>
        </div>
        <span className="sd-tag sd-tag--reading">Read-only · Local</span>
      </header>
      <p>
        Query reviewed ordinary Plant Cases by tag, symptom, or workspace signature. Sealed
        shadow-study cases are excluded automatically; counterexamples and non-comparable drift
        cases stay visible alongside improved cases, and low-support queries abstain.
      </p>

      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center", marginBottom: "0.75rem" }}>
        <button
          type="button"
          onClick={() => {
            setError("");
            setBundles(loadLocalOrdinaryBundles());
            setSourceLabel("Local browser Plant Cases");
          }}
        >
          Refresh local cases
        </button>
        <label>
          Inspect verified Casebook JSON{" "}
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importCasebook(f);
              e.target.value = "";
            }}
          />
        </label>
        <small>Index source · {sourceLabel}</small>
      </div>
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center", marginBottom: "0.75rem" }}>
        <label>
          Site Vault Bearer token (memory only){" "}
          <input
            type="password"
            placeholder="Signed actor token"
            value={vaultToken}
            onChange={(e) => setVaultToken(e.target.value)}
            style={{ width: "13rem" }}
          />
        </label>
        <button type="button" disabled={!vaultToken.trim()} onClick={() => void runVaultQuery()}>
          Query Site Case Vault
        </button>
        <button type="button" disabled={!vaultToken.trim()} onClick={() => void pushActiveCaseToVault()}>
          Push active case to Vault
        </button>
        <button type="button" disabled={!vaultToken.trim()} onClick={() => void inspectActiveCaseAuditLog()}>
          Inspect Vault Audit Log
        </button>
        <button
          type="button"
          onClick={async () => {
            try {
              setError("");
              const ready = await fetchPlatformReadiness();
              const conns = Array.isArray(ready.registered_connectors)
                ? ready.registered_connectors
                    .map((c: { connector_id: string; configured?: boolean }) => `${c.connector_id}:${c.configured ? "configured" : "idle"}`)
                    .join(", ")
                : "none";
              setVaultSummary(
                `Platform ready (${ready.env ?? "dev"} · ${ready.authority_boundary}) · Vault: ${ready.vault?.storage ?? "sqlite"} (${ready.vault?.cases ?? 0} cases) · Key rotation: ${ready.auth?.rotation_key_configured ? "active" : "single-key"} · Connectors: ${conns}`,
              );
            } catch (e) {
              setError(e instanceof Error ? e.message : String(e));
            }
          }}
        >
          Inspect Platform Readiness
        </button>
      </div>
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center", marginBottom: "0.75rem" }}>
        <label>
          Withdrawal reason (reviewer/admin){" "}
          <input
            type="text"
            placeholder="e.g. Superseded by recalibrated historian export"
            value={withdrawReason}
            onChange={(e) => setWithdrawReason(e.target.value)}
            style={{ width: "20rem" }}
          />
        </label>
        <button
          type="button"
          disabled={!vaultToken.trim() || withdrawReason.trim().length < 5}
          onClick={() => void withdrawActiveCaseFromVault()}
        >
          Withdraw active case
        </button>
      </div>
      {vaultSummary && <p role="status"><strong>{vaultSummary}</strong></p>}
      {auditEntries.length > 0 && (
        <ul style={{ marginTop: "0.25rem", marginBottom: "0.75rem", fontSize: "0.85rem" }}>
          {auditEntries.map((entry, idx) => (
            <li key={`${entry.created_at}-${idx}`}>
              <code>{entry.created_at}</code> · <strong>{entry.action}</strong> by {entry.actor_id} ({entry.actor_role})
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="bad">
          {error}
        </p>
      )}

      <div className="chips" style={{ marginBottom: "0.75rem" }}>
        <span>Indexed · {index.totalIndexed}</span>
        <span>Improved · {index.improvedCount}</span>
        <span>Counterexamples / Inconclusive · {index.notImprovedCount + index.inconclusiveCount}</span>
        <span>Pending · {index.pendingCount}</span>
        <span>Excluded shadow · {index.excludedShadowCount}</span>
      </div>

      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center", marginBottom: "0.75rem" }}>
        <label>
          Loop tag{" "}
          <input
            type="text"
            placeholder="e.g. LC-102"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            style={{ width: "7rem" }}
          />
        </label>
        <label>
          Symptom / action terms{" "}
          <input
            type="text"
            placeholder="e.g. stiction valve"
            value={textFilter}
            onChange={(e) => setTextFilter(e.target.value)}
            style={{ width: "11rem" }}
          />
        </label>
        <label>
          Signature{" "}
          <select value={wsTagFilter} onChange={(e) => setWsTagFilter(e.target.value)}>
            <option value="">All signatures</option>
            {index.availableWorkspaceTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={excludeSim}
            onChange={(e) => setExcludeSim(e.target.checked)}
          />{" "}
          Exclude simulated-only cases
        </label>
        <button
          type="button"
          disabled={index.totalIndexed === 0}
          onClick={() =>
            downloadText(
              "reliability-memory-brief.txt",
              formatMemoryBriefText(index, queryResult),
            )
          }
        >
          Download memory brief (TXT)
        </button>
      </div>

      {queryResult.abstain && queryResult.abstentionReason && (
        <p role="status">
          <strong>Abstention gate:</strong> {queryResult.abstentionReason}
        </p>
      )}

      {index.totalIndexed > 0 && (
        <div className="grid2" style={{ marginTop: "0.75rem" }}>
          <div>
            <h3>Supporting cases ({queryResult.supportingCases.length})</h3>
            {queryResult.supportingCases.length === 0 ? (
              <p>No comparable improved cases match this query.</p>
            ) : (
              <ul>
                {queryResult.supportingCases.map((m) => (
                  <li key={m.entry.caseId}>
                    <strong>{m.entry.tag}</strong> ({m.entry.caseId.slice(0, 12)}):{" "}
                    {m.entry.actionSummary} · <em>{m.matchedOn.join(", ")}</em>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3>Counterexamples &amp; unresolved ({queryResult.counterexamples.length + queryResult.unresolvedCases.length})</h3>
            {queryResult.counterexamples.length === 0 && queryResult.unresolvedCases.length === 0 ? (
              <p>No counterexamples or pending cases match this query.</p>
            ) : (
              <ul>
                {queryResult.counterexamples.map((m) => (
                  <li key={m.entry.caseId}>
                    <strong>{m.entry.tag}</strong> [{m.entry.outcomeStatus}
                    {m.entry.driftComparable === false ? ", drift non-comparable" : ""}]:{" "}
                    {m.entry.actionSummary}
                  </li>
                ))}
                {queryResult.unresolvedCases.map((m) => (
                  <li key={m.entry.caseId}>
                    <strong>{m.entry.tag}</strong> [{m.entry.outcomeStatus}]: {m.entry.firstCheck}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
