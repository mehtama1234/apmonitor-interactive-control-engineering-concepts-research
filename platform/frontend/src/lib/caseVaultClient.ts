import {
  isDiagnosisTransportSecure,
  isLocalApiOrigin,
  origin,
  remoteDiagnosisEnabled,
} from "./api.ts";
import type { PlantCaseBundle } from "./plantCase.ts";

function assertVaultTransportAllowed(apiOrigin = origin): string {
  if (!isDiagnosisTransportSecure(apiOrigin)) {
    throw Error("Remote Site Case Vault requires HTTPS transport.");
  }
  if (!isLocalApiOrigin() && !remoteDiagnosisEnabled()) {
    throw Error("Enable remote diagnosis sharing for this host before syncing with the Site Case Vault.");
  }
  return apiOrigin.replace(/\/+$/, "");
}

function authHeaders(token: string): Record<string, string> {
  const clean = token.trim();
  if (!clean) throw Error("A signed Bearer token is required for Site Case Vault access.");
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${clean}`,
  };
}

export async function listVaultCases(token: string, apiOrigin = origin) {
  const base = assertVaultTransportAllowed(apiOrigin);
  const res = await fetch(`${base}/api/v1/cases`, {
    method: "GET",
    headers: authHeaders(token),
  });
  if (!res.ok) throw Error(`Vault list failed (${res.status})`);
  return res.json();
}

export async function pushCaseToVault(
  bundle: PlantCaseBundle,
  token: string,
  reason = "Synced from Control OS Studio",
  apiOrigin = origin,
) {
  const base = assertVaultTransportAllowed(apiOrigin);
  const res = await fetch(`${base}/api/v1/cases`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ bundle, reason }),
  });
  if (!res.ok) throw Error(`Vault create failed (${res.status})`);
  return res.json();
}

export async function appendCaseRevisionToVault(
  caseId: string,
  bundle: PlantCaseBundle,
  parentSha256: string,
  token: string,
  reason: string,
  apiOrigin = origin,
) {
  const base = assertVaultTransportAllowed(apiOrigin);
  const res = await fetch(`${base}/api/v1/cases/${encodeURIComponent(caseId)}/revisions`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ bundle, parent_sha256: parentSha256, reason }),
  });
  if (!res.ok) throw Error(`Vault revision append failed (${res.status})`);
  return res.json();
}

export async function withdrawCaseInVault(
  caseId: string,
  token: string,
  reason: string,
  apiOrigin = origin,
) {
  const base = assertVaultTransportAllowed(apiOrigin);
  const res = await fetch(`${base}/api/v1/cases/${encodeURIComponent(caseId)}/withdraw`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) throw Error(`Vault withdrawal failed (${res.status})`);
  return res.json();
}

export async function fetchCaseAuditLog(
  caseId: string,
  token: string,
  apiOrigin = origin,
) {
  const base = assertVaultTransportAllowed(apiOrigin);
  const res = await fetch(`${base}/api/v1/cases/${encodeURIComponent(caseId)}/audit-log`, {
    method: "GET",
    headers: authHeaders(token),
  });
  if (!res.ok) throw Error(`Vault audit log fetch failed (${res.status})`);
  return res.json();
}

export async function queryVaultMemory(
  token: string,
  params: { tag?: string; text?: string; signature?: string; excludeSimulatedOnly?: boolean } = {},
  apiOrigin = origin,
) {
  const base = assertVaultTransportAllowed(apiOrigin);
  const qs = new URLSearchParams();
  if (params.tag) qs.set("tag", params.tag);
  if (params.text) qs.set("text", params.text);
  if (params.signature) qs.set("signature", params.signature);
  qs.set("exclude_simulated_only", String(params.excludeSimulatedOnly ?? true));
  const res = await fetch(`${base}/api/v1/cases/memory/query?${qs.toString()}`, {
    method: "GET",
    headers: authHeaders(token),
  });
  if (!res.ok) throw Error(`Vault memory query failed (${res.status})`);
  return res.json();
}

export async function listReadOnlyHistorianTags(apiOrigin = origin) {
  const base = assertVaultTransportAllowed(apiOrigin);
  const res = await fetch(`${base}/api/v1/ingest/tags`, { method: "GET" });
  if (!res.ok) throw Error(`Historian tag listing failed (${res.status})`);
  return res.json();
}

export async function fetchReadOnlyHistorianWindow(
  request: { tag: string; start_utc?: string; end_utc?: string; max_samples?: number },
  apiOrigin = origin,
) {
  const base = assertVaultTransportAllowed(apiOrigin);
  const res = await fetch(`${base}/api/v1/ingest/window`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  if (!res.ok) throw Error(`Historian window ingest failed (${res.status})`);
  return res.json();
}

export async function runDropzoneBatchTriage(apiOrigin = origin) {
  const base = assertVaultTransportAllowed(apiOrigin);
  const res = await fetch(`${base}/api/v1/ingest/dropzone-triage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) throw Error(`Read-only connector triage failed (${res.status})`);
  return res.json();
}

export async function fetchConnectorRegistry(apiOrigin = origin) {
  const base = assertVaultTransportAllowed(apiOrigin);
  const res = await fetch(`${base}/api/v1/ingest/connectors`, { method: "GET" });
  if (!res.ok) throw Error(`Connector registry fetch failed (${res.status})`);
  return res.json();
}

export async function fetchPlatformReadiness(apiOrigin = origin) {
  const base = assertVaultTransportAllowed(apiOrigin);
  const res = await fetch(`${base}/api/v1/ready`, { method: "GET" });
  if (!res.ok) throw Error(`Platform readiness check failed (${res.status})`);
  return res.json();
}

export async function generateShiftHandoverBrief(
  payload: {
    shift_label: string;
    unit_name: string;
    loops: Array<{ tag: string; pv: number[]; sp: number[]; op: number[]; manual?: boolean }>;
  },
  apiOrigin = origin,
) {
  const base = assertVaultTransportAllowed(apiOrigin);
  const res = await fetch(`${base}/api/v1/ingest/shift-handover`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw Error(`Shift-handover brief generation failed (${res.status})`);
  return res.json();
}

export async function exportSiteComplianceAudit(token: string, apiOrigin = origin) {
  const base = assertVaultTransportAllowed(apiOrigin);
  const res = await fetch(`${base}/api/v1/cases/audit/export`, {
    method: "GET",
    headers: { Authorization: `Bearer ${token.trim()}` },
  });
  if (!res.ok) throw Error(`Site compliance export failed (${res.status})`);
  return res.json();
}
