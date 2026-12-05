import test from "node:test";
import assert from "node:assert/strict";
import {
  describeTimeAxis,
  formatDataRowPositions,
  parseOffsetIsoTimestamp,
} from "../src/lib/sourceScope.js";

test("row positions are deduplicated, sorted, and compressed without inventing rows", () => {
  assert.equal(formatDataRowPositions([5, 4, 3, 3, 0, -1, 1.5, "2", 8, 7]), "3–5, 7–8");
  assert.equal(formatDataRowPositions([]), "none");
});

test("offset-aware source labels produce canonical UTC bounds", () => {
  assert.equal(
    describeTimeAxis(["2026-12-04T14:30:00+02:00", "2026-12-04T12:31:00Z"]),
    "2 strictly increasing offset-aware ISO-8601 timestamps; canonical UTC bounds 2026-12-04T12:30:00.000Z through 2026-12-04T12:31:00.000Z",
  );
});

test("missing and timezone-free labels withhold canonical UTC bounds", () => {
  assert.match(describeTimeAxis(["2026-12-04T12:30:00Z"], 2), /1 of 2 expected.*labels are missing/);
  assert.match(describeTimeAxis(["2026-12-04T12:30:00"]), /not an unambiguous offset-aware/);
  assert.match(describeTimeAxis([]), /labels are not available/);
});

test("invalid dates, unknown offsets, and excessive ISO offsets are rejected", () => {
  for (const label of [
    "2026-02-30T12:00:00Z",
    "2026-12-04T12:00:00-00:00",
    "2026-12-04T12:00:00+14:01",
    "2026-12-04T12:00:00+15:00",
    "2026-12-04T12:00:00.1234Z",
  ]) assert.equal(parseOffsetIsoTimestamp(label), undefined, label);
});

test("duplicate instants and nonchronological labels withhold bounds", () => {
  const duplicate = describeTimeAxis(["2026-12-04T12:00:00Z", "2026-12-04T13:00:00+01:00"]);
  assert.match(duplicate, /duplicated or out of chronological order/);
  const descending = describeTimeAxis(["2026-12-04T12:01:00Z", "2026-12-04T12:00:00Z"]);
  assert.match(descending, /duplicated or out of chronological order/);
  assert.doesNotMatch(duplicate + descending, /canonical UTC bounds \d/);
});

test("minute, second, and millisecond UTC inputs retain their source instants", () => {
  assert.equal(parseOffsetIsoTimestamp("2026-12-04T12:00Z"), Date.parse("2026-12-04T12:00:00Z"));
  assert.equal(parseOffsetIsoTimestamp("2026-12-04T12:00:01Z"), Date.parse("2026-12-04T12:00:01Z"));
  assert.equal(parseOffsetIsoTimestamp("2026-12-04T12:00:01.25Z"), Date.parse("2026-12-04T12:00:01.250Z"));
});
