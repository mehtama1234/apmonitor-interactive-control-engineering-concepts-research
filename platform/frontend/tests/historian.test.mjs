import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseCsv,
  selectWindow,
  autoMap,
  summarize,
  explain,
  assess,
} from "../src/lib/historian.ts";
const source = (name) =>
  readFileSync(
    new URL("../public/examples/loop-doctor/" + name + ".csv", import.meta.url),
    "utf8",
  );
const baseline = source("baseline"),
  follow = source("follow-up");
const analyze = (s) => {
  const csv = parseCsv(s);
  return summarize(csv, autoMap(csv.headers));
};
const before = analyze(baseline),
  after = analyze(follow),
  action = Date.parse("2026-01-01T12:00Z");
test("relative clocks and unscaled OP support review without a field outcome", () => {
  const rows = Array.from({ length: 48 }, (_, i) =>
    [i, i < 20 ? "10,5" : "12,5", (i < 22 ? 3 : 5) + (i % 8) / 100, -2 + i / 48].join(";"));
  const w = analyze(["Time;SP;PV;OP", ...rows].join("\r"));
  assert.equal(w.count, 48);
  assert.equal(w.sampleOrder, true);
  assert.equal(w.autoCount, 0);
  assert.equal(w.mae, null);
  assert.match(explain(w).action, /setpoint command/);
  assert.equal(assess(w, w, action, 10).status, "Inconclusive");
});
test("observed coarse measurements prompt a resolution check", () => {
  const rows = Array.from({ length: 60 }, (_, i) => [i, 50, i % 3, 42 + i / 10].join("\t"));
  const w = analyze(["Time\tSP\tPV\tOP", ...rows].join("\n"));
  assert.match(explain(w).action, /sensor resolution/);
  assert.match(explain(w).disposition, /Abstain/);
});
test("window bounds select the original rows and reject invalid intervals", () => {
  const csv = parseCsv("Time,PV,SP\n0,1,2\n1,2,2\n2,3,2");
  assert.deepEqual(selectWindow(csv, 2, 3).rows, csv.rows.slice(1));
  for (const pair of [[0, 2], [2, 2], [2, 4], [1.5, 3]]) {
    assert.throws(() => selectWindow(csv, ...pair));
  }
  assert.match(explain(summarize(csv, autoMap(csv.headers))).action, /actuator feedback/);
});
test("flat output prompts a provenance check and an isolated PV excursion prompts a disturbance check", () => {
  const rows = Array.from({length: 100}, (_, i) =>
    [i, i < 50 ? 30 : 31, i === 85 ? 100 : 30 + i%15/100, i].join(","));
  const csv = parseCsv(["Time,SP,PV,OP", ...rows].join("\n"));
  const check = () => explain(summarize(csv, autoMap(csv.headers))).action;
  assert.match(check(), /upstream and load/);
  csv.rows.forEach(row => {row[3] = "0";});
  assert.match(check(), /held or a placeholder/);
  csv.rows.forEach(row => {row[3] = "N\/A";});
  assert.match(check(), /actuator feedback/);
});
test("CSV quoting, BOM, line endings and escaped quotes", () =>
  assert.deepEqual(parseCsv('\uFEFF"p,q",t\r\n"x""y",2\r\n'), {
    headers: ["p,q", "t"],
    rows: [['x"y', "2"]],
  }));
test("reject corrupt rows and repeated headers", () => {
  for (const s of ["a,a\n1,2", "a,b\n1", 'a,b\n1,"a', 'a,b\n1,"x"z'])
    assert.throws(() => parseCsv(s));
});
test("map vendor headers and distinguish measured and commanded signals", () => {
  const c = parseCsv(
    baseline.replace("selected,stem", "SELECT.OUT,POSITION.PV"),
  );
  const map = {
    ...autoMap(c.headers),
    selected: "SELECT.OUT",
    stem: "POSITION.PV",
  };
  assert.deepEqual(summarize(c, map), before);
  assert.throws(() => summarize(c, { ...map, stem: map.selected }));
  assert.match(explain(before).action, /positioner/);
  delete map.stem;
  assert.equal(summarize(c, map).moves, 0);
});
test("reject mixed loops and nonchronological timestamps", () => {
  assert.throws(() => analyze(baseline.replace("PIC-204", "OTHER")));
  assert.throws(() => analyze(baseline.replace("08:00:05", "08:00:00")));
  assert.throws(() => analyze(baseline.replace("00.000Z", "00.000")));
});
test("command held by selector takes priority over valve suspicion", () => {
  const c = parseCsv(baseline),
    ix = c.headers.indexOf("selected");
  c.rows.forEach((r) => (r[ix] = "30"));
  assert.match(
    explain(summarize(c, autoMap(c.headers), { requestInPercent: true })).action,
    /selector event/,
  );
});
test("manual and poor quality lead to abstention", () => {
  const w = analyze(baseline.replaceAll("AUTO", "MAN"));
  assert.equal(w.mae, null);
  assert.match(explain(w).action, /shift lead/);
  assert.equal(analyze(follow.replaceAll("GOOD", "BAD")).coverage, 0);
});
test("outcome measures observed change against the predeclared target", () => {
  assert.equal(assess(before, after, action, 20).status, "Improved");
  assert.ok(Math.abs(assess(before, after, action, 20).change - 75) < 0.1);
  assert.equal(assess(before, after, action, 90).status, "Target missed");
});

test("a non-comparable drift audit gates an apparent improvement but preserves the measured change", () => {
  const result = assess(before, after, action, 20, {
    comparable: false,
    reason: "Regime drift detected.",
  });
  assert.equal(result.status, "Inconclusive");
  assert.equal(result.reason, "Regime drift detected.");
  assert.ok(Math.abs(result.change - 75) < 0.1);
});
test("guard invalid follow-ups", () => {
  for (const w of [
    { ...after, grade: null },
    { ...after, loop: "different" },
    { ...after, grade: "B" },
    { ...after, load: null },
    { ...after, load: { min: 20, max: 20, median: 20 } },
    { ...after, sp: { min: 100, max: 110, median: 100 } },
    { ...after, qualityMapped: false },
    { ...after, coverage: 0.5 },
    { ...after, duration: 12 },
    { ...after, cadence: 30 },
    before,
  ])
    assert.equal(assess(before, w, action, 20).status, "Inconclusive");
  assert.equal(
    assess({ ...before, mae: 0 }, after, action, 20).status,
    "Inconclusive",
  );
});
test("no integration across gaps or bad samples", () => {
  const c = parseCsv(baseline);
  c.rows = c.rows.filter((r, i) => i < 10 || i > 55);
  const w = summarize(c, autoMap(c.headers));
  assert.ok(w.coverage < 0.5);
  assert.equal(w.cadence, 5);
});

test("request units require confirmation even for values inside the percent range", () => {
  const c = parseCsv(baseline), map = autoMap(c.headers);
  assert.equal(summarize(c, map).overrideFraction, null);
  c.rows[0][c.headers.indexOf("request")] = "150";
  assert.equal(summarize(c, map).count, c.rows.length);
  assert.throws(() => summarize(c, map, { requestInPercent: true }), /Controller output/);
});

test("masking an upset cannot earn an improved tracking verdict", () => {
  for (const [channel, flag] of [["mode", "MAN"], ["quality", "BAD"]]) {
    const c = parseCsv(follow), map = autoMap(c.headers);
    const upset = c.rows.slice(0, 12);
    for (const row of upset) row[c.headers.indexOf("pv")] = "200";
    assert.equal(assess(before, summarize(c, map), action, 10).status, "Target missed");
    for (const row of upset) row[c.headers.indexOf(channel)] = flag;
    const w = summarize(c, map);
    assert.ok(w.coverage > 0.8);
    const result = assess(before, w, action, 10);
    assert.equal(result.status, "Inconclusive");
    assert.match(result.reason, /Follow-up.*usable AUTO time/);
  }
});

test("moving output at steady demand prompts a command-source check without assuming AUTO", () => {
  const rows = Array.from({length: 60}, (_, i) => [i, 50, 50 + Math.sin(i), 40 + Math.cos(i)].join(","));
  const w = analyze(["Time,SP,PV,OP", ...rows].join("\n"));
  assert.equal(w.autoCount, 0);
  assert.match(explain(w).firstCheckDetail, /who commanded/);
  assert.match(explain(w).disposition, /Abstain/);
});

test("sourced observations change the investigation and disagreements keep it open", async () => {
  const { revise } = await import("../src/lib/investigation.ts");
  const run = (...kinds) => revise(kinds.map(observation => ({ observation })));
  assert.match(run("travel-stalled"), /positioner/);
  assert.match(run("travel-followed"), /Deprioritize/);
  assert.match(run("selection-differed"), /owned the output/);
  assert.match(run("upstream-led"), /comparable events/);
  assert.match(run("unavailable"), /Keep the cause open/);
  assert.match(run("travel-stalled", "travel-followed"), /disagree/);
  assert.match(run("upstream-led", "travel-stalled"), /Several observations/);
  assert.match(run("owner-confirmed"), /independent actuator travel/);
  assert.match(run("feedback-disagreed", "travel-followed"), /reconcile the discrepancy/);
  assert.match(run("owner-confirmed", "unavailable"), /Keep the cause open/);
  assert.match(run("other"), /Keep the cause open/);
});

test("stick-slip quadrature reversals prompt actuator travel while smooth linear cycles warn of ambiguity", () => {
  const rowsStick = [];
  const rowsSine = [];
  for (let i = 0; i < 240; i++) {
    const phase = (i % 40) / 40;
    // Stick-slip: OP ramps triangle wave; PV sticks flat then jumps sharply (quadrature + high kurtosis)
    const opStick = phase < 0.5 ? 40 + 20 * (phase * 2) : 60 - 20 * ((phase - 0.5) * 2);
    const pvBase = phase < 0.42 ? 49 : phase < 0.5 ? 49 + 2 * ((phase - 0.42) / 0.08) : phase < 0.92 ? 51 : 51 - 2 * ((phase - 0.92) / 0.08);
    const pvStick = +(pvBase + 0.01 * Math.sin(i * 1.7)).toFixed(4);
    rowsStick.push([i, 50, pvStick, opStick]);

    // Linear external sine wave: anti-phase, zero lag, low kurtosis
    const wave = Math.sin((2 * Math.PI * i) / 40);
    rowsSine.push([i, 50, 50 + wave, 45 - 2 * wave]);
  }
  const toCsv = (rows) => parseCsv(["Time,SP,PV,OP", ...rows.map(r => r.join(","))].join("\n"));
  const stickCsv = toCsv(rowsStick);
  const sineCsv = toCsv(rowsSine);
  const stickAdvice = explain(summarize(stickCsv, autoMap(stickCsv.headers)));
  const sineAdvice = explain(summarize(sineCsv, autoMap(sineCsv.headers)));
  assert.match(stickAdvice.firstCheckDetail || "", /measured actuator travel/i);
  assert.match(sineAdvice.firstCheckDetail || "", /Period alone cannot separate an external cycle/i);
  assert.doesNotMatch(sineAdvice.firstCheckDetail || "", /measured actuator travel/i);
});

test("irregular-period stick-slip dwell triggers measured actuator travel check", () => {
  const rows = [];
  let t = 0;
  for (let c = 0; c < 10; c++) {
    const len = c % 2 === 0 ? 18 : 50; // >2x period variation so crossings() returns null
    for (let k = 0; k < len; k++) {
      const f = k / len;
      const op = f < 0.5 ? 40 + 20 * (f * 2) : 60 - 20 * ((f - 0.5) * 2);
      const pvBase = f < 0.44 ? 49 : f < 0.5 ? 49 + 2 * ((f - 0.44) / 0.06) : f < 0.94 ? 51 : 51 - 2 * ((f - 0.94) / 0.06);
      const pv = +(pvBase + 0.005 * Math.sin(t * 1.9)).toFixed(4);
      rows.push([t++, 50, pv, op]);
    }
  }
  const csv = parseCsv(["Time,SP,PV,OP", ...rows.map(r => r.join(","))].join("\n"));
  const advice = explain(summarize(csv, autoMap(csv.headers)));
  assert.match(advice.firstCheckDetail || "", /measured actuator travel/i);
});
