import test from "node:test";
import assert from "node:assert/strict";
import {
  shadowStudyExposureCsv,
  shadowStudyExposureHeader,
} from "../src/lib/shadowStudyCsv.ts";

const sourceHash = "abcdef".repeat(10) + "abcd";

test("study CSV preserves full case identity and the scorer column order", () => {
  const csv = shadowStudyExposureCsv({
    caseId: "plant-case-full-uuid",
    reviewer: 'Shift engineer "A"',
    reviewerShift: "night",
    startedAt: "2026-12-04T10:00:00.000Z",
    submittedAt: "2026-12-04T10:01:30.000Z",
    elapsedSeconds: 90,
    activeSeconds: 60,
    evidenceRef: `trend.csv (sha256:${sourceHash})`,
    exposureBasisSha256: "a".repeat(64),
  });
  assert.equal(shadowStudyExposureHeader,
    "case,reviewer,reviewer_shift,arm,started_at,submitted_at,elapsed_seconds,active_seconds,judgment,evidence_ref,exposure_basis_sha256,adjudicator");
  assert.equal(csv, [
    shadowStudyExposureHeader,
    `"plant-case-full-uuid","Shift engineer ""A""","night","unaided","2026-12-04T10:00:00.000Z","2026-12-04T10:01:30.000Z","90","60","","trend.csv (sha256:${sourceHash})","${"a".repeat(64)}",""`,
    "",
  ].join("\n"));
});

test("study CSV refuses missing shift labels and invalid active timing", () => {
  const exposure = {
    caseId: "plant-case-full-uuid",
    reviewer: "Shift engineer",
    reviewerShift: "night",
    startedAt: "2026-12-04T10:00:00.000Z",
    submittedAt: "2026-12-04T10:01:30.000Z",
    elapsedSeconds: 90,
    activeSeconds: 60,
    evidenceRef: `trend.csv (sha256:${sourceHash})`,
    exposureBasisSha256: "a".repeat(64),
  };
  assert.equal(shadowStudyExposureCsv({ ...exposure, reviewerShift: "" }), "");
  assert.equal(shadowStudyExposureCsv({ ...exposure, activeSeconds: 91 }), "");
  assert.equal(shadowStudyExposureCsv({ ...exposure, exposureBasisSha256: "bad" }), "");
});
