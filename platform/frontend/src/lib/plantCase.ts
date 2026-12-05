import { parseOffsetIsoTimestamp } from "./sourceScope.js";
import { maxLocalImportBytes } from "./importLimits.js";
import { assess } from "./historian.ts";

export const plantCaseSchema = "control-os.plant-case.v1" as const;
export const maxPlantCaseBundleBytes = maxLocalImportBytes;

export function assertPlantCaseBundleSize(size: number): void {
  if (!Number.isSafeInteger(size) || size < 0 || size > maxPlantCaseBundleBytes)
    throw Error("Use a Plant Case bundle under 32 MB.");
}

export type CaseWorkspace = "crossLoop" | "drift" | "safety" | "economic";
export type WorkspaceRecord = {
  status: "not_run" | "completed" | "inconclusive" | "failed";
  recordedAt?: string;
  sourceSha256?: string[];
  execution?: "offline-kernel" | "fastapi" | "simulation" | "replay" | "observed";
  result?: unknown;
};
export type CaseSource = {
  id: string;
  name: string;
  sha256: string;
  window?: { start?: string; end?: string; firstSample?: number; lastSample?: number; sourceSamples?: number };
};
export type PlantCaseBundle = {
  schema: typeof plantCaseSchema;
  caseId: string;
  createdAt: string;
  sources: CaseSource[];
  record: Record<string, unknown>;
  workspaces: Record<CaseWorkspace, WorkspaceRecord>;
  workspaceEventOrder?: string[];
  bundleSha256: string;
};

const workspaceNames: CaseWorkspace[] = ["crossLoop", "drift", "safety", "economic"];
const executions = ["offline-kernel", "fastapi", "simulation", "replay", "observed"] as const;
const fallbackReasons = ["remote-consent-disabled", "insecure-remote-api", "request-not-allowlisted", "api-unavailable", "api-error", "incompatible-response"] as const;
const apiHostClasses = ["local", "remote"] as const;
const engineMetadataSources = ["frontend-package", "configured-api-headers"] as const;
const workspaceStatuses = ["not_run", "completed", "inconclusive", "failed"] as const;
const evidenceClasses = ["simulated", "historical", "observed", "unavailable"] as const;
const inputEvidenceClasses = ["simulated", "historical", "observed"] as const;

function evidenceClassMatchesExecution(execution: unknown, evidenceClass: unknown): boolean {
  return evidenceClass === "observed" ? execution === "observed" : execution !== "observed";
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && parseOffsetIsoTimestamp(value) !== undefined;
}

function isSha256(value: unknown): value is string {
  return typeof value === "string" && /^[a-f\d]{64}$/i.test(value);
}

function reviewOutcomesMatchEvidence(review: Record<string, unknown>): boolean {
  const baseline = isObject(review.baseline) ? review.baseline : undefined;
  const action = isObject(review.action) ? review.action : undefined;
  if (!baseline || !action || !Array.isArray(review.checks)) return true;
  for (const entry of review.checks) {
    if (!isObject(entry) || !isObject(entry.evidence) || !isObject(entry.outcome) ||
        !isObject(baseline.window) || !isObject(entry.evidence.window)) continue;
    const stored = entry.outcome;
    const evidence = entry.evidence;
    const expected = baseline.unit !== evidence.unit || baseline.loadUnit !== evidence.loadUnit
      ? { status: "Inconclusive", change: null as number | null }
      : assess(
          baseline.window as never,
          evidence.window as never,
          action.time as number,
          action.target as number,
          isObject(entry.driftAudit) && isObject(entry.driftAudit.result) &&
            typeof entry.driftAudit.result.comparable === "boolean"
            ? { comparable: entry.driftAudit.result.comparable,
              reason: typeof entry.driftAudit.result.plainExplanation === "string"
                ? entry.driftAudit.result.plainExplanation : undefined }
            : undefined,
        );
    if (stored.status !== expected.status) return false;
    if (expected.change === null) {
      if (stored.change !== null && stored.change !== undefined) return false;
    } else if (typeof stored.change !== "number" || !Number.isFinite(stored.change) ||
        Math.abs(stored.change - expected.change) > 1e-8) return false;
  }
  return true;
}

function validWindow(value: unknown): boolean {
  if (value === undefined) return true;
  if (!isObject(value)) return false;
  const { start, end, firstSample, lastSample, sourceSamples } = value;
  if (start !== undefined && !isTimestamp(start)) return false;
  if (end !== undefined && !isTimestamp(end)) return false;
  if (start !== undefined && end !== undefined && Date.parse(start as string) > Date.parse(end as string)) return false;
  for (const sample of [firstSample, lastSample, sourceSamples]) {
    if (sample !== undefined && (!Number.isSafeInteger(sample) || (sample as number) < 1)) return false;
  }
  if (firstSample !== undefined && lastSample !== undefined && (firstSample as number) > (lastSample as number)) return false;
  if (lastSample !== undefined && sourceSamples !== undefined && (lastSample as number) > (sourceSamples as number)) return false;
  return true;
}

function validWorkspaceEvent(value: unknown, workspace: CaseWorkspace): boolean {
  if (!isObject(value)) return false;
  return typeof value.id === "string" && value.id.length > 0 && value.workspace === workspace &&
    isTimestamp(value.recordedAt) && (workspaceStatuses as readonly unknown[]).includes(value.status) &&
    value.status !== "not_run" && (executions as readonly unknown[]).includes(value.execution) &&
    (value.fallbackReason === undefined || (fallbackReasons as readonly unknown[]).includes(value.fallbackReason)) &&
    (value.fallbackReason === undefined || value.execution === "offline-kernel") &&
    (value.apiHostClass === undefined || (apiHostClasses as readonly unknown[]).includes(value.apiHostClass)) &&
    (value.apiRequestAttempted === undefined || typeof value.apiRequestAttempted === "boolean") &&
    (value.apiHostClass === undefined || value.apiRequestAttempted !== undefined) &&
    (value.apiRequestAttempted !== true || value.apiHostClass !== undefined) &&
    (value.execution !== "fastapi" || value.apiHostClass === undefined || value.apiRequestAttempted === true) &&
    (value.apiRequestAttempted !== false || (value.execution === "offline-kernel" &&
      (value.fallbackReason === "request-not-allowlisted" || (value.apiHostClass === "remote" &&
        ["remote-consent-disabled", "insecure-remote-api"].includes(String(value.fallbackReason)))))) &&
    (value.apiRequestAttempted !== true || value.execution === "fastapi" || value.fallbackReason !== undefined) &&
    (value.engine === undefined || typeof value.engine === "string") &&
    (value.engineVersion === undefined || typeof value.engineVersion === "string") &&
    (value.engineRevision === undefined || typeof value.engineRevision === "string") &&
    (value.engineMetadataSource === undefined || (engineMetadataSources as readonly unknown[]).includes(value.engineMetadataSource)) &&
    (evidenceClasses as readonly unknown[]).includes(value.evidenceClass) &&
    evidenceClassMatchesExecution(value.execution, value.evidenceClass) &&
    (value.inputEvidenceClass === undefined || (inputEvidenceClasses as readonly unknown[]).includes(value.inputEvidenceClass)) &&
    (!isObject(value.assumptions) || value.assumptions.inputEvidenceClass === undefined ||
      (inputEvidenceClasses as readonly unknown[]).includes(value.assumptions.inputEvidenceClass)) &&
    (value.inputEvidenceClass === undefined || !isObject(value.assumptions) ||
      value.assumptions.inputEvidenceClass === undefined || value.inputEvidenceClass === value.assumptions.inputEvidenceClass) &&
    (value.inputEvidenceClassBasis === undefined ||
      (typeof value.inputEvidenceClassBasis === "string" && value.inputEvidenceClassBasis.trim().length > 0)) &&
    (!isObject(value.assumptions) || value.assumptions.inputEvidenceClassBasis === undefined ||
      (typeof value.assumptions.inputEvidenceClassBasis === "string" && value.assumptions.inputEvidenceClassBasis.trim().length > 0)) &&
    (value.inputEvidenceClassBasis === undefined || value.inputEvidenceClass !== undefined ||
      (isObject(value.assumptions) && value.assumptions.inputEvidenceClass !== undefined)) &&
    (!isObject(value.assumptions) || value.assumptions.inputEvidenceClassBasis === undefined ||
      value.inputEvidenceClass !== undefined || value.assumptions.inputEvidenceClass !== undefined) &&
    (value.inputEvidenceClassBasis === undefined || !isObject(value.assumptions) ||
      value.assumptions.inputEvidenceClassBasis === undefined || value.inputEvidenceClassBasis === value.assumptions.inputEvidenceClassBasis) &&
    Array.isArray(value.sourceSha256) && value.sourceSha256.every(isSha256) &&
    Object.prototype.hasOwnProperty.call(value, "result") &&
    (value.evidenceClass !== "unavailable" || (value.status === "failed" && value.execution === "fastapi" &&
      isObject(value.result) && value.result.outcome === "request_rejected")) &&
    (value.assumptions === undefined || isObject(value.assumptions));
}

function validBundleShape(value: unknown): value is PlantCaseBundle {
  if (!isObject(value) || value.schema !== plantCaseSchema ||
      typeof value.caseId !== "string" || !value.caseId.trim() ||
      !isTimestamp(value.createdAt) || !Array.isArray(value.sources) ||
      !isObject(value.record) || !isObject(value.workspaces) || !isSha256(value.bundleSha256)) return false;
  if (!value.sources.every((source) => isObject(source) &&
      typeof source.id === "string" && source.id.trim().length > 0 &&
      typeof source.name === "string" && source.name.trim().length > 0 &&
      isSha256(source.sha256) && validWindow(source.window))) return false;
  if (new Set(value.sources.map((source) => (source as CaseSource).id.trim())).size !== value.sources.length)
    return false;
  const review = isObject(value.record.review) ? value.record.review : undefined;
  const action = review && isObject(review.action) ? review.action : undefined;
  if (review && !reviewOutcomesMatchEvidence(review)) return false;
  if (action?.target !== undefined &&
      (typeof action.target !== "number" || !Number.isFinite(action.target) || action.target <= 0 || action.target > 100))
    return false;
  const workspaces = value.workspaces as Record<string, unknown>;
  const eventIds = new Set<string>();
  const validWorkspaces = workspaceNames.every((name) => {
    const record = workspaces[name];
    if (!isObject(record) || !(workspaceStatuses as readonly unknown[]).includes(record.status)) return false;
    if (record.recordedAt !== undefined && !isTimestamp(record.recordedAt)) return false;
    if (record.execution !== undefined && !(executions as readonly unknown[]).includes(record.execution)) return false;
    if (record.sourceSha256 !== undefined &&
        (!Array.isArray(record.sourceSha256) || !record.sourceSha256.every(isSha256))) return false;
    if (record.status !== "not_run") {
      if (!isObject(record.result) || !Array.isArray(record.result.history) ||
          record.result.history.length === 0 ||
          !record.result.history.every((event) => validWorkspaceEvent(event, name))) return false;
      const history = record.result.history as Record<string, unknown>[];
      for (const event of history) {
        if (eventIds.has(event.id as string)) return false;
        eventIds.add(event.id as string);
      }
      const latest = history.at(-1)!;
      if (record.recordedAt !== latest.recordedAt || record.execution !== latest.execution ||
          record.status !== latest.status || !Array.isArray(record.sourceSha256)) return false;
      const historySources = [...new Set(history.flatMap((event) => event.sourceSha256 as string[]))].map((hash) => hash.toLowerCase()).sort();
      const summarySources = [...new Set(record.sourceSha256 as string[])].map((hash) => hash.toLowerCase()).sort();
      if (JSON.stringify(historySources) !== JSON.stringify(summarySources) ||
          !Object.prototype.hasOwnProperty.call(record.result, "latest")) return false;
      try {
        if (canonical(record.result.latest) !== canonical(latest.result)) return false;
      } catch {
        return false;
      }
    }
    return true;
  });
  if (!validWorkspaces) return false;
  if (value.workspaceEventOrder !== undefined) {
    const order = value.workspaceEventOrder;
    if (!Array.isArray(order) || order.length !== eventIds.size ||
        order.some((id) => typeof id !== "string" || !eventIds.has(id)) ||
        new Set(order).size !== order.length) return false;
  }
  return true;
}

function canonical(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean")
    return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw Error("Case bundle cannot contain a non-finite number.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return "[" + value.map((entry) => entry === undefined ? "null" : canonical(entry)).join(",") + "]";
  if (typeof value === "object") {
    const object = value as Record<string, unknown>;
    return "{" + Object.keys(object).filter((key) => object[key] !== undefined).sort().map((key) =>
      JSON.stringify(key) + ":" + canonical(object[key]),
    ).join(",") + "}";
  }
  throw Error("Case bundle contains a value that is not JSON serializable.");
}

async function digest(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonical(value));
  const hash = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function unsigned(bundle: PlantCaseBundle): Omit<PlantCaseBundle, "bundleSha256"> {
  const { bundleSha256: _digest, ...body } = bundle;
  return body;
}

export async function createPlantCaseBundle(input: {
  caseId: string;
  createdAt: string;
  sources: CaseSource[];
  record: Record<string, unknown>;
  workspaces?: Partial<Record<CaseWorkspace, WorkspaceRecord>>;
  workspaceEventOrder?: string[];
}): Promise<PlantCaseBundle> {
  if (!input.caseId.trim()) throw Error("A case ID is required.");
  if (!isTimestamp(input.createdAt)) throw Error("Case timestamp must be ISO-compatible.");
  for (const source of input.sources) {
    if (!isSha256(source.sha256)) throw Error("Every source needs a SHA-256 fingerprint.");
  }
  const workspaces = Object.fromEntries(workspaceNames.map((name) => [
    name,
    input.workspaces?.[name] ?? { status: "not_run" as const },
  ])) as Record<CaseWorkspace, WorkspaceRecord>;
  const events = workspaceNames.flatMap((name) => {
    const result = workspaces[name].result as { history?: Record<string, unknown>[] } | undefined;
    return Array.isArray(result?.history) ? result.history : [];
  });
  const eventOrder = input.workspaceEventOrder ?? events
    .map((event, index) => ({ id: String(event.id), recordedAt: String(event.recordedAt ?? ""), index }))
    .sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt) || a.index - b.index)
    .map((event) => event.id);
  const body = {
    schema: plantCaseSchema,
    caseId: input.caseId,
    createdAt: input.createdAt,
    sources: input.sources,
    record: input.record,
    workspaces,
    workspaceEventOrder: eventOrder,
  };
  const candidate = { ...body, bundleSha256: "0".repeat(64) };
  if (!validBundleShape(candidate)) throw Error("Plant Case Bundle fields do not match the v1 contract.");
  return { ...body, bundleSha256: await digest(body) };
}

export async function verifyPlantCaseBundle(bundle: PlantCaseBundle): Promise<boolean> {
  if (!validBundleShape(bundle)) return false;
  try {
    return (await digest(unsigned(bundle))) === bundle.bundleSha256.toLowerCase();
  } catch {
    return false;
  }
}

export async function parsePlantCaseBundle(input: string): Promise<PlantCaseBundle> {
  let value: unknown;
  try {
    value = JSON.parse(input);
  } catch {
    throw Error("Plant Case Bundle is not valid JSON.");
  }
  if (!isObject(value)) throw Error("Plant Case Bundle must be a JSON object.");
  const bundle = value as PlantCaseBundle;
  if (bundle.schema !== plantCaseSchema) throw Error("Unsupported Plant Case Bundle schema.");
  if (!validBundleShape(bundle))
    throw Error("Plant Case Bundle is missing required case fields.");
  if (!(await verifyPlantCaseBundle(bundle))) throw Error("Plant Case Bundle SHA-256 does not verify.");
  return bundle;
}

function handoffNumber(value: unknown): string {
  return typeof value === "number" && Number.isFinite(value) ? value.toFixed(2) : "unavailable";
}

function handoffRange(value: unknown): string {
  if (!Array.isArray(value)) return "unavailable";
  const numbers = value.filter((entry): entry is number => typeof entry === "number" && Number.isFinite(entry));
  if (!numbers.length) return "unavailable";
  let min = Infinity;
  let max = -Infinity;
  for (const number of numbers) {
    min = Math.min(min, number);
    max = Math.max(max, number);
  }
  return `${min.toFixed(2)} to ${max.toFixed(2)} (${numbers.length} values)`;
}

export function plantCaseHandoff(bundle: PlantCaseBundle): string {
  const review = bundle.record.review as Record<string, unknown> | undefined;
  const baseline = review?.baseline as Record<string, unknown> | undefined;
  const baselineWindow = baseline?.window as Record<string, unknown> | undefined;
  const baselineMapping = baseline?.mapping && typeof baseline.mapping === "object"
    ? baseline.mapping as Record<string, unknown> : undefined;
  const advice = review?.advice as Record<string, unknown> | undefined;
  const shadow = review?.shadow as Record<string, unknown> | undefined;
  const independent = shadow?.independent && typeof shadow.independent === "object"
    ? shadow.independent as Record<string, unknown> : undefined;
  const action = review?.action as Record<string, unknown> | undefined;
  const hypotheses = Array.isArray(advice?.hypotheses)
    ? advice.hypotheses.filter((item): item is Record<string, unknown> =>
      item !== null && typeof item === "object" && !Array.isArray(item))
    : [];
  const checks = Array.isArray(review?.checks) ? review.checks as Record<string, unknown>[] : [];
  const evidenceRecords = [
    ...(review?.baseline && typeof review.baseline === "object"
      ? [review.baseline as Record<string, unknown>] : []),
    ...checks.flatMap((check) => check.evidence && typeof check.evidence === "object"
      ? [check.evidence as Record<string, unknown>] : []),
  ];
  const registeredSourceHashes = new Set(bundle.sources.map((source) => source.sha256.toLowerCase()));
  const sourcesByHash = new Map<string, number>();
  for (const source of bundle.sources) {
    const hash = source.sha256.toLowerCase();
    sourcesByHash.set(hash, (sourcesByHash.get(hash) ?? 0) + 1);
  }
  const evidenceByHash = new Map<string, Record<string, unknown>[]>();
  for (const evidence of evidenceRecords) {
    const hash = typeof evidence.sha256 === "string" ? evidence.sha256.toLowerCase() : "";
    if (!isSha256(hash)) continue;
    const matches = evidenceByHash.get(hash) ?? [];
    matches.push(evidence);
    evidenceByHash.set(hash, matches);
  }
  const sourceWindowsByHash = new Map<string, Set<string>>();
  for (const source of bundle.sources) {
    const hash = source.sha256.toLowerCase();
    const windows = sourceWindowsByHash.get(hash) ?? new Set<string>();
    windows.add(canonical(source.window ?? null));
    sourceWindowsByHash.set(hash, windows);
  }
  const ambiguousSourceHashes = [...sourceWindowsByHash]
    .filter(([, windows]) => windows.size > 1)
    .map(([hash]) => hash)
    .filter((hash) => workspaceNames.some((name) => {
      const result = bundle.workspaces[name].result as { history?: Record<string, unknown>[] } | undefined;
      return (result?.history ?? []).some((event) =>
        Array.isArray(event.sourceSha256) && event.sourceSha256.some((entry) =>
          typeof entry === "string" && entry.toLowerCase() === hash));
    }))
    .sort();
  const unregisteredSourceHashes = [...new Set(workspaceNames.flatMap((name) => {
    const result = bundle.workspaces[name].result as { history?: Record<string, unknown>[] } | undefined;
    return (result?.history ?? []).flatMap((event) =>
      Array.isArray(event.sourceSha256)
        ? event.sourceSha256.filter((hash): hash is string => typeof hash === "string" && !registeredSourceHashes.has(hash.toLowerCase()))
        : [],
    );
  }))].sort();
  const workspaceScopeLines = workspaceNames.flatMap((name) => {
    const result = bundle.workspaces[name].result as { history?: Record<string, unknown>[] } | undefined;
    return (result?.history ?? []).map((event) => {
      const assumptions = event.assumptions && typeof event.assumptions === "object"
        ? event.assumptions as Record<string, unknown> : undefined;
      const hashes = Array.isArray(event.sourceSha256)
        ? event.sourceSha256.filter((hash): hash is string => typeof hash === "string") : [];
      const sourceRef = hashes.length ? hashes.map((hash) => hash.slice(0, 12)).join(", ") : "no file fingerprint";
      const inputClass = typeof event.inputEvidenceClass === "string"
        ? event.inputEvidenceClass
        : typeof assumptions?.inputEvidenceClass === "string" ? assumptions.inputEvidenceClass : "not recorded";
      const inputClassBasis = typeof event.inputEvidenceClassBasis === "string"
        ? event.inputEvidenceClassBasis
        : typeof assumptions?.inputEvidenceClassBasis === "string" ? assumptions.inputEvidenceClassBasis : "basis not recorded";
      const engine = typeof event.engine === "string"
        ? `${event.engine} v${String(event.engineVersion ?? "unknown")} revision ${String(event.engineRevision ?? "unreleased")}${event.engineMetadataSource === "configured-api-headers" ? " (metadata reported by configured API; not independently authenticated)" : event.engineMetadataSource === "frontend-package" ? " (metadata from local frontend package)" : ""}`
        : `${String(event.execution ?? "engine unknown")} · version unavailable`;
      const fallback = typeof event.fallbackReason === "string" ? ` · offline reason ${event.fallbackReason}` : "";
      const apiUse = typeof event.apiHostClass === "string"
        ? ` · ${event.apiHostClass} API request ${event.apiRequestAttempted === true ? "attempted" : "not attempted"}` : "";
      const result = event.result && typeof event.result === "object" ? event.result as Record<string, unknown> : undefined;
      const outcome = result?.outcome === "request_rejected"
        ? ` · request rejected HTTP ${String(result.httpStatus ?? "unknown")}` : "";
      const resultEvidence = result?.outcome === "request_rejected"
        ? "diagnosis result unavailable"
        : `result evidence ${String(event.evidenceClass ?? "class unknown")}`;
      const execution = event.execution === "fastapi" && event.engineMetadataSource === "configured-api-headers" ? "configured API" : String(event.execution ?? "engine unknown");
      return `  ${name} · ${String(event.recordedAt ?? "time unavailable")} · ${String(event.status ?? "status unknown")} · ${execution} · ${resultEvidence} · input evidence ${inputClass} (${inputClassBasis}) · ${engine}${apiUse}${fallback}${outcome} · ${sourceRef} · ${String(assumptions?.inputScope ?? "input scope not recorded")}`;
    });
  });
  const lines = [
    "Plant Case Handoff · " + bundle.caseId,
    "Bundle schema · " + bundle.schema,
    "Created · " + bundle.createdAt,
    "Bundle SHA-256 (content integrity only; no author signature or site-approval proof) · " + bundle.bundleSha256,
    ...(typeof bundle.record.loop === "string" ? ["Asset / loop · " + bundle.record.loop] : []),
    ...(baselineWindow ? [
      "Baseline window · " + String(baselineWindow.sampleOrder
        ? `samples ${baseline?.firstSample ?? 1}–${baseline?.lastSample ?? baselineWindow.count}`
        : `${new Date(Number(baselineWindow.start)).toISOString()} through ${new Date(Number(baselineWindow.end)).toISOString()}`),
    ] : []),
    ...(baselineMapping ? [
      "Actuator signal roles",
      `  Controller output request · ${String(baselineMapping.request ?? "unmapped")} · ${baseline?.requestInPercent === true ? "percent" : "source units"}`,
      `  Selected command · ${String(baselineMapping.selected ?? "unmapped")} · percent`,
      `  Measured stem travel · ${String(baselineMapping.stem ?? "unmapped")} · percent`,
    ] : []),
    ...(typeof advice?.disposition === "string" ? ["Advice disposition · " + advice.disposition] : []),
    "Competing explanations and falsifying checks",
    ...(hypotheses.length ? hypotheses.map((hypothesis) =>
      `  ${String(hypothesis.name ?? "Explanation unavailable")} · ${String(hypothesis.evidence ?? "Evidence not recorded")} · next check: ${String(hypothesis.test ?? "not recorded")}`)
      : ["  Explanations not recorded."]),
    ...(typeof advice?.action === "string" ? ["Suggested first check · " + advice.action] : []),
    ...(typeof independent?.firstCheck === "string"
      ? [`Independent first check · ${String(independent.reviewer ?? "reviewer not recorded")} · ${independent.firstCheck} · ${String(independent.recordedAt ?? "time unavailable")}`]
      : ["Independent first check · not recorded"]),
    ...(typeof action?.taken === "string" ? [
      "Recorded action · " + action.taken,
      `Decision owner · ${String(action.owner ?? "not recorded")} · ${typeof action.time === "number" && Number.isFinite(action.time) && Number.isFinite(new Date(action.time).getTime()) ? new Date(action.time).toISOString() : "time unavailable"}`,
      ...(typeof action.finding === "string" ? ["Finding · " + action.finding] : []),
      ...(typeof action.target === "number" ? ["Predeclared target · " + action.target + "% reduction in mean absolute tracking error"] : []),
    ] : ["Recorded action · Open / not recorded"]),
    ...(checks.length ? checks.flatMap((check) => {
      const outcome = check.outcome as Record<string, unknown> | undefined;
      const evidence = check.evidence as Record<string, unknown> | undefined;
      const driftAudit = check.driftAudit as Record<string, unknown> | undefined;
      const driftResult = driftAudit?.result && typeof driftAudit.result === "object"
        ? driftAudit.result as Record<string, unknown> : undefined;
      return [
        `Follow-up · ${String(evidence?.name ?? "unnamed")} · ${String(outcome?.status ?? "unknown")}`,
        ...(typeof outcome?.reason === "string" ? [`  Assessment · ${outcome.reason}`] : []),
        ...(typeof outcome?.change === "number" && Number.isFinite(outcome.change)
          ? [`  Observed reduction · ${outcome.change.toFixed(1)}%`] : ["  Observed reduction · unavailable / inconclusive"]),
        ...(typeof check.observation === "string" && check.observation.trim()
          ? [`  Shift observation · ${check.observation}`] : []),
        ...(driftResult ? [
          `  Drift comparability · ${driftResult.comparable === true ? "comparable" : "non-comparable"}`,
          ...(typeof driftResult.plainExplanation === "string" ? [`  Drift assessment · ${driftResult.plainExplanation}`] : []),
          ...(typeof driftAudit?.recordedAt === "string" ? [`  Drift audit recorded · ${driftAudit.recordedAt}`] : []),
        ] : []),
      ];
    }) : [action ? "Follow-up · Open / awaiting comparable evidence" : "Follow-up · Not started; no action recorded"]),
    "",
    "Cross-workspace event sequence",
    ...((bundle.workspaceEventOrder ?? []).map((id, index) => {
      const event = workspaceNames.flatMap((name) => {
        const result = bundle.workspaces[name].result as { history?: Record<string, unknown>[] } | undefined;
        return Array.isArray(result?.history) ? result.history : [];
      }).find((entry) => entry.id === id);
      const result = event?.result && typeof event.result === "object" ? event.result as Record<string, unknown> : undefined;
      const outcome = result?.outcome === "request_rejected"
        ? ` · request rejected HTTP ${String(result.httpStatus ?? "unknown")}` : "";
      const execution = event?.execution === "fastapi" && event.engineMetadataSource === "configured-api-headers"
        ? "configured API" : String(event?.execution ?? "execution unknown");
      return `${index + 1}. ${String(event?.workspace ?? "unknown")} · ${String(event?.recordedAt ?? "time unavailable")} · ${String(event?.status ?? "unknown")} · ${execution}${outcome}`;
    })),
    "",
    "Workspace analysis scope",
    ...(workspaceScopeLines.length ? workspaceScopeLines : ["No linked workspace analyses."]),
    "",
    "Source evidence",
    "Historian source payloads are not embedded in this handoff. It carries source names, bounds, and SHA-256 fingerprints only; retrieve originals under the site's approved storage policy.",
    ...(ambiguousSourceHashes.length ? [
      "Workspace events reference these file fingerprints, but each fingerprint maps to multiple registered windows. Review the event input scope and source register before treating a specific window as linked:",
      ...ambiguousSourceHashes.map((hash) => `  SHA-256 ${hash}`),
    ] : []),
    ...(bundle.sources.length
      ? bundle.sources.flatMap((source) => {
        const hash = source.sha256.toLowerCase();
        const matchingEvidence = evidenceByHash.get(hash) ?? [];
        // Quality belongs to a source only when its exact content fingerprint
        // identifies one registered source and one review evidence record.
        // Array position and shared-file windows are not identity.
        const evidence = sourcesByHash.get(hash) === 1 && matchingEvidence.length === 1
          ? matchingEvidence[0] : undefined;
        const quality = evidence?.window && typeof evidence.window === "object"
          ? evidence.window as Record<string, unknown> : undefined;
        const window = source.window;
        const bounds = window?.firstSample !== undefined || window?.lastSample !== undefined
          ? `samples ${window.firstSample ?? "?"}–${window.lastSample ?? "?"}${window.sourceSamples !== undefined ? ` of ${window.sourceSamples}` : ""}`
          : window?.start || window?.end
            ? `${window.start ?? "start unknown"} through ${window.end ?? "end unknown"}`
            : "source file bounds not stored; check workspace analysis scope";
        const auto = typeof quality?.autoCount === "number" && typeof quality?.count === "number"
          ? `${quality.autoCount} usable AUTO samples of ${quality.count}` : "usable AUTO sample count unavailable";
        const coverage = typeof quality?.coverage === "number" && Number.isFinite(quality.coverage)
          ? `${(quality.coverage * 100).toFixed(2)}% of elapsed time covered` : "elapsed-time coverage unavailable";
        const bad = typeof quality?.badCount === "number" ? `${quality.badCount} quality-rejected samples` : "quality-rejected sample count unavailable";
        const feedback = typeof quality?.feedbackCount === "number"
          ? `${quality.feedbackCount} measured-travel samples${quality.missingTravel === true ? " · feedback appears insufficient" : ""}`
          : "measured-travel sample count unavailable";
        const qualityMapping = quality?.qualityMapped === true ? "quality flag mapped" : "quality flag not mapped";
        return [
          `${source.name} · SHA-256 ${source.sha256}`,
          `  Window · ${bounds}`,
          `  Data limits · ${auto}; ${coverage}; ${bad}; ${qualityMapping}; ${feedback}`,
        ];
      })
      : ["No source files recorded."]),
    ...(unregisteredSourceHashes.length
      ? ["Workspace fingerprints missing from the source register · review before relying on these results",
        ...unregisteredSourceHashes.map((hash) => `  SHA-256 ${hash}`)]
      : []),
    "",
    "Linked workspace status",
    ...workspaceNames.flatMap((name) => {
      const workspace = bundle.workspaces[name];
      const record = workspace.result as Record<string, unknown> | undefined;
      const latest = record?.latest && typeof record.latest === "object"
        ? record.latest as Record<string, unknown>
        : record;
      const result = latest?.result && typeof latest.result === "object"
        ? latest.result as Record<string, unknown>
        : latest;
      const constraints = name === "safety" ? [
        `  Simulated PV ceiling · ${handoffNumber(result?.safetyHi)} · alpha ${handoffNumber(result?.alpha)}`,
        `  Simulated PV peak · ${handoffNumber(result?.controlOsMaxPv)} · violations ${String(result?.controlOsViolations ?? "unavailable")} · shield interventions ${String(result?.cbfInterventions ?? "unavailable")}`,
        `  Simulated controller request uNom range · ${handoffRange(result?.uNom)}`,
        `  Simulated selected safe output uSafe range · ${handoffRange(result?.uSafe)} · no plant command issued`,
      ] : name === "economic" ? [
        `  Optimization horizon · ${String(result?.horizonHours ?? "unavailable")} hours · Layer C reserve floor ${handoffNumber(result?.reserveFloor)}`,
        `  Contingency · hour ${String(result?.contingencyHour ?? "unavailable")} · draw ${handoffNumber(result?.contingencyDraw)}`,
        `  Modelled minimum state of charge · unshielded ${handoffNumber(result?.unshieldedMinSoc)} · shielded ${handoffNumber(result?.shieldedMinSoc)}`,
        `  Modelled shortfall · unshielded ${handoffNumber(result?.unshieldedShortfall)} · shielded ${handoffNumber(result?.shieldedShortfall)}`,
        `  Modelled dispatch movement range · unshielded ${handoffRange(result?.movesUnshielded)} · shielded ${handoffRange(result?.movesShielded)}`,
        `  Modelled trip · unshielded ${String(result?.unshieldedTrip ?? "unknown")} · shielded ${String(result?.shieldedTrip ?? "unknown")}`,
      ] : [];
      return [
        `${name} · ${workspace.status}${workspace.execution ? ` · ${workspace.execution}` : ""}`,
        ...(workspace.sourceSha256?.length ? [`  Source SHA-256 · ${workspace.sourceSha256.join(", ")}`] : []),
        ...(typeof result?.plainExplanation === "string" ? [`  ${result.plainExplanation}`] : []),
        ...constraints,
        ...(Array.isArray(result?.links) ? result.links.map((link) => {
          const item = link as Record<string, unknown>;
          return `  ${String(item.source ?? "?")} → ${String(item.target ?? "?")} · ${String(item.relation ?? "attribution")}`;
        }) : []),
      ];
    }),
    "",
    "This bundle contains decision support and recorded evidence. Plant personnel retain operational authority.",
    "A simulated, replayed or historical result does not establish field effectiveness.",
  ];
  return lines.join("\n") + "\n";
}

export function canonicalPlantCaseJson(bundle: PlantCaseBundle): string {
  return JSON.stringify(bundle, null, 2) + "\n";
}

export const plantCaseHistorySchema = "control-os.plant-case-history.v1" as const;
export const maxPlantCaseHistoryBytes = maxPlantCaseBundleBytes;

export function assertPlantCaseHistorySize(size: number): void {
  if (!Number.isSafeInteger(size) || size < 0 || size > maxPlantCaseHistoryBytes)
    throw Error("Use a Plant Case history under 32 MB.");
}

export type PlantCaseHistoryChange = {
  kind: "origin" | "correction";
  recordedAt: string;
  actorRole: string;
  reason: string;
};

export type PlantCaseRevision = {
  sequence: number;
  bundle: PlantCaseBundle;
  supersedesBundleSha256: string | null;
  change: PlantCaseHistoryChange;
  changedPaths: string[];
  revisionSha256: string;
};

export type PlantCaseHistory = {
  schema: typeof plantCaseHistorySchema;
  caseId: string;
  revisions: PlantCaseRevision[];
  historySha256: string;
};

function pointer(path: string[], key: string | number): string[] {
  return [...path, String(key).replaceAll("~", "~0").replaceAll("/", "~1")];
}

function differencePaths(before: unknown, after: unknown, path: string[] = []): string[] {
  if (canonical(before) === canonical(after)) return [];
  if (Array.isArray(before) && Array.isArray(after)) {
    const paths: string[] = [];
    for (let index = 0; index < Math.max(before.length, after.length); index += 1) {
      if (index >= before.length || index >= after.length) paths.push("/" + pointer(path, index).join("/"));
      else paths.push(...differencePaths(before[index], after[index], pointer(path, index)));
    }
    return paths;
  }
  if (isObject(before) && isObject(after)) {
    const paths: string[] = [];
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    for (const key of [...keys].sort()) {
      if (path.length === 0 && key === "bundleSha256") continue;
      if (!Object.prototype.hasOwnProperty.call(before, key) || !Object.prototype.hasOwnProperty.call(after, key))
        paths.push("/" + pointer(path, key).join("/"));
      else paths.push(...differencePaths(before[key], after[key], pointer(path, key)));
    }
    return paths;
  }
  return [path.length ? "/" + path.join("/") : "/"];
}

function validHistoryChange(value: unknown, kind: PlantCaseHistoryChange["kind"]): value is PlantCaseHistoryChange {
  return isObject(value) && value.kind === kind && typeof value.recordedAt === "string" &&
    isTimestamp(value.recordedAt) && typeof value.actorRole === "string" && value.actorRole.trim().length > 0 &&
    typeof value.reason === "string" && value.reason.trim().length >= 8;
}

async function sealPlantCaseRevision(input: Omit<PlantCaseRevision, "revisionSha256">): Promise<PlantCaseRevision> {
  return { ...input, revisionSha256: await digest(input) };
}

async function sealPlantCaseHistory(input: Omit<PlantCaseHistory, "historySha256">): Promise<PlantCaseHistory> {
  return { ...input, historySha256: await digest(input) };
}

/** Wrap a v1 case and state that its prior revision history and author identity are unavailable. */
export async function createPlantCaseHistory(bundle: PlantCaseBundle, options: {
  recordedAt?: string;
  actorRole?: string;
  reason?: string;
} = {}): Promise<PlantCaseHistory> {
  if (!(await verifyPlantCaseBundle(bundle))) throw Error("The origin Plant Case bundle does not verify.");
  const change: PlantCaseHistoryChange = {
    kind: "origin",
    recordedAt: options.recordedAt ?? new Date().toISOString(),
    actorRole: options.actorRole?.trim() || "unattributed",
    reason: options.reason?.trim() || "Wrapped v1 Plant Case; prior revision history and authenticated authorship are unavailable.",
  };
  if (!validHistoryChange(change, "origin")) throw Error("The Plant Case history origin record is invalid.");
  const revision = await sealPlantCaseRevision({
    sequence: 1,
    bundle,
    supersedesBundleSha256: null,
    change,
    changedPaths: [],
  });
  return sealPlantCaseHistory({ schema: plantCaseHistorySchema, caseId: bundle.caseId, revisions: [revision] });
}

/** Append a corrected immutable bundle and preserve every earlier revision in the portable history. */
export async function appendPlantCaseCorrection(history: PlantCaseHistory, bundle: PlantCaseBundle,
  correction: Omit<PlantCaseHistoryChange, "kind">): Promise<PlantCaseHistory> {
  if (!(await verifyPlantCaseHistory(history))) throw Error("The existing Plant Case history does not verify.");
  if (!(await verifyPlantCaseBundle(bundle))) throw Error("The corrected Plant Case bundle does not verify.");
  const previous = history.revisions.at(-1)!;
  if (bundle.caseId !== history.caseId || bundle.caseId !== previous.bundle.caseId)
    throw Error("A correction must preserve the exact case ID.");
  if (bundle.bundleSha256.toLowerCase() === previous.bundle.bundleSha256.toLowerCase())
    throw Error("A correction must create a changed Plant Case bundle.");
  const change: PlantCaseHistoryChange = { ...correction, kind: "correction" };
  if (!validHistoryChange(change, "correction") ||
      parseOffsetIsoTimestamp(change.recordedAt)! < parseOffsetIsoTimestamp(previous.change.recordedAt)!)
    throw Error("A correction needs a valid, chronologically ordered timestamp, role, and reason.");
  const changedPaths = differencePaths(previous.bundle, bundle).sort();
  if (!changedPaths.length) throw Error("A correction must change Plant Case content.");
  const revision = await sealPlantCaseRevision({
    sequence: previous.sequence + 1,
    bundle,
    supersedesBundleSha256: previous.bundle.bundleSha256.toLowerCase(),
    change,
    changedPaths,
  });
  return sealPlantCaseHistory({ schema: plantCaseHistorySchema, caseId: history.caseId,
    revisions: [...history.revisions, revision] });
}

export async function verifyPlantCaseHistory(value: unknown): Promise<boolean> {
  if (!isObject(value) || value.schema !== plantCaseHistorySchema || typeof value.caseId !== "string" ||
      !value.caseId.trim() || !Array.isArray(value.revisions) || value.revisions.length === 0 ||
      typeof value.historySha256 !== "string" || !isSha256(value.historySha256)) return false;
  const history = value as unknown as PlantCaseHistory;
  let previous: PlantCaseRevision | undefined;
  for (let index = 0; index < history.revisions.length; index += 1) {
    const revision = history.revisions[index];
    if (!isObject(revision) || revision.sequence !== index + 1 || !isObject(revision.bundle) ||
        revision.bundle.caseId !== history.caseId || !(await verifyPlantCaseBundle(revision.bundle)) ||
        !isSha256(revision.revisionSha256) || !Array.isArray(revision.changedPaths) ||
        !revision.changedPaths.every((path) => typeof path === "string" && path.startsWith("/"))) return false;
    const { revisionSha256: _revisionHash, ...revisionBody } = revision;
    if (await digest(revisionBody) !== revision.revisionSha256.toLowerCase()) return false;
    if (!previous) {
      if (revision.sequence !== 1 || revision.supersedesBundleSha256 !== null ||
          revision.changedPaths.length !== 0 || !validHistoryChange(revision.change, "origin")) return false;
    } else {
      if (revision.supersedesBundleSha256 !== previous.bundle.bundleSha256.toLowerCase() ||
          !validHistoryChange(revision.change, "correction") ||
          parseOffsetIsoTimestamp(revision.change.recordedAt)! < parseOffsetIsoTimestamp(previous.change.recordedAt)!) return false;
      const expected = differencePaths(previous.bundle, revision.bundle).sort();
      if (canonical(expected) !== canonical(revision.changedPaths)) return false;
    }
    previous = revision;
  }
  const { historySha256: _historyHash, ...historyBody } = history;
  return await digest(historyBody) === history.historySha256.toLowerCase();
}

export async function parsePlantCaseHistory(input: string): Promise<PlantCaseHistory> {
  let value: unknown;
  try { value = JSON.parse(input); }
  catch { throw Error("Plant Case history is not valid JSON."); }
  if (!isObject(value) || value.schema !== plantCaseHistorySchema)
    throw Error("Unsupported Plant Case history schema.");
  if (!(await verifyPlantCaseHistory(value))) throw Error("Plant Case history lineage or SHA-256 does not verify.");
  return value as unknown as PlantCaseHistory;
}
