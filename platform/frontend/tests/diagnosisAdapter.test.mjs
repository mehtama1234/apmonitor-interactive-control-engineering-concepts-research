import test from "node:test";
import assert from "node:assert/strict";
import { DiagnosisRejectedError, DIAGNOSIS_REQUEST_FIELD_CONTRACT, diagnoseWithFallback, diagnosisRequestIsAllowlisted, isApiTransportSecure, isDiagnosisTransportSecure } from "../src/lib/api.ts";

test("remote diagnosis requires HTTPS while local loopback remains available", () => {
  assert.equal(isDiagnosisTransportSecure("https://diagnosis.example"), true);
  assert.equal(isDiagnosisTransportSecure("http://diagnosis.example"), false);
  assert.equal(isDiagnosisTransportSecure("http://localhost:8000"), true);
  assert.equal(isDiagnosisTransportSecure("http://127.0.0.1:8000"), true);
  assert.equal(isDiagnosisTransportSecure("http://[::1]:8000"), true);
  assert.equal(isDiagnosisTransportSecure("http://["), false);
});

test("opted-in plain-HTTP remote diagnosis is blocked before fetch", async () => {
  const originalApiUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalFetch = globalThis.fetch;
  process.env.NEXT_PUBLIC_API_URL = "http://diagnosis.example";
  try {
    const api = await import("../src/lib/api.ts?insecure-remote-test");
    api.setRemoteDiagnosisEnabled(true);
    let requests = 0;
    globalThis.fetch = async () => { requests += 1; throw Error("should not send"); };
    const result = await api.diagnoseWithFallback("drift", { pv: [1, 2] }, () => ({ source: "offline" }), (x) => x);
    assert.deepEqual(result.value, { source: "offline" });
    assert.equal(result.execution, "offline-kernel");
    assert.equal(result.fallbackReason, "insecure-remote-api");
    assert.equal(result.apiRequestAttempted, false);
    assert.equal(requests, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
  }
});

test("plain-HTTP remote demo API calls are blocked before fetch", async () => {
  const originalApiUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalFetch = globalThis.fetch;
  process.env.NEXT_PUBLIC_API_URL = "http://demo.example";
  try {
    const api = await import("../src/lib/api.ts?insecure-demo-test");
    api.setRemoteDemoTrafficEnabled(true);
    let requests = 0;
    globalThis.fetch = async () => { requests += 1; throw Error("should not send"); };
    assert.equal(api.isApiTransportSecure(), false);
    await assert.rejects(api.request("catalog/overview"), /Remote API requests require HTTPS/);
    assert.equal(requests, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
  }
});

test("remote demo API calls require a separate per-origin opt-in", async () => {
  const originalApiUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalFetch = globalThis.fetch;
  const originalStorage = globalThis.localStorage;
  const values = new Map();
  process.env.NEXT_PUBLIC_API_URL = "https://demo.example";
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    const api = await import("../src/lib/api.ts?remote-demo-consent-test");
    let requests = 0;
    globalThis.fetch = async () => {
      requests += 1;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    assert.equal(api.remoteDemoTrafficEnabled(), false);
    await assert.rejects(api.request("catalog/overview"), /traffic is disabled/);
    assert.equal(requests, 0);
    api.setRemoteDemoTrafficEnabled(true);
    assert.equal(api.remoteDemoTrafficEnabled(), true);
    assert.deepEqual(await api.request("catalog/overview"), { ok: true });
    assert.equal(requests, 1);
    assert.equal(values.get("control-os.remote-demo-traffic.v1:https://demo.example"), "enabled");
    const otherTab = await import("../src/lib/api.ts?remote-demo-consent-other-tab-test");
    assert.equal(otherTab.remoteDemoTrafficEnabled(), true);
    otherTab.setRemoteDemoTrafficEnabled(false);
    assert.equal(api.remoteDemoTrafficEnabled(), false);
    await assert.rejects(api.request("catalog/overview"), /traffic is disabled/);
    assert.equal(requests, 1);

    assert.equal(values.get("control-os.remote-demo-traffic.v1:https://demo.example"), undefined);
    process.env.NEXT_PUBLIC_API_URL = "https://another-demo.example";
    const otherOrigin = await import("../src/lib/api.ts?remote-demo-consent-other-origin-test");
    assert.equal(otherOrigin.remoteDemoTrafficEnabled(), false);
    await assert.rejects(otherOrigin.request("catalog/overview"), /traffic is disabled/);
    assert.equal(requests, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    if (originalApiUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
  }
});

test("remote consent revocation fails closed when browser storage refuses removal", async () => {
  const originalApiUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalStorage = globalThis.localStorage;
  process.env.NEXT_PUBLIC_API_URL = "https://consent.example";
  globalThis.localStorage = {
    getItem: () => "enabled",
    setItem: () => {},
    removeItem: () => { throw Error("storage unavailable"); },
  };
  try {
    const api = await import("../src/lib/api.ts?consent-revocation-storage-test");
    assert.equal(api.remoteDiagnosisEnabled(), true);
    assert.equal(api.remoteDemoTrafficEnabled(), true);
    api.setRemoteDiagnosisEnabled(false);
    api.setRemoteDemoTrafficEnabled(false);
    assert.equal(api.remoteDiagnosisEnabled(), false);
    assert.equal(api.remoteDemoTrafficEnabled(), false);
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    if (originalApiUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
  }
});

test("diagnosis adapter normalizes FastAPI data and uses the offline kernel on disconnect", async () => {
  const originalFetch = globalThis.fetch;
  const request = { baseline_pv: [1, 2], baseline_sp: [1, 1], current_pv: [2, 3], current_sp: [1, 1] };
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({
      comparable: false,
      mahalanobis_distance: 3.25,
    }), { status: 200, headers: { "Content-Type": "application/json" } });
    const live = await diagnoseWithFallback("drift", request, () => ({ comparable: true }), (x) => x);
    assert.equal(live.execution, "fastapi");
    assert.equal(live.engineMetadataSource, "configured-api-headers");
    assert.match(live.engine, /^Configured diagnosis API/);
    assert.deepEqual(live.value, { comparable: false, mahalanobisDistance: 3.25 });

    globalThis.fetch = async () => { throw Error("offline"); };
    const offline = await diagnoseWithFallback("drift", request, () => ({ comparable: true }), (x) => x);
    assert.equal(offline.execution, "offline-kernel");
    assert.deepEqual(offline.value, { comparable: true });
    assert.equal(offline.engineMetadataSource, "frontend-package");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("diagnosis adapter does not hide backend validation errors", async () => {
  const originalFetch = globalThis.fetch;
  const request = { baseline_pv: [1, 2], baseline_sp: [1, 1], current_pv: [2, 3], current_sp: [1, 1] };
  try {
    globalThis.fetch = async () => new Response("private server detail", {
      status: 422,
      headers: { "X-Control-OS-Version": "1.2.3", "X-Control-OS-Revision": "build-123" },
    });
    let offlineCalls = 0;
    await assert.rejects(diagnoseWithFallback("drift", request, () => {
      offlineCalls += 1;
      return {};
    }, (x) => x), (error) => error instanceof DiagnosisRejectedError &&
      error.message === "Diagnosis rejected (422)." && error.route === "drift" && error.status === 422 &&
      error.engineVersion === "1.2.3" && error.engineRevision === "build-123" && error.apiHostClass === "local" &&
      error.engineMetadataSource === "configured-api-headers");
    assert.equal(offlineCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("remote diagnosis sends only route-allowlisted reviewed fields", async () => {
  const originalApiUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalFetch = globalThis.fetch;
  const originalStorage = globalThis.localStorage;
  const originalArrayToJson = Array.prototype.toJSON;
  process.env.NEXT_PUBLIC_API_URL = "https://payload-contract.example";
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    const api = await import("../src/lib/api.ts?remote-payload-contract-test");
    api.setRemoteDiagnosisEnabled(true);
    Object.defineProperty(Array.prototype, "toJSON", { configurable: true, value() { return "unreviewed array serialization"; } });
    const series = [1, 2, 3];
    const requests = [
      ["rga", { G: [[1, 0], [0, 1]], feed_step_pct: 0 }],
      ["lpm", { u: series, y: series, manual: false, u_min: 0, u_max: 100 }],
      ["excitation", { u_series: series, y_series: series }],
      ["cross-loop", { loops: { "Unit A / TIC-1": { pv: series, sp: series }, "Unit A / PIC-2": { pv: series, sp: series } }, max_lag: 12 }],
      ["counterfactual", { upstream_pv: series, downstream_pv: series, downstream_sp: series, lead_samples: 1, safety_hi: null, u_min: 0, u_max: 100 }],
      ["drift", { baseline_pv: series, baseline_sp: series, current_pv: series, current_sp: series, baseline_op: series, current_op: series }],
      ["safety-shield", { pv: series, sp: series, safety_hi: 80, tau: 4, alpha: 0.2, u_min: 0, u_max: 100 }],
      ["economic-dispatch", { prices: series, soc: 0.5, reserve: 0.2, max_move: 0.1, ramp: 0.05, contingency_hour: null, contingency_draw: 0 }],
    ];
    const sent = [];
    globalThis.fetch = async (url, init) => {
      sent.push({ url, body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ accepted: true }), { status: 200 });
    };
    for (const [route, payload] of requests) {
      assert.equal(diagnosisRequestIsAllowlisted(route, payload), true, route);
      const live = await api.diagnoseWithFallback(route, payload, () => ({ source: "offline" }), (value) => value);
      assert.equal(live.execution, "fastapi", route);
      const unreviewed = { ...payload, filename: "site-export.csv" };
      assert.equal(diagnosisRequestIsAllowlisted(route, unreviewed), false, route);
      const fallback = await api.diagnoseWithFallback(route, unreviewed, () => ({ source: "offline" }), (value) => value);
      assert.equal(fallback.execution, "offline-kernel", route);
      assert.equal(fallback.fallbackReason, "request-not-allowlisted", route);
      assert.equal(fallback.apiRequestAttempted, false, route);
    }
    assert.equal(sent.length, requests.length);
    for (const [index, [route, payload]] of requests.entries()) {
      assert.equal(sent[index].url, `https://payload-contract.example/api/v1/diagnose/${route}`);
      assert.deepEqual(sent[index].body, payload);
    }
    assert.equal(diagnosisRequestIsAllowlisted("../../catalog/overview", {}), false);
    const poisoned = Object.assign(Object.create({ toJSON: () => ({ ...requests[0][1], filename: "site-export.csv" }) }), requests[0][1]);
    assert.equal(diagnosisRequestIsAllowlisted("rga", poisoned), false);
    const blocked = await api.diagnoseWithFallback("rga", poisoned, () => ({ source: "offline" }), (value) => value);
    assert.equal(blocked.fallbackReason, "request-not-allowlisted");
    assert.equal(sent.length, requests.length);
  } finally {
    if (originalArrayToJson === undefined) delete Array.prototype.toJSON;
    else Object.defineProperty(Array.prototype, "toJSON", { configurable: true, value: originalArrayToJson });
    globalThis.fetch = originalFetch;
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    if (originalApiUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
  }
});

test("remote diagnosis field contract cannot be mutated at runtime", () => {
  assert.equal(Object.isFrozen(DIAGNOSIS_REQUEST_FIELD_CONTRACT), true);
  for (const fields of Object.values(DIAGNOSIS_REQUEST_FIELD_CONTRACT)) {
    assert.equal(Object.isFrozen(fields), true);
    assert.equal(Object.isFrozen(fields.required), true);
    if (fields.optional) assert.equal(Object.isFrozen(fields.optional), true);
  }
});
