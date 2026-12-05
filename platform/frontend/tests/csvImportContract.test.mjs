import assert from "node:assert/strict";
import test from "node:test";
import { autoMap, parseCsv, summarize } from "../src/lib/historian.ts";
import { crossLoopPayloadWithScopeFromCsv, analyzeUnitCsv, counterfactualPayloadFromCsv, counterfactualInputScopeFromCsv } from "../src/lib/multiLoop.ts";
import { driftAuditPayloadFromCsv, driftInputScopeFromCsv } from "../src/lib/driftAudit.ts";
import { parseSafetyCsvWithScope } from "../src/lib/safetyAudit.ts";
import { parseTariffCsvWithScope } from "../src/lib/economicDispatch.ts";

const timestamp = (minute) => new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString();

function encodeCell(value, delimiter) {
  const text = String(value);
  if (text.includes(delimiter) || /["\r\n]/.test(text) || text.trim() !== text)
    return `"${text.replaceAll('"', '""')}"`;
  return text;
}

function csvText(headers, rows, delimiter = ",") {
  const records = [headers, ...rows].map((row) => row.map((cell) => encodeCell(cell, delimiter)).join(delimiter));
  return `\uFEFF${records.join("\r\n")}\r\n`;
}

function doctorFixture(delimiter) {
  const rows = Array.from({ length: 24 }, (_, index) => [
    timestamp(index), "PIC-204", delimiter === "," ? "50.5" : "50,5", "50",
    index === 0 ? 'note, with "quoted" text\nand a second line' : "ordinary",
  ]);
  return csvText(["timestamp", "loop", "pv", "sp", "note"], rows, delimiter);
}

function crossLoopFixture(delimiter) {
  const rows = [];
  for (let index = 0; index < 25; index += 1) {
    for (const [loop, offset] of [["Loop, A", 0], ["Loop B", 10]]) {
      const blankPv = index === 0 && loop === "Loop, A";
      rows.push([
        timestamp(index), loop,
        blankPv ? "" : delimiter === "," ? String(offset + index * 0.5) : `${offset + index},5`,
        "50", index === 0 ? 'quoted, "detail"\ncontinued' : "",
      ]);
    }
  }
  return csvText(["timestamp", "loop", "pv", "sp", "note"], rows, delimiter);
}

function singleLoopFixture(headers, rows, delimiter) {
  return csvText(headers, rows, delimiter);
}

const adapters = [
  ["Loop Doctor", (input) => {
    const parsed = parseCsv(input);
    return summarize(parsed, autoMap(parsed.headers));
  }],
  ["cross-loop and counterfactual", (input) => crossLoopPayloadWithScopeFromCsv(input)],
  ["Drift Guardian", (input) => driftAuditPayloadFromCsv(input, input)],
  ["Safety Shield", (input) => parseSafetyCsvWithScope(input)],
  ["Economic Twin", (input) => parseTariffCsvWithScope(input)],
];

for (const delimiter of [",", ";", "\t"]) {
  test(`shared parser preserves quoted CSV records for every workspace (${delimiter === "\t" ? "tab" : delimiter === "," ? "comma" : "semicolon"})`, () => {
    const doctorInput = doctorFixture(delimiter);
    const parsed = parseCsv(doctorInput);
    assert.equal(parsed.rows.length, 24);
    assert.equal(parsed.rows[0][4], 'note, with "quoted" text\nand a second line');
    const summary = summarize(parsed, autoMap(parsed.headers));
    assert.equal(summary.count, 24);

    const multiInput = crossLoopFixture(delimiter);
    const multi = crossLoopPayloadWithScopeFromCsv(multiInput);
    assert.deepEqual(Object.keys(multi.payload.loops), ["Loop B", "Loop, A"]);
    assert.equal(multi.payload.loops["Loop, A"].pv.length, 24);
    assert.match(multi.inputScope, /1 invalid rows excluded/);
    assert.equal(analyzeUnitCsv(multiInput).alignedSamples, 24);
    assert.equal(counterfactualPayloadFromCsv(multiInput, "Loop, A", "Loop B", 2).lead_samples, 2);
    assert.match(counterfactualInputScopeFromCsv(multiInput, "Loop, A", "Loop B"), /24 aligned samples/);

    const driftRows = Array.from({ length: 32 }, (_, index) => [
      timestamp(index), delimiter === "," ? String(50 + index / 10) : `50,${index}`,
      "50", "55", index === 0 ? 'point, "north"\nshift' : "",
    ]);
    driftRows.push([timestamp(32), "", "50", "55", "blank PV must be excluded"]);
    const driftInput = singleLoopFixture(["time", "pv", "sp", "op", "note"], driftRows, delimiter);
    const drift = driftAuditPayloadFromCsv(driftInput, driftInput);
    assert.equal(drift.baseline_pv.length, 32);
    assert.equal(drift.baseline_pv[0], 50);
    assert.match(driftInputScopeFromCsv(driftInput, driftInput), /1 selected rows without finite PV\/SP excluded/);

    const safetyRows = Array.from({ length: 22 }, (_, index) => [timestamp(index), "70", "70", index === 0 ? 'quoted, "cell"' : ""]);
    safetyRows.push([timestamp(22), "", "70", "blank PV"]);
    const safety = parseSafetyCsvWithScope(singleLoopFixture(["time", "pv", "sp", "note"], safetyRows, delimiter));
    assert.equal(safety.pv.length, 22);
    assert.match(safety.inputScope, /1 rows without finite PV\/SP were excluded/);

    const tariffRows = Array.from({ length: 24 }, (_, index) => [timestamp(index), delimiter === "," ? String(index + 1.5) : `${index + 1},5`, index === 0 ? 'price, "peak"' : ""]);
    tariffRows.push([timestamp(24), "", "blank price"]);
    const tariff = parseTariffCsvWithScope(singleLoopFixture(["time", "price", "note"], tariffRows, delimiter));
    assert.equal(tariff.prices.length, 24);
    assert.equal(tariff.prices[0], 1.5);
    assert.match(tariff.inputScope, /1 rows without a finite price were excluded/);
  });
}

for (const [workspace, parse] of adapters) {
  test(`${workspace} rejects malformed quotes and ragged rows through the shared contract`, () => {
    const malformedQuote = '\uFEFFtimestamp,loop,pv,sp,note\r\n2026-01-01T00:00:00.000Z,PIC-204,1,1,"unclosed\r\n';
    assert.throws(() => parse(malformedQuote), /Unclosed quoted CSV field/);
    const ragged = "timestamp,loop,pv,sp,note\n2026-01-01T00:00:00.000Z,PIC-204,1,1\n";
    assert.throws(() => parse(ragged), /same number of columns/);
    const duplicateHeaders = "timestamp,loop,pv,PV,sp,note\n2026-01-01T00:00:00.000Z,PIC-204,1,1,1,note\n";
    assert.throws(() => parse(duplicateHeaders), /unique column names/);
  });
}
