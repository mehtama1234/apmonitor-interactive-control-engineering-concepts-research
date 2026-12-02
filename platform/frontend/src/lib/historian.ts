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
  "loop",
  "pv",
  "sp",
  "request",
  "mode",
];
export const labels: Record<Field, string> = {
  timestamp: "Timestamp with UTC offset",
  loop: "Loop ID",
  pv: "Process value",
  sp: "Setpoint",
  request: "Requested output (%)",
  selected: "Selected command (%)",
  stem: "Measured stem travel (%)",
  upstream: "Upstream pressure",
  mode: "Controller mode",
  load: "Production rate",
  grade: "Grade / regime",
  quality: "Sample quality",
};
export type Csv = { headers: string[]; rows: string[][] };
export function parseCsv(input: string): Csv {
  const text = input.replace(/^\uFEFF/, "");
  if (text.length > 4_000_000) throw Error("Use an export under 4 MB.");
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
    } else if (ch === ",") {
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
      "Supply a comma-separated header with unique column names and data rows.",
    );
  if (rows.length > 30000)
    throw Error("Select a window containing at most 30,000 samples.");
  if (rows.some((r) => r.length !== headers.length))
    throw Error("Each row must have the same number of columns as the header.");
  return { headers, rows };
}
export function autoMap(headers: string[]): Mapping {
  const mapping: Mapping = {};
  for (const f of fields) {
    const h = headers.find((v) => v.toLowerCase() === f);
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
export function summarize(csv: Csv, map: Mapping) {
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
  let previous = -Infinity;
  const samples = csv.rows.map((row, i) => {
    const get = (f: Field) => row[ix[f]] || "";
    const fail = (why: string): never => {
      throw Error("Data row " + (i + 1) + ": " + why);
    };
    const numeric = (f: Field, percent = false) => {
      const raw = get(f);
      if (!raw) return null;
      if (
        !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) ||
        !Number.isFinite(+raw) ||
        (percent && (+raw < 0 || +raw > 100))
      )
        fail("invalid " + labels[f]);
      return +raw;
    };
    const ts = get("timestamp"),
      time = Date.parse(ts);
    if (
      !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/i.test(ts) ||
      !Number.isFinite(time) ||
      time <= previous
    )
      fail("use strictly increasing ISO timestamps with timezone.");
    previous = time;
    const loop = get("loop");
    if (!loop) fail("missing loop ID");
    ids.add(loop);
    const mode = get("mode").toUpperCase();
    const good =
      !map.quality ||
      ["GOOD", "OK", "1"].includes(get("quality").toUpperCase());
    const pv = numeric("pv"),
      sp = numeric("sp"),
      request = numeric("request", true);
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
    if (b.selected !== null) isolated.push(Math.abs(b.selected - b.request!));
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
  return {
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
    mae: seconds ? area / seconds : null,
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
  const action = uncertain
    ? "Ask the shift lead about operating mode and retrieve a longer good-quality AUTO window."
    : override
      ? "Review the selector event log with operations before investigating the valve."
      : sticking
        ? "Request a positioner review with maintenance; check lag and friction against selected commands."
        : coupled
          ? "Compare upstream onset and lag with the same loop at matching throughput."
          : w.overrideFraction === null
            ? "Retrieve the selected output and measured stem travel for this interval."
            : "Review this interval with the operator and identify a second occurrence before proposing a control change.";
  return { hypotheses, action };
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
  if (
    [before, after].some(
      (w) => w.coverage < 0.8 || w.autoCount < 12 || !w.qualityMapped,
    )
  )
    return unknown(
      "Both windows need a mapped quality flag, 12 usable AUTO samples, and 80% time coverage.",
    );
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
