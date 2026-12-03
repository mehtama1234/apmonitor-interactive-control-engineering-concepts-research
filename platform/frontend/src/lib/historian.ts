/** Read-only, single-loop CSV review. Raw rows never leave the browser. */
export const fields = [
  "timestamp",
  "loop",
  "pv",
  "sp",
  "request",
  "selected",
  "stem",
  "upstream",
  "mode",
  "load",
  "grade",
  "quality",
] as const;
export type Field = (typeof fields)[number];
export type Mapping = Partial<Record<Field, string>>;
export const required: Field[] = [
  "timestamp",
  "pv",
  "sp",
];
export const labels: Record<Field, string> = {
  timestamp: "Time or sample index",
  loop: "Loop ID",
  pv: "Process value",
  sp: "Setpoint",
  request: "Controller output (source units)",
  selected: "Selected command (%)",
  stem: "Measured stem travel (%)",
  upstream: "Upstream pressure",
  mode: "Controller mode",
  load: "Production rate",
  grade: "Grade / regime",
  quality: "Sample quality",
};
export type Csv = { headers: string[]; rows: string[][] };
export const maxExportBytes = 32_000_000;
export const maxWindowSamples = 30_000;
export function selectWindow(csv: Csv, first: number, last: number): Csv {
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 ||
      last > csv.rows.length || last <= first || last - first + 1 > maxWindowSamples)
    throw Error("Choose two to 30,000 consecutive samples within the export.");
  return { headers: csv.headers, rows: csv.rows.slice(first - 1, last) };
}
export function parseCsv(input: string): Csv {
  if (input.length > maxExportBytes) throw Error("Use an export under 32 MB.");
  const text = input.replace(/^\uFEFF/, "");
  const firstLine = text.split(/[\r\n]/, 1)[0].replace(/"(?:[^"]|"")*"/g, "");
  const delimiter = [";", "\t", ","].sort(
    (a, b) => firstLine.split(b).length - firstLine.split(a).length,
  )[0];
  const records: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false,
    closed = false;
  function finishRow() {
    row.push(cell.trim());
    if (row.length > 1 || row[0]) records.push(row);
    row = [];
    cell = "";
    closed = false;
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
      closed = false;
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      finishRow();
    } else if (ch === '"' && !cell && !closed) quoted = true;
    else if (ch === '"' || (closed && ch.trim()))
      throw Error("Malformed quoted CSV field.");
    else cell += ch;
  }
  if (quoted) throw Error("Unclosed quoted CSV field.");
  finishRow();
  const [headers, ...rows] = records;
  if (
    !headers ||
    !rows.length ||
    headers.some((h) => !h) ||
    new Set(headers).size !== headers.length
  )
    throw Error(
      "Supply a delimited header with unique column names and data rows.",
    );
  if (rows.some((r) => r.length !== headers.length))
    throw Error("Each row must have the same number of columns as the header.");
  return { headers, rows };
}
export function autoMap(headers: string[]): Mapping {
  const mapping: Mapping = {};
  for (const f of fields) {
    const aliases: Partial<Record<Field, string[]>> = {
      timestamp: ["time", "sample", "sample_index"], request: ["op"],
    };
    const h = headers.find((v) => v.toLowerCase() === f) ??
      headers.find((v) => aliases[f]?.includes(v.toLowerCase()));
    if (h) mapping[f] = h;
  }
  return mapping;
}
const mean = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
function median(x: number[]) {
  const a = [...x].sort((a, b) => a - b),
    i = Math.floor(a.length / 2);
  return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2;
}
function corr(x: number[], y: number[]) {
  if (x.length < 8) return null;
  const a = mean(x),
    b = mean(y);
  let xy = 0,
    xx = 0,
    yy = 0;
  x.forEach((v, i) => {
    xy += (v - a) * (y[i] - b);
    xx += (v - a) ** 2;
    yy += (y[i] - b) ** 2;
  });
  return xx && yy ? xy / Math.sqrt(xx * yy) : null;
}
export type WindowSummary = ReturnType<typeof summarize>;
export function summarize(csv: Csv, map: Mapping, { requestInPercent = false } = {}) {
  if (csv.rows.length > maxWindowSamples)
    throw Error("Select an event window containing at most 30,000 samples.");
  const assigned = Object.values(map).filter(Boolean);
  if (
    required.some((f) => !map[f]) ||
    assigned.some((h) => !csv.headers.includes(h)) ||
    new Set(assigned).size !== assigned.length
  )
    throw Error("Map each required signal to a distinct column.");
  const ix = Object.fromEntries(
    fields.map((f) => [f, csv.headers.indexOf(map[f] || "")]),
  ) as Record<Field, number>;
  const ids = new Set<string>(),
    grades = new Set<string>();
  const utcPattern = /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/i;
  const sampleOrder = map.timestamp?.toLowerCase() !== "timestamp" &&
    csv.rows.every(row => !utcPattern.test(row[ix.timestamp]));
  // Generic OP can be centred, normalized or expressed in engineering units.
  let previous = -Infinity;
  const samples = csv.rows.map((row, i) => {
    const get = (f: Field) => row[ix[f]] || "";
    const fail = (why: string): never => {
      throw Error("Data row " + (i + 1) + ": " + why);
    };
    const numeric = (f: Field, percent = false) => {
      const raw = get(f).replace(/^(\s*[+-]?\d+),(\d+(?:e[+-]?\d+)?)$/i, "$1.$2");
      if (!raw || (["request", "stem", "selected"].includes(f) &&
        /^(?:n\/a|nan|null|missing)$/i.test(raw))) return null;
      if (
        !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) ||
        !Number.isFinite(+raw) ||
        (percent && (+raw < 0 || +raw > 100))
      )
        fail("invalid " + labels[f]);
      return +raw;
    };
    const ts = get("timestamp"),
      time = sampleOrder ? i : Date.parse(ts);
    if (
      !ts || (!sampleOrder && !utcPattern.test(ts)) ||
      !Number.isFinite(time) ||
      time <= previous
    )
      fail("use strictly increasing ISO timestamps with timezone.");
    previous = time;
    const loop = map.loop ? get("loop") : "Unidentified loop";
    if (!loop) fail("missing loop ID");
    ids.add(loop);
    const mode = get("mode").toUpperCase();
    const good =
      !map.quality ||
      ["GOOD", "OK", "1"].includes(get("quality").toUpperCase());
    const pv = numeric("pv"),
      sp = numeric("sp"),
      request = numeric("request", requestInPercent);
    const usable =
      good && mode === "AUTO" && pv !== null && sp !== null && request !== null;
    if (usable && map.grade) grades.add(get("grade"));
    return {
      time,
      mode,
      good,
      usable,
      pv,
      sp,
      request,
      selected: numeric("selected", true),
      stem: numeric("stem", true),
      upstream: numeric("upstream"),
      load: numeric("load"),
    };
  });
  if (ids.size !== 1 || samples.length < 2)
    throw Error("Use at least two samples from one loop.");
  const auto = samples.filter((r) => r.usable),
    dt = samples.slice(1).map((r, i) => (r.time - samples[i].time) / 1000),
    cadence = median(dt);
  const start = samples[0].time,
    end = samples[samples.length - 1].time,
    duration = (end - start) / 1000;
  let seconds = 0,
    area = 0,
    blocked = 0,
    moves = 0;
  const isolated: number[] = [],
    press: number[] = [],
    err: number[] = [];
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i],
      s = dt[i - 1];
    if (!a.usable || !b.usable || s > 2.5 * cadence) continue;
    seconds += s;
    area += (s * (Math.abs(a.pv! - a.sp!) + Math.abs(b.pv! - b.sp!))) / 2;
    if (
      a.selected !== null &&
      b.selected !== null &&
      a.stem !== null &&
      b.stem !== null &&
      Math.abs(b.selected - a.selected) >= 1
    ) {
      moves++;
      if (Math.abs(b.stem - a.stem) < 0.2) blocked++;
    }
    if (requestInPercent && b.selected !== null) isolated.push(Math.abs(b.selected - b.request!));
    if (b.upstream !== null) {
      press.push(b.upstream);
      err.push(b.pv! - b.sp!);
    }
  }
  const loads = auto.flatMap((r) => (r.load === null ? [] : [r.load])),
    sps = auto.map((r) => r.sp!);
  const band = (x: number[]) =>
    x.length
      ? { min: Math.min(...x), max: Math.max(...x), median: median(x) }
      : null;
  const observed = samples.filter(r => r.good && r.pv !== null && r.sp !== null && r.request !== null);
  const values = observed.map(r => r.pv!);
  const levels = new Set(values).size;
  const goodRows = samples.filter(r => r.good);
  const commands = goodRows.flatMap(r => r.request === null ? [] : [r.request]);
  const feedbackCount = goodRows.filter(r => r.stem !== null).length;
  const selectedLevels = new Set(goodRows.flatMap(r => r.selected === null ? [] : [r.selected]));
  const missingTravel = goodRows.length >= 24 && feedbackCount < goodRows.length / 2 &&
    selectedLevels.size >= 3;
  const actuatorCheck = goodRows.length > 0 && (
    commands.length < goodRows.length / 2 ||
    (commands.length >= 24 && new Set(commands).size === 1 && new Set(values).size > 1)
  );
  const adequate = observed.length >= 24 && observed.length >= 0.8 * samples.length;
  const coarseMeasurement = adequate && levels >= 2 && levels <= 12 &&
    values.slice(1).filter((v,i) => v !== values[i]).length >= 8;
  const center = adequate ? median(values) : 0;
  const deviations = values.map(v => Math.abs(v - center));
  const peak = adequate ? Math.max(...deviations) : 0;
  const peakIndex = deviations.indexOf(peak);
  const context = Math.max(4, Math.floor(observed.length * 0.05));
  const nearPeak = observed.slice(Math.max(0, peakIndex - context), peakIndex + context + 1);
  const contiguous = observed.length === samples.length &&
    (sampleOrder || dt.every(seconds => seconds <= 2.5 * cadence));
  const preceding = values.slice(Math.max(0, peakIndex - context), peakIndex);
  const following = values.slice(peakIndex + 1, peakIndex + context + 1);
  // A new operating plateau can be far from the global median for a long
  // time. Require a local departure and recovery on a steady setpoint.
  const localDeparture = preceding.length === context && following.length === context &&
    Math.abs(values[peakIndex] - median(preceding)) > peak / 2 &&
    Math.abs(values[peakIndex] - median(following)) > peak / 2;
  const independentExcursion = adequate && contiguous && localDeparture && peak > 0 &&
    peak > 8 * median(deviations) && new Set(nearPeak.map(r => r.sp)).size === 1;
  // Compare sustained pre/post levels in each channel's own units. A changing
  // SP alone says nothing about which event produced the PV excursion.
  const spValues = observed.map(r => r.sp!);
  const transitions = spValues.flatMap((v,i) => i && v !== spValues[i-1] ? [i] : []);
  const firstChange = transitions[0], lastChange = transitions.at(-1) ?? 0;
  let setpointEvent = false;
  if (adequate && contiguous && !independentExcursion && transitions.length <= 16 &&
      firstChange >= context && lastChange + context < values.length) {
    const pre = values.slice(firstChange - context, firstChange);
    const post = values.slice(-context);
    const initial = median(pre), final = median(post);
    const noise = Math.max(median(pre.map(v => Math.abs(v - initial))),
      median(post.map(v => Math.abs(v - final))));
    const demand = spValues.at(-1)! - spValues[0];
    setpointEvent = demand * (final - initial) > 0 && Math.abs(final - initial) > 4 * noise;
  }
  let stickSlipCycle = false;
  let ambiguousPeriodicCycle = false;
  if (
    !map.mode &&
    !map.stem &&
    adequate &&
    contiguous &&
    samples.length >= 96 &&
    !independentExcursion &&
    !setpointEvent
  ) {
    const sortedVals = (arr: number[]) => [...arr].sort((a, b) => a - b);
    const q = (s: number[], f: number) => s[Math.floor(f * (s.length - 1))];
    const regularCrossings = (arr: number[]) => {
      const s = sortedVals(arr);
      const lo = q(s, 0.1), hi = q(s, 0.9), span = hi - lo;
      if (span <= 0) return null;
      const ev: number[] = [];
      let prev = 0;
      arr.forEach((v, idx) => {
        const side = v <= lo + 0.25 * span ? -1 : v >= hi - 0.25 * span ? 1 : 0;
        if (side && side !== prev) {
          if (prev) ev.push(idx);
          prev = side;
        }
      });
      if (ev.length < 8 || ev.length > arr.length / 4) return null;
      const iv = sortedVals(ev.slice(1).map((v, idx) => v - ev[idx]));
      if (q(iv, 0.8) > 2 * q(iv, 0.2)) return null;
      return q(iv, 0.5);
    };
    const pvSorted = sortedVals(values);
    const pvSpan = q(pvSorted, 0.9) - q(pvSorted, 0.1);
    const spSpan = Math.max(...spValues) - Math.min(...spValues);
    if (pvSpan > 0 && spSpan <= 0.1 * pvSpan) {
      const c0 = corr(values, commands);
      const dpv = values.slice(1).map((v, idx) => v - values[idx]);
      const mDpv = mean(dpv);
      const v2 = dpv.reduce((s, d) => s + (d - mDpv) ** 2, 0) / dpv.length;
      const v4 = dpv.reduce((s, d) => s + (d - mDpv) ** 4, 0) / dpv.length;
      const kurtDpv = v2 > 1e-18 ? v4 / (v2 * v2) : 0;

      const absDpv = dpv.map(Math.abs);
      const absDop = commands.slice(1).map((v, idx) => Math.abs(v - commands[idx]));
      const p90Pv = q(sortedVals(absDpv), 0.9);
      const p90Op = q(sortedVals(absDop), 0.9);
      let dwellCount = 0;
      if (p90Pv > 1e-12 && p90Op > 1e-12) {
        for (let idx = 0; idx < absDpv.length; idx++) {
          if (absDpv[idx] < 0.15 * p90Pv && absDop[idx] > 0.30 * p90Op) dwellCount++;
        }
      }
      const dwellStickSlip = dwellCount / absDpv.length >= 0.12;

      const pCross = regularCrossings(values);
      const oCross = pCross ? regularCrossings(commands) : null;
      const periodicMatch = Boolean(pCross && oCross && Math.max(pCross, oCross) <= 1.25 * Math.min(pCross, oCross));

      if (c0 !== null && Math.abs(c0) < 0.75 && kurtDpv >= 2.2 && (periodicMatch || dwellStickSlip)) {
        stickSlipCycle = true;
      } else if (periodicMatch) {
        ambiguousPeriodicCycle = true;
      }
    }
  }
  return {
    sampleOrder, identified: !!map.loop, modeMapped: !!map.mode,
    coarseMeasurement, setpointEvent, independentExcursion, actuatorCheck, adequate,
    feedbackCount, missingTravel,
    stickSlipCycle,
    ambiguousPeriodicCycle,
    movingOutputAtSteadyDemand: contiguous && adequate && transitions.length === 0 && new Set(commands).size >= 3,
    loop: [...ids][0],
    start,
    end,
    count: samples.length,
    autoCount: auto.length,
    manualCount: samples.filter((r) => r.mode === "MAN" || r.mode === "MANUAL")
      .length,
    badCount: samples.filter((r) => !r.good).length,
    qualityMapped: !!map.quality,
    cadence,
    duration,
    coverage: seconds / duration,
    mae: seconds && !sampleOrder ? area / seconds : null,
    load: loads.length === auto.length ? band(loads) : null,
    sp: band(sps),
    grade: grades.size === 1 ? [...grades][0] || null : null,
    moves,
    blocked,
    overrideFraction: isolated.length
      ? isolated.filter((x) => x >= 2).length / isolated.length
      : null,
    upstreamCorrelation: corr(press, err),
  };
}
export function explain(w: WindowSummary) {
  const uncertain = w.autoCount < 12 || w.coverage < 0.8;
  const sticking = w.moves >= 3 && w.blocked / w.moves >= 0.5,
    override = (w.overrideFraction ?? 0) >= 0.2;
  const coupled =
    w.upstreamCorrelation !== null && Math.abs(w.upstreamCorrelation) >= 0.7;
  const hypotheses = [
    {
      name: "Selector or override activity",
      evidence:
        w.overrideFraction === null
          ? "Selected command unavailable."
          : Math.round(100 * w.overrideFraction) +
            "% of paired samples differ from requested output by at least 2 percentage points.",
      test: "Check selector status and active limits at the divergence.",
    },
    {
      name: "Valve travel lag or friction",
      evidence: w.moves
        ? w.blocked +
          " of " +
          w.moves +
          " selected-command moves of at least 1 point had under 0.2 points of simultaneous stem travel."
        : w.feedbackCount === 0 ? "Measured actuator travel unavailable in this window."
        : "No qualifying paired command and stem moves.",
      test: "Compare delayed stem travel on both directions of movement with the positioner diagnostic. Normal travel after actuator lag weakens this explanation.",
    },
    {
      name: "Upstream disturbance",
      evidence:
        w.upstreamCorrelation === null
          ? "Insufficient varying upstream and process data."
          : "Same-time upstream pressure / tracking-error correlation " +
            w.upstreamCorrelation.toFixed(2) +
            ".",
      test: "Check whether the upstream change consistently leads the error at comparable load.",
    },
    {
      name: "Controller tuning or operating mode",
      evidence:
        w.manualCount +
        " manual samples. " +
        w.autoCount +
        " usable AUTO samples. These signals alone cannot identify tuning as the cause.",
      test: "Check operator intent, setpoint changes and tuning history before proposing a retune.",
    },
  ];
  const contextual = w.manualCount > 0 && uncertain
    ? "Ask the shift lead about operator intent and separate manual operation from automatic control."
    : !w.adequate
    ? w.actuatorCheck
      ? "Verify the output tag and retrieve actual actuator feedback (fan speed, stage or valve position) for this window."
      : "Check tag mapping, sample quality and gaps before evaluating the loop."
    : w.actuatorCheck
      ? "Check whether the constant output is held or a placeholder; compare with actual fan speed, stage or valve position."
    : w.coarseMeasurement
        ? "Check sensor resolution and historian compression against the raw measurement."
        : w.setpointEvent
          ? "Check the setpoint command and expected settling with operations before escalating."
          : w.independentExcursion
            ? "Compare upstream and load events at the PV excursion while the setpoint was steady; check measurement quality at the same time."
          : w.missingTravel
            ? "Retrieve measured actuator travel or drive speed alongside the changing selected command."
          : !w.modeMapped || uncertain
            ? "Confirm mode history and the operator-reported excursion for this interval."
            : "Monitor and confirm a repeatable excursion against the operating tolerance.";
  const action = !uncertain && override
      ? "Review the selector event log with operations before investigating the valve."
      : !uncertain && sticking
        ? "Request a positioner review with maintenance; check lag and friction against selected commands."
        : !uncertain && coupled
          ? "Compare upstream onset and lag with the same loop at matching throughput."
          : contextual;
  const disposition = action === contextual ? "Abstain from fault diagnosis" : "Investigate observed evidence";
  const firstCheckDetail = w.stickSlipCycle && action.startsWith("Confirm mode history")
    ? "Repeated PV and output reversals show quadrature phase lag and non-sinusoidal slip jumps. Compare selected output with independently measured actuator travel after allowing for normal travel time."
    : w.ambiguousPeriodicCycle && action.startsWith("Confirm mode history")
      ? "PV and output cycle at a matching period with linear coupling. Period alone cannot separate an external cycle from feedback oscillation; compare upstream feed or pressure at this period before pulling the valve."
      : !w.modeMapped && w.movingOutputAtSteadyDemand &&
        action.startsWith("Confirm mode history")
        ? "The setpoint stayed steady while the output moved. Overlay controller request and selected output, or check the mode and selector history to identify who commanded the movement."
        : undefined;
  return { hypotheses, action, disposition, firstCheckDetail };
}
export type Outcome = "Improved" | "Target missed" | "Inconclusive";
export function assess(
  before: WindowSummary,
  after: WindowSummary,
  actionTime: number,
  target: number,
): { status: Outcome; reason: string; change: number | null } {
  const unknown = (reason: string) => ({
    status: "Inconclusive" as const,
    reason,
    change: null,
  });
  if (before.sampleOrder || after.sampleOrder || before.identified === false || after.identified === false)
    return unknown("Both exports need an identified loop and timezone-resolved timestamps.");
  if (before.loop !== after.loop) return unknown("Loop IDs differ.");
  if (
    !Number.isFinite(actionTime) ||
    actionTime <= before.end ||
    after.start < actionTime
  )
    return unknown(
      "Baseline must precede the action and follow-up must begin after it.",
    );
  if (!Number.isFinite(target) || target <= 0 || target > 100)
    return unknown("Choose a reduction target in (0, 100].");
  for (const [label, w] of [["Baseline", before], ["Follow-up", after]] as const) {
    if (!w.qualityMapped || w.autoCount < 12)
      return unknown(label + " needs a mapped quality flag and at least 12 usable AUTO samples.");
    if (w.autoCount !== w.count || w.coverage < 1 - 1e-9)
      return unknown(label + " has " + (100 * w.coverage).toFixed(2) +
        "% usable AUTO time. Excluded samples or time gaps can hide tracking error.");
  }
  if (!before.grade || before.grade !== after.grade)
    return unknown("A common, single grade is required.");
  if (
    after.duration < 0.8 * before.duration ||
    after.duration > 1.25 * before.duration ||
    after.cadence < 0.8 * before.cadence ||
    after.cadence > 1.25 * before.cadence
  )
    return unknown(
      "Sampling cadence or observation duration differs by more than the comparison band (0.8–1.25×).",
    );
  for (const key of ["load", "sp"] as const) {
    const a = before[key],
      b = after[key];
    if (!a || !b) return unknown("Missing comparable " + key + " data.");
    const tol = Math.max(
      1e-9,
      Math.abs(a.median) * (key === "load" ? 0.1 : 0.02),
    );
    if (
      Math.max(
        Math.abs(a.min - a.median),
        Math.abs(a.max - a.median),
        Math.abs(b.min - a.median),
        Math.abs(b.max - a.median),
      ) > tol
    )
      return unknown(
        "Operating ranges differ or vary too widely for " + key + ".",
      );
  }
  if (before.mae === null || before.mae <= 1e-9 || after.mae === null)
    return unknown("No measurable baseline error or follow-up error.");
  const change = (100 * (before.mae - after.mae)) / before.mae;
  return {
    status: change >= target ? "Improved" : "Target missed",
    reason:
      "Observed change in time-weighted mean absolute tracking error. Other changes during the interval may contribute.",
    change,
  };
}
