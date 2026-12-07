import frontendPackage from "../../package.json" with { type: "json" };

export type Run = {
  lab_id: string;
  topic: string;
  fundamental_limit: string;
  plain_explanation: string;
  metrics: Record<string, number | boolean>;
  t: number[];
  naive_series: (number | null)[];
  control_os_series: (number | null)[];
  limit_line: (number | null)[];
  channels: Record<string, number[]>;
  experiment: {
    parameter: string;
    default: number;
    value: number;
    min: number;
    max: number;
    axis: string;
    signal: string;
  };
};
export type Card = {
  id: string;
  title: string;
  layer_1_plain_answer: string;
  revision_data: { review_status: string; claims_allowed: boolean };
  why_ladder: { disproof_test: string; simple_picture: string };
};
export type Catalog = {
  cards: Card[];
  papers: { title: string; url: string; pin: string }[];
  labs: { lab_id: string; topic: string; fundamental_limit: string }[];
};
export type Tick = {
  t: number;
  state: {
    soc: number;
    reserve_floor: number;
    fault: string;
    mahalanobis: number;
    vm_gate: string;
  };
  os_mode: string;
  u_nom: number;
  u_safe: number;
  cbf_intervened: boolean;
  clamped: boolean;
  active_limit: string | null;
};

export const origin =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const remoteDiagnosisConsentKey = `control-os.remote-diagnosis.v1:${origin}`;
let sessionRemoteDiagnosisConsent: boolean | undefined;
const remoteDemoTrafficConsentKey = `control-os.remote-demo-traffic.v1:${origin}`;
let sessionRemoteDemoTrafficConsent: boolean | undefined;

function remoteDiagnosisConsentStorageKey(): string {
  try {
    const base = typeof window === "undefined" ? "http://localhost" : window.location.origin;
    return `control-os.remote-diagnosis.v1:${new URL(origin, base).origin}`;
  } catch {
    return remoteDiagnosisConsentKey;
  }
}

function remoteDemoTrafficConsentStorageKey(): string {
  try {
    const base = typeof window === "undefined" ? "http://localhost" : window.location.origin;
    return `control-os.remote-demo-traffic.v1:${new URL(origin, base).origin}`;
  } catch {
    return remoteDemoTrafficConsentKey;
  }
}

function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return normalized === "localhost" || normalized === "127.0.0.1" || normalized === "[::1]" || normalized === "::1";
}

export function isLocalApiOrigin(): boolean {
  try {
    const base = typeof window === "undefined" ? "http://localhost" : window.location.origin;
    return isLoopbackHostname(new URL(origin, base).hostname);
  } catch {
    return false;
  }
}

export function isDiagnosisTransportSecure(apiOrigin = origin): boolean {
  try {
    const base = typeof window === "undefined" ? "http://localhost" : window.location.origin;
    const target = new URL(apiOrigin, base);
    return isLoopbackHostname(target.hostname) || target.protocol === "https:";
  } catch {
    return false;
  }
}

export function isApiTransportSecure(apiOrigin = origin): boolean {
  return isDiagnosisTransportSecure(apiOrigin);
}

export function remoteDiagnosisEnabled(): boolean {
  if (isLocalApiOrigin()) return true;
  if (sessionRemoteDiagnosisConsent !== undefined) return sessionRemoteDiagnosisConsent;
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(remoteDiagnosisConsentStorageKey()) === "enabled";
  } catch {
    return false;
  }
}

export function setRemoteDiagnosisEnabled(enabled: boolean): void {
  if (isLocalApiOrigin()) {
    sessionRemoteDiagnosisConsent = undefined;
    return;
  }
  try {
    if (typeof localStorage === "undefined") {
      sessionRemoteDiagnosisConsent = enabled;
      return;
    }
    if (enabled) localStorage.setItem(remoteDiagnosisConsentStorageKey(), "enabled");
    else localStorage.removeItem(remoteDiagnosisConsentStorageKey());
    sessionRemoteDiagnosisConsent = undefined;
  } catch {
    // Keep explicit session consent if persistence is unavailable; an explicit off still wins.
    sessionRemoteDiagnosisConsent = enabled;
  }
}

export function remoteDemoTrafficEnabled(): boolean {
  if (isLocalApiOrigin()) return true;
  if (sessionRemoteDemoTrafficConsent !== undefined) return sessionRemoteDemoTrafficConsent;
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(remoteDemoTrafficConsentStorageKey()) === "enabled";
  } catch {
    return false;
  }
}

export function setRemoteDemoTrafficEnabled(enabled: boolean): void {
  if (isLocalApiOrigin()) {
    sessionRemoteDemoTrafficConsent = undefined;
    return;
  }
  try {
    if (typeof localStorage === "undefined") {
      sessionRemoteDemoTrafficConsent = enabled;
      return;
    }
    if (enabled) localStorage.setItem(remoteDemoTrafficConsentStorageKey(), "enabled");
    else localStorage.removeItem(remoteDemoTrafficConsentStorageKey());
    sessionRemoteDemoTrafficConsent = undefined;
  } catch {
    // Keep explicit session consent if persistence is unavailable; an explicit off still wins.
    sessionRemoteDemoTrafficConsent = enabled;
  }
}

export function refreshRemoteConsentFromStorage(): { diagnosis: boolean; demoTraffic: boolean } {
  sessionRemoteDiagnosisConsent = undefined;
  sessionRemoteDemoTrafficConsent = undefined;
  return { diagnosis: remoteDiagnosisEnabled(), demoTraffic: remoteDemoTrafficEnabled() };
}

export type DiagnosisExecution = "fastapi" | "offline-kernel";
export type DiagnosisFallbackReason = "remote-consent-disabled" | "insecure-remote-api" | "request-not-allowlisted" | "api-unavailable" | "api-error" | "incompatible-response";
export type DiagnosisApiHostClass = "local" | "remote";
export type DiagnosisEngineMetadataSource = "frontend-package" | "configured-api-headers";
export type DiagnosisProvenance = {
  engine: string;
  engineVersion: string;
  engineRevision: string;
  engineMetadataSource: DiagnosisEngineMetadataSource;
  apiHostClass: DiagnosisApiHostClass;
  apiRequestAttempted: boolean;
};
export class DiagnosisRejectedError extends Error {
  readonly route: string;
  readonly status: number;
  readonly engineVersion: string;
  readonly engineRevision: string;
  readonly engineMetadataSource = "configured-api-headers" as const;
  readonly apiHostClass: DiagnosisApiHostClass;

  constructor(
    route: string,
    status: number,
    engineVersion: string,
    engineRevision: string,
    apiHostClass: DiagnosisApiHostClass,
  ) {
    super(`Diagnosis rejected (${status}).`);
    this.name = "DiagnosisRejectedError";
    this.route = route;
    this.status = status;
    this.engineVersion = engineVersion;
    this.engineRevision = engineRevision;
    this.apiHostClass = apiHostClass;
  }
}
const frontendRevision = process.env.NEXT_PUBLIC_CONTROL_OS_BUILD_REVISION || "unreleased";

/** Reviewed outbound fields for routes that may receive remote diagnosis data. */
const reviewedFields = (required: string[], optional?: string[]) => Object.freeze({
  required: Object.freeze(required),
  ...(optional ? { optional: Object.freeze(optional) } : {}),
});
export const DIAGNOSIS_REQUEST_FIELD_CONTRACT: Readonly<Record<string, { required: readonly string[]; optional?: readonly string[] }>> = Object.freeze({
  rga: reviewedFields(["G", "feed_step_pct"]),
  lpm: reviewedFields(["u", "y", "manual", "u_min", "u_max"], ["disturbance"]),
  excitation: reviewedFields(["u_series", "y_series"]),
  "cross-loop": reviewedFields(["loops", "max_lag"]),
  counterfactual: reviewedFields(["upstream_pv", "downstream_pv", "downstream_sp", "lead_samples", "safety_hi", "u_min", "u_max"]),
  drift: reviewedFields(["baseline_pv", "baseline_sp", "current_pv", "current_sp"], ["baseline_op", "current_op"]),
  "safety-shield": reviewedFields(["pv", "sp", "safety_hi", "tau", "alpha", "u_min", "u_max"]),
  "economic-dispatch": reviewedFields(["prices", "soc", "reserve", "max_move", "ramp", "contingency_hour", "contingency_draw"]),
});

function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  return Object.values(Object.getOwnPropertyDescriptors(value)).every((descriptor) => "value" in descriptor);
}

function isFiniteSeries(value: unknown): value is number[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return false;
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const names = Object.getOwnPropertyNames(value).filter((key) => key !== "length");
  return names.length === value.length && names.every((key) => /^\d+$/.test(key)) &&
    Array.from({ length: value.length }, (_, index) => descriptors[String(index)]?.value)
      .every((sample) => typeof sample === "number" && Number.isFinite(sample));
}

function isFiniteOrNull(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function safeJsonObject(entries: Record<string, unknown>): Record<string, unknown> {
  const result = Object.create(null) as Record<string, unknown>;
  for (const [key, value] of Object.entries(entries))
    Object.defineProperty(result, key, { value, enumerable: true, writable: false, configurable: false });
  return result;
}

function copySeries(value: unknown): number[] {
  const copy: number[] = [];
  const descriptors = Object.getOwnPropertyDescriptors(value as number[]);
  for (let index = 0; index < (value as number[]).length; index += 1) copy.push(descriptors[String(index)].value as number);
  return copy;
}

function serializeSafeJson(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "number" || typeof value === "string" || typeof value === "boolean") {
    const encoded = JSON.stringify(value);
    if (encoded !== undefined) return encoded;
  }
  if (Array.isArray(value)) {
    const items: string[] = [];
    for (let index = 0; index < value.length; index += 1) items.push(serializeSafeJson(Object.getOwnPropertyDescriptor(value, String(index))!.value));
    return `[${items.join(",")}]`;
  }
  if (value !== null && typeof value === "object" && (Object.getPrototypeOf(value) === null || Object.getPrototypeOf(value) === Object.prototype)) {
    const entries = Object.entries(value as Record<string, unknown>)
      .map(([key, child]) => `${JSON.stringify(key)}:${serializeSafeJson(child)}`);
    return `{${entries.join(",")}}`;
  }
  throw Error("Diagnosis request contains a value outside the reviewed JSON contract.");
}

/** Keep remote request bodies to the reviewed numeric fields in REMOTE-DATA-FLOW.md. */
export function diagnosisRequestIsAllowlisted(path: string, body: unknown): boolean {
  const schema = DIAGNOSIS_REQUEST_FIELD_CONTRACT[path];
  if (!schema || !isRecord(body)) return false;
  const keys = Object.keys(body);
  const allowed = new Set([...schema.required, ...(schema.optional ?? [])]);
  if (keys.some((key) => !allowed.has(key)) || schema.required.some((key) => !Object.hasOwn(body, key))) return false;

  const seriesKeys = (fields: string[]) => fields.every((key) => isFiniteSeries(body[key]));
  const numericKeys = (fields: string[]) => fields.every((key) => typeof body[key] === "number" && Number.isFinite(body[key]));
  if (path === "rga")
    return Array.isArray(body.G) && body.G.length === 2 && body.G.every((row) => isFiniteSeries(row) && row.length === 2) && numericKeys(["feed_step_pct"]);
  if (path === "lpm")
    return seriesKeys(["u", "y"]) && (body.disturbance === undefined || isFiniteSeries(body.disturbance)) &&
      typeof body.manual === "boolean" && numericKeys(["u_min", "u_max"]) && (body.u_max as number) > (body.u_min as number);
  if (path === "excitation")
    return seriesKeys(["u_series", "y_series"]) && (body.u_series as number[]).length === (body.y_series as number[]).length;
  if (path === "cross-loop") {
    if (!isRecord(body.loops) || !numericKeys(["max_lag"])) return false;
    const loops = Object.values(body.loops);
    return loops.length >= 2 && loops.every((loop) => isRecord(loop) &&
      Object.keys(loop).length === 2 && Object.hasOwn(loop, "pv") && Object.hasOwn(loop, "sp") &&
      isFiniteSeries(loop.pv) && isFiniteSeries(loop.sp));
  }
  if (path === "counterfactual")
    return seriesKeys(["upstream_pv", "downstream_pv", "downstream_sp"]) &&
      numericKeys(["lead_samples", "u_min", "u_max"]) && isFiniteOrNull(body.safety_hi);
  if (path === "drift") {
    const hasBaselineOutput = Object.hasOwn(body, "baseline_op"), hasCurrentOutput = Object.hasOwn(body, "current_op");
    return hasBaselineOutput === hasCurrentOutput &&
      seriesKeys(["baseline_pv", "baseline_sp", "current_pv", "current_sp", ...(hasBaselineOutput ? ["baseline_op", "current_op"] : [])]);
  }
  if (path === "safety-shield")
    return seriesKeys(["pv", "sp"]) && numericKeys(["safety_hi", "tau", "alpha", "u_min", "u_max"]);
  if (path === "economic-dispatch")
    return isFiniteSeries(body.prices) && numericKeys(["soc", "reserve", "max_move", "ramp"]) &&
      isFiniteOrNull(body.contingency_hour) && isFiniteOrNull(body.contingency_draw);
  return false;
}

function approvedDiagnosisRequest(path: string, body: unknown): Record<string, unknown> | undefined {
  if (!diagnosisRequestIsAllowlisted(path, body) || !isRecord(body)) return undefined;
  const series = (key: string) => copySeries(body[key]);
  if (path === "rga") return safeJsonObject({ G: (body.G as number[][]).map(copySeries), feed_step_pct: body.feed_step_pct });
  if (path === "lpm") return safeJsonObject({ u: series("u"), y: series("y"), manual: body.manual, u_min: body.u_min, u_max: body.u_max,
    ...(Object.hasOwn(body, "disturbance") ? { disturbance: series("disturbance") } : {}) });
  if (path === "excitation") return safeJsonObject({ u_series: series("u_series"), y_series: series("y_series") });
  if (path === "cross-loop") {
    const loops = safeJsonObject(Object.fromEntries(Object.entries(body.loops as Record<string, Record<string, number[]>>)
      .map(([label, loop]) => [label, safeJsonObject({ pv: copySeries(loop.pv), sp: copySeries(loop.sp) })])));
    return safeJsonObject({ loops, max_lag: body.max_lag });
  }
  if (path === "counterfactual") return safeJsonObject({
    upstream_pv: series("upstream_pv"), downstream_pv: series("downstream_pv"), downstream_sp: series("downstream_sp"),
    lead_samples: body.lead_samples, safety_hi: body.safety_hi, u_min: body.u_min, u_max: body.u_max,
  });
  if (path === "drift") return safeJsonObject({
    baseline_pv: series("baseline_pv"), baseline_sp: series("baseline_sp"), current_pv: series("current_pv"), current_sp: series("current_sp"),
    ...(Object.hasOwn(body, "baseline_op") ? { baseline_op: series("baseline_op"), current_op: series("current_op") } : {}),
  });
  if (path === "safety-shield") return safeJsonObject({
    pv: series("pv"), sp: series("sp"), safety_hi: body.safety_hi, tau: body.tau, alpha: body.alpha,
    u_min: body.u_min, u_max: body.u_max,
  });
  if (path === "economic-dispatch") return safeJsonObject({
    prices: series("prices"), soc: body.soc, reserve: body.reserve, max_move: body.max_move, ramp: body.ramp,
    contingency_hour: body.contingency_hour, contingency_draw: body.contingency_draw,
  });
  return undefined;
}

function camelKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()),
      camelKeys(item),
    ]));
  }
  return value;
}

export async function diagnoseWithFallback<T>(
  path: string,
  body: unknown,
  offline: () => T,
  normalize: (value: unknown) => T,
): Promise<{ value: T; execution: DiagnosisExecution; fallbackReason?: DiagnosisFallbackReason } & DiagnosisProvenance> {
  const apiHostClass: DiagnosisApiHostClass = isLocalApiOrigin() ? "local" : "remote";
  const offlineResult = (fallbackReason: DiagnosisFallbackReason, apiRequestAttempted: boolean) => ({
    value: offline(),
    execution: "offline-kernel" as const,
    engine: `TypeScript diagnosis kernel · ${path}`,
    engineVersion: frontendPackage.version,
    engineRevision: frontendRevision,
    engineMetadataSource: "frontend-package" as const,
    apiHostClass,
    apiRequestAttempted,
    fallbackReason,
  });
  if (!remoteDiagnosisEnabled()) return offlineResult("remote-consent-disabled", false);
  if (!isDiagnosisTransportSecure()) return offlineResult("insecure-remote-api", false);
  const requestBody = approvedDiagnosisRequest(path, body);
  if (!requestBody) return offlineResult("request-not-allowlisted", false);
  let response: Response;
  try {
    response = await fetch(origin + "/api/v1/diagnose/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: serializeSafeJson(requestBody),
      signal: AbortSignal.timeout(3500),
    });
  } catch {
    return offlineResult("api-unavailable", true);
  }
  // A reached backend's validation response is authoritative; don't mask bad input.
  if (response.status >= 400 && response.status < 500)
    throw new DiagnosisRejectedError(
      path,
      response.status,
      response.headers?.get?.("X-Control-OS-Version") || "unknown",
      response.headers?.get?.("X-Control-OS-Revision") || "unreleased",
      apiHostClass,
    );
  if (!response.ok) return offlineResult("api-error", true);
  try {
    return {
      value: normalize(camelKeys(await response.json())),
      execution: "fastapi",
      engine: `Configured diagnosis API · ${path}`,
      engineVersion: response.headers?.get?.("X-Control-OS-Version") || "unknown",
      engineRevision: response.headers?.get?.("X-Control-OS-Revision") || "unreleased",
      engineMetadataSource: "configured-api-headers",
      apiHostClass,
      apiRequestAttempted: true,
    };
  } catch {
    return offlineResult("incompatible-response", true);
  }
}

/** API-only diagnosis for endpoints without a reviewed browser kernel. */
export async function diagnoseApiOnly<T>(path: string, body: unknown, normalize: (value: unknown) => T): Promise<T> {
  if (!remoteDiagnosisEnabled()) throw Error("Enable diagnosis traffic for this API host before running this analysis.");
  if (!isDiagnosisTransportSecure()) throw Error("Remote diagnosis requires HTTPS.");
  const requestBody = approvedDiagnosisRequest(path, body);
  if (!requestBody) throw Error("The request does not match the reviewed diagnosis fields.");
  const response = await fetch(origin + "/api/v1/diagnose/" + path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: serializeSafeJson(requestBody), signal: AbortSignal.timeout(3500),
  });
  if (response.status >= 400 && response.status < 500) throw new DiagnosisRejectedError(path, response.status,
    response.headers?.get?.("X-Control-OS-Version") || "unknown", response.headers?.get?.("X-Control-OS-Revision") || "unreleased", isLocalApiOrigin() ? "local" : "remote");
  if (!response.ok) throw Error("Diagnosis API unavailable (" + response.status + ").");
  return normalize(camelKeys(await response.json()));
}

export async function request<T>(path: string, body?: unknown): Promise<T> {
  if (!remoteDemoTrafficEnabled()) throw Error("Remote demo API traffic is disabled for this host.");
  if (!isApiTransportSecure()) throw Error("Remote API requests require HTTPS.");
  const response = await fetch(origin + "/api/v1/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(3500),
  });
  if (!response.ok) throw Error("Request failed (" + response.status + ")");
  return response.json();
}
export async function snapshot<T>(name: string): Promise<T> {
  const response = await fetch("./demo/" + name + ".json");
  if (!response.ok) throw Error("Snapshot unavailable");
  return response.json();
}
