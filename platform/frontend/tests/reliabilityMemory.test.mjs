import test from "node:test";
import assert from "node:assert/strict";
import {
  buildReliabilityMemoryIndex,
  formatMemoryBriefText,
  queryReliabilityMemory,
} from "../src/lib/reliabilityMemory.ts";

function makeBundle({
  caseId,
  tag,
  outcomeStatus,
  driftComparable = true,
  evidenceClass = "historical",
  lpm = "valve_stiction",
  shadow = false,
  actionSummary = "Serviced control valve positioner",
}) {
  return {
    schema: "control-os.plant-case.v1",
    caseId,
    createdAt: "2026-12-07T12:00:00Z",
    sources:
      evidenceClass === "simulated"
        ? []
        : [{ id: "baseline", name: `${tag}.csv`, sha256: "a".repeat(64) }],
    record: {
      review: {
        id: caseId,
        tag,
        unit: "Unit-1",
        shadow: shadow ? { independent: { firstCheck: "check valve" } } : undefined,
        advice: { check: "Inspect measured valve travel" },
        action: { summary: actionSummary, owner: "Maintenance" },
        checks: outcomeStatus
          ? [
              {
                outcome: { status: outcomeStatus },
                driftAudit:
                  driftComparable === "not_run"
                    ? undefined
                    : { result: { comparable: driftComparable } },
              },
            ]
          : [],
      },
    },
    workspaces: {
      crossLoop: {
        status: "completed",
        execution: "offline-kernel",
        result: {
          history: [
            {
              evidenceClass,
              inputEvidenceClass: evidenceClass,
              result: {
                lpm,
                excitation: {
                  sampleSupport: true,
                  rank: 3,
                  correlation: 0.3,
                  classification: "persistently_exciting",
                },
              },
            },
          ],
        },
      },
      drift:
        driftComparable === "not_run"
          ? { status: "not_run" }
          : {
              status: "completed",
              execution: "offline-kernel",
              result: {
                history: [
                  {
                    evidenceClass,
                    result: {
                      comparable: driftComparable,
                      regimeStatus: driftComparable
                        ? "healthy_comparable"
                        : "regime_drift_hold_adaptation",
                    },
                  },
                ],
              },
            },
      safety: { status: "not_run" },
      economic: { status: "not_run" },
    },
    bundleSha256: "b".repeat(64),
  };
}

test("reliability memory excludes shadow cases, surfaces counterexamples, and enforces drift comparability", () => {
  const bundles = [
    makeBundle({ caseId: "c1", tag: "LC-102", outcomeStatus: "Improved", driftComparable: true }),
    makeBundle({ caseId: "c2", tag: "LC-102", outcomeStatus: "Improved", driftComparable: true }),
    makeBundle({
      caseId: "c3",
      tag: "LC-102",
      outcomeStatus: "Improved",
      driftComparable: false,
      actionSummary: "Retuned PI during load shift",
    }),
    makeBundle({ caseId: "c4", tag: "FC-201", outcomeStatus: "Improved", shadow: true }),
  ];

  const index = buildReliabilityMemoryIndex(bundles);
  assert.equal(index.totalIndexed, 3);
  assert.equal(index.excludedShadowCount, 1);
  assert.equal(index.improvedCount, 2);
  assert.equal(index.inconclusiveCount, 1);
  assert.equal(index.nonComparableDriftCount, 1);
  assert.ok(index.availableWorkspaceTags.includes("lpm:valve_stiction"));

  const res = queryReliabilityMemory(index, { tag: "LC-102", workspaceTag: "lpm:valve_stiction" });
  assert.equal(res.supportingCases.length, 2);
  assert.equal(res.counterexamples.length, 1);
  assert.equal(res.counterexamples[0].entry.caseId, "c3");
  assert.equal(res.abstain, false);

  const brief = formatMemoryBriefText(index, res);
  assert.match(brief, /1 sealed shadow cases excluded/);
  assert.match(brief, /COUNTEREXAMPLES & NON-COMPARABLE CASES/);
  assert.match(brief, /c3 \[LC-102\]/);
});

test("reliability memory abstains on low support, simulated-only, or conflicted evidence", () => {
  const simOnly = buildReliabilityMemoryIndex([
    makeBundle({ caseId: "s1", tag: "PT-101", outcomeStatus: "Improved", evidenceClass: "simulated" }),
    makeBundle({ caseId: "s2", tag: "PT-101", outcomeStatus: "Improved", evidenceClass: "simulated" }),
  ]);
  const simRes = queryReliabilityMemory(simOnly, { tag: "PT-101" });
  assert.equal(simRes.abstain, true);
  assert.match(simRes.abstentionReason, /simulated-only/i);

  const lowSupport = buildReliabilityMemoryIndex([
    makeBundle({ caseId: "h1", tag: "TC-301", outcomeStatus: "Improved" }),
  ]);
  const lowRes = queryReliabilityMemory(lowSupport, { tag: "TC-301" });
  assert.equal(lowRes.abstain, true);
  assert.match(lowRes.abstentionReason, /Low sample support/i);

  const conflicted = buildReliabilityMemoryIndex([
    makeBundle({ caseId: "x1", tag: "FC-401", outcomeStatus: "Improved" }),
    makeBundle({ caseId: "x2", tag: "FC-401", outcomeStatus: "Not improved" }),
  ]);
  const confRes = queryReliabilityMemory(conflicted, { tag: "FC-401" });
  assert.equal(confRes.abstain, true);
  assert.match(confRes.abstentionReason, /Conflicting or inconclusive/i);
});
