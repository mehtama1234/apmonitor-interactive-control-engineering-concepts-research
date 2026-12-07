import test from "node:test";
import assert from "node:assert/strict";
import {
  fetchReadOnlyHistorianWindow,
  listVaultCases,
  queryVaultMemory,
} from "../src/lib/caseVaultClient.ts";

test("caseVaultClient blocks insecure non-loopback HTTP transport before sending tokens", async () => {
  await assert.rejects(
    () => listVaultCases("fake-token", "http://plant-vault.example.com"),
    /requires HTTPS/i,
  );
  await assert.rejects(
    () => fetchReadOnlyHistorianWindow({ tag: "LC-102" }, "http://plant-vault.example.com"),
    /requires HTTPS/i,
  );
});

test("caseVaultClient sends Bearer token on loopback and parses vault memory response", async () => {
  const origFetch = globalThis.fetch;
  let capturedAuth = "";
  let capturedUrl = "";
  try {
    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url);
      capturedAuth = String(init?.headers?.Authorization ?? "");
      return new Response(
        JSON.stringify({ site_id: "site-alpha", abstain: false, supporting_cases: [], counterexamples: [] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };
    const res = await queryVaultMemory("tok-123", { tag: "LC-102" }, "http://localhost:8000");
    assert.equal(capturedAuth, "Bearer tok-123");
    assert.match(capturedUrl, /\/api\/v1\/cases\/memory\/query\?tag=LC-102/);
    assert.equal(res.site_id, "site-alpha");
  } finally {
    globalThis.fetch = origFetch;
  }
});
