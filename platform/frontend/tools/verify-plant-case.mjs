#!/usr/bin/env node

import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { assertPlantCaseBundleSize, parsePlantCaseBundle } from "../src/lib/plantCase.ts";
import { maxExportBytes, parseCsv, selectWindow, summarize } from "../src/lib/historian.ts";

const verifierName = "control-os.plant-case-verifier.v1";
const require = createRequire(import.meta.url);
const { parseOffsetIsoTimestamp } = require("../src/lib/sourceScope.js");
const reviewEventKinds = new Set([
  "baseline_imported", "independent_check", "observation_recorded", "action_recorded", "followup_recorded",
]);

async function sha256File(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

function addHashReference(references, owner, hash) {
  if (typeof hash === "string" && /^[a-f\d]{64}$/i.test(hash)) {
    references.push({ owner, sha256: hash.toLowerCase() });
  }
}

function collectReferences(bundle) {
  const references = [];
  const review = bundle.record?.review;
  if (review && typeof review === "object" && !Array.isArray(review)) {
    addHashReference(references, "record.review.baseline", review.baseline?.sha256);
    for (const [index, check] of (Array.isArray(review.checks) ? review.checks : []).entries()) {
      addHashReference(references, `record.review.checks[${index}].evidence`, check?.evidence?.sha256);
    }
    for (const [index, event] of (Array.isArray(review.events) ? review.events : []).entries()) {
      for (const hash of Array.isArray(event?.sourceSha256) ? event.sourceSha256 : []) {
        addHashReference(references, `record.review.events[${index}]`, hash);
      }
    }
  }

  for (const [workspace, record] of Object.entries(bundle.workspaces ?? {})) {
    const history = record?.result?.history;
    for (const [index, event] of (Array.isArray(history) ? history : []).entries()) {
      for (const hash of Array.isArray(event?.sourceSha256) ? event.sourceSha256 : []) {
        addHashReference(references, `workspaces.${workspace}.history[${index}]`, hash);
      }
    }
  }
  return references;
}

function sourceWindowKey(window) {
  if (!window || typeof window !== "object") return "null";
  return JSON.stringify(Object.fromEntries(Object.keys(window).sort().map((key) => [key, window[key]])));
}

function findReferenceIssues(bundle, references) {
  const registered = new Set(bundle.sources.map((source) => source.sha256.toLowerCase()));
  const unregistered = [...new Map(references
    .filter((reference) => !registered.has(reference.sha256))
    .map((reference) => [`${reference.owner}\u0000${reference.sha256}`, reference])).values()]
    .sort((a, b) => a.owner.localeCompare(b.owner) || a.sha256.localeCompare(b.sha256));

  const referencedByWorkspace = new Set(references
    .filter((reference) => reference.owner.startsWith("workspaces."))
    .map((reference) => reference.sha256));
  const byHash = new Map();
  for (const source of bundle.sources) {
    const hash = source.sha256.toLowerCase();
    if (!referencedByWorkspace.has(hash)) continue;
    const matches = byHash.get(hash) ?? [];
    matches.push(source);
    byHash.set(hash, matches);
  }
  const ambiguousWindows = [...byHash]
    .map(([sha256, sources]) => ({
      sha256,
      sources: sources.map((source) => ({ id: source.id, name: source.name, window: source.window ?? null })),
      windowCount: new Set(sources.map((source) => sourceWindowKey(source.window))).size,
    }))
    .filter((entry) => entry.windowCount > 1)
    .sort((a, b) => a.sha256.localeCompare(b.sha256));

  return { unregistered, ambiguousWindows };
}

function stableJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
}

function timestampFromMilliseconds(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function reviewEvidence(bundle) {
  const review = bundle.record?.review;
  if (!review || typeof review !== "object" || Array.isArray(review)) return [];
  const entries = [];
  if (review.baseline && typeof review.baseline === "object")
    entries.push({ id: "baseline", evidence: review.baseline });
  for (const [index, check] of (Array.isArray(review.checks) ? review.checks : []).entries()) {
    if (check?.evidence && typeof check.evidence === "object")
      entries.push({ id: `follow-up-${index + 1}`, evidence: check.evidence });
  }
  return entries;
}

async function reconstructReviewWindows(bundle, sourcePaths, sourceFiles) {
  const sourcesByHash = new Map();
  for (const source of bundle.sources) {
    const hash = source.sha256.toLowerCase();
    const matches = sourcesByHash.get(hash) ?? [];
    matches.push(source);
    sourcesByHash.set(hash, matches);
  }
  const fileByHash = new Map();
  for (const result of sourceFiles) {
    if (result.status === "verified") {
      const list = fileByHash.get(result.expectedSha256) ?? [];
      list.push(sourcePaths[result.id]);
      fileByHash.set(result.expectedSha256, list);
    }
  }

  const checks = [];
  for (const { id, evidence } of reviewEvidence(bundle)) {
    const hash = typeof evidence.sha256 === "string" ? evidence.sha256.toLowerCase() : "";
    const registered = sourcesByHash.get(hash) ?? [];
    const firstSample = evidence.firstSample;
    const lastSample = evidence.lastSample;
    const sourceSampleCount = evidence.sourceSampleCount;
    const hasWindow = evidence.window && typeof evidence.window === "object";
    if (!hasWindow) continue;
    const check = { id, sha256: hash, status: "incomplete" };
    checks.push(check);
    if (!evidence.mapping || typeof evidence.mapping !== "object" ||
        !Number.isSafeInteger(firstSample) || !Number.isSafeInteger(lastSample) ||
        !Number.isSafeInteger(sourceSampleCount)) {
      check.reason = "The review record lacks a mapping or exact source-row bounds.";
      continue;
    }
    const windowStart = evidence.window.sampleOrder === true ? undefined
      : timestampFromMilliseconds(evidence.window.start);
    const windowEnd = evidence.window.sampleOrder === true ? undefined
      : timestampFromMilliseconds(evidence.window.end);
    const exactRegistration = windowStart !== null && windowEnd !== null
      ? registered.filter((source) =>
        source.window?.firstSample === firstSample && source.window?.lastSample === lastSample &&
        source.window?.sourceSamples === sourceSampleCount && source.window?.start === windowStart &&
        source.window?.end === windowEnd)
      : [];
    if (!exactRegistration.length) {
      check.status = "mismatch";
      check.reason = "No registered source window matches the review's source-row bounds.";
      continue;
    }
    const paths = fileByHash.get(hash) ?? [];
    if (!paths.length) {
      check.reason = "The original source file was not supplied or did not verify.";
      continue;
    }
    try {
      if ((await stat(paths[0])).size > maxExportBytes) {
        check.reason = "The original source exceeds the 32 MB local CSV verification limit.";
        continue;
      }
      const raw = await readFile(paths[0]);
      const csv = parseCsv(new TextDecoder("utf-8", { fatal: true }).decode(raw));
      if (csv.rows.length !== sourceSampleCount) {
        check.status = "mismatch";
        check.reason = "The source row count differs from the recorded source-row count.";
        continue;
      }
      const actual = summarize(selectWindow(csv, firstSample, lastSample), evidence.mapping,
        { requestInPercent: evidence.requestInPercent === true });
      if (stableJson(actual) !== stableJson(evidence.window)) {
        check.status = "mismatch";
        check.reason = "Recomputed window statistics differ from the recorded review window.";
        continue;
      }
      check.status = "verified";
    } catch (error) {
      check.status = "mismatch";
      check.reason = error instanceof Error ? error.message : "The review window could not be reconstructed.";
    }
  }
  return {
    status: checks.some((check) => check.status === "mismatch") ? "invalid"
      : checks.some((check) => check.status === "incomplete") ? "incomplete"
        : checks.length ? "verified" : "not_applicable",
    reconstructed: checks.filter((check) => check.status === "verified").length,
    checks,
  };
}

function auditPlantCaseProcess(bundle) {
  const review = bundle.record?.review;
  if (!review || typeof review !== "object" || Array.isArray(review)) {
    return {
      ruleSet: "control-os.plant-case-process-audit.v1",
      status: "not_applicable",
      reviewMode: "unrecognized",
      followUp: "unknown",
      recordedChecks: 0,
      findings: [],
    };
  }

  const findings = [];
  const add = (code, severity, location, detail) => findings.push({ code, severity, location, detail });
  const hasHash = (value) => typeof value === "string" && /^[a-f\d]{64}$/i.test(value);
  const shadow = review.shadow && typeof review.shadow === "object" ? review.shadow : undefined;
  const independent = shadow?.independent && typeof shadow.independent === "object" ? shadow.independent : undefined;
  const events = Array.isArray(review.events) ? review.events : undefined;
  const checks = Array.isArray(review.checks) ? review.checks : [];
  const action = review.action && typeof review.action === "object" ? review.action : undefined;

  if (!review.baseline || typeof review.baseline !== "object" || !hasHash(review.baseline.sha256)) {
    add("baseline_evidence_fingerprint_missing", "warning", "record.review.baseline.sha256",
      "The case review has no valid baseline evidence fingerprint.");
  }
  if (review.action !== undefined && !action) {
    add("action_record_malformed", "error", "record.review.action",
      "The recorded action is not an object.");
  }
  if (action) {
    for (const field of ["owner", "taken"]) {
      if (typeof action[field] !== "string" || !action[field].trim()) {
        add(`action_${field}_missing`, "warning", `record.review.action.${field}`,
          `The recorded action ${field} is missing.`);
      }
    }
  }
  checks.forEach((check, index) => {
    if (!hasHash(check?.evidence?.sha256)) {
      add("follow_up_evidence_fingerprint_missing", "warning", `record.review.checks[${index}].evidence.sha256`,
        "The follow-up evidence has no valid source fingerprint.");
    }
    if (typeof check?.outcome?.status !== "string" || !check.outcome.status.trim()) {
      add("follow_up_outcome_missing", "warning", `record.review.checks[${index}].outcome.status`,
        "The follow-up has no recorded outcome status.");
    }
  });

  let frozenAt;
  if (shadow) {
    frozenAt = typeof shadow.frozenAt === "string" ? parseOffsetIsoTimestamp(shadow.frozenAt) : undefined;
    if (frozenAt === undefined) {
      add("shadow_freeze_time_missing_or_invalid", "warning", "record.review.shadow.frozenAt",
        "The shadow record has no unambiguous offset-aware freeze timestamp.");
    }
    if (!independent) {
      add("shadow_independent_check_pending", "warning", "record.review.shadow.independent",
        "The advice was frozen, but the independent first check has not been recorded in this bundle.");
    }
  }

  if (independent) {
    for (const field of ["reviewer", "firstCheck"]) {
      if (typeof independent[field] !== "string" || !independent[field].trim()) {
        add(`independent_${field}_missing`, "warning", `record.review.shadow.independent.${field}`,
          `The independent review ${field} is not recorded.`);
      }
    }
    if (typeof independent.reviewerShift !== "string" || !independent.reviewerShift.trim()) {
      add("independent_reviewer_shift_missing", "warning", "record.review.shadow.independent.reviewerShift",
        "The review shift is not recorded.");
    }

    const startedAt = typeof independent.startedAt === "string"
      ? parseOffsetIsoTimestamp(independent.startedAt) : undefined;
    const recordedAt = typeof independent.recordedAt === "string"
      ? parseOffsetIsoTimestamp(independent.recordedAt) : undefined;
    if (startedAt === undefined) {
      add("independent_start_time_missing_or_invalid", "warning", "record.review.shadow.independent.startedAt",
        "The independent review start time is missing or is not an unambiguous offset-aware timestamp.");
    }
    if (recordedAt === undefined) {
      add("independent_record_time_missing_or_invalid", "error", "record.review.shadow.independent.recordedAt",
        "The independent first-check record time is missing or invalid.");
    }
    if (frozenAt !== undefined && startedAt !== undefined && startedAt < frozenAt) {
      add("independent_review_started_before_freeze", "error", "record.review.shadow.independent.startedAt",
        "The recorded review start precedes the advice freeze timestamp.");
    }
    if (startedAt !== undefined && recordedAt !== undefined && recordedAt < startedAt) {
      add("independent_check_recorded_before_start", "error", "record.review.shadow.independent.recordedAt",
        "The independent first check is timestamped before its recorded review start.");
    }

    const activeSeconds = independent.activeSeconds;
    const elapsedSeconds = independent.elapsedSeconds;
    if (typeof activeSeconds !== "number" || !Number.isFinite(activeSeconds) || activeSeconds < 0) {
      add("active_review_time_missing_or_invalid", "warning", "record.review.shadow.independent.activeSeconds",
        "Active review duration is missing or invalid.");
    }
    if (typeof elapsedSeconds !== "number" || !Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
      add("elapsed_review_time_missing_or_invalid", "warning", "record.review.shadow.independent.elapsedSeconds",
        "Elapsed review duration is missing or invalid; this can occur in older case records.");
    }
    if (typeof activeSeconds === "number" && Number.isFinite(activeSeconds) && activeSeconds >= 0 &&
        typeof elapsedSeconds === "number" && Number.isFinite(elapsedSeconds) && elapsedSeconds >= 0 &&
        activeSeconds > elapsedSeconds) {
      add("active_review_exceeds_elapsed_time", "error", "record.review.shadow.independent",
        "Active review duration exceeds elapsed review duration.");
    }
  }

  if (events) {
    const eventIds = new Set();
    let previousTime;
    for (const [index, event] of events.entries()) {
      const location = `record.review.events[${index}]`;
      if (!event || typeof event !== "object" || Array.isArray(event)) {
        add("review_event_malformed", "error", location, "A review timeline entry is not an object.");
        continue;
      }
      if (typeof event.id === "string" && event.id) {
        if (eventIds.has(event.id)) add("review_event_id_reused", "error", `${location}.id`,
          "A review timeline event ID appears more than once.");
        eventIds.add(event.id);
      } else {
        add("review_event_id_missing", "warning", `${location}.id`,
          "The review timeline event has no stable ID.");
      }
      if (!reviewEventKinds.has(event.kind)) {
        add("review_event_kind_unknown", "warning", `${location}.kind`,
          "The review timeline event kind is missing or is not recognized by this audit version.");
      }
      const time = typeof event.recordedAt === "string" ? parseOffsetIsoTimestamp(event.recordedAt) : undefined;
      if (time === undefined) {
        add("review_event_time_missing_or_invalid", "warning", `${location}.recordedAt`,
          "The review event lacks an unambiguous offset-aware timestamp.");
      } else if (previousTime !== undefined && time < previousTime) {
        add("review_events_out_of_order", "warning", location,
          "Review timeline entries are not ordered by their recorded timestamps.");
      }
      if (time !== undefined) previousTime = time;
    }
    if (independent) {
      const independentEvents = events.filter((event) => event?.kind === "independent_check");
      if (independentEvents.length === 0) {
        add("independent_check_event_missing", "warning", "record.review.events",
          "The shadow record contains a first check but no independent_check timeline event.");
      } else if (independentEvents.length > 1) {
        add("independent_check_event_duplicated", "warning", "record.review.events",
          "The timeline contains multiple independent_check events for one shadow review.");
      }
      const independentEvent = independentEvents[0];
      const recordTime = typeof independent.recordedAt === "string"
        ? parseOffsetIsoTimestamp(independent.recordedAt) : undefined;
      const eventTime = typeof independentEvent?.recordedAt === "string"
        ? parseOffsetIsoTimestamp(independentEvent.recordedAt) : undefined;
      if (recordTime !== undefined && eventTime !== undefined && eventTime < recordTime) {
        add("independent_timeline_event_precedes_record", "error", "record.review.events",
          "The independent_check timeline event predates the recorded first check.");
      }
      if (independentEvent?.detail !== undefined && independentEvent.detail !== independent.firstCheck) {
        add("independent_timeline_detail_mismatch", "warning", "record.review.events",
          "The independent_check timeline detail differs from the first check stored in the shadow record.");
      }
      if (independentEvent?.actor !== undefined && independentEvent.actor !== independent.reviewer) {
        add("independent_timeline_reviewer_mismatch", "warning", "record.review.events",
          "The independent_check timeline reviewer differs from the reviewer stored in the shadow record.");
      }
    }
    if (review.baseline && !events.some((event) => event?.kind === "baseline_imported")) {
      add("baseline_import_event_missing", "warning", "record.review.events",
        "The case has baseline evidence but no baseline_imported timeline event.");
    }
    if (action && !events.some((event) => event?.kind === "action_recorded")) {
      add("action_event_missing", "warning", "record.review.events",
        "An action is recorded without an action_recorded timeline event.");
    }
    const followUpEvents = events.filter((event) => event?.kind === "followup_recorded").length;
    if (checks.length > followUpEvents) {
      add("follow_up_timeline_events_missing", "warning", "record.review.events",
        "One or more recorded follow-up checks have no followup_recorded timeline event.");
    } else if (followUpEvents > checks.length) {
      add("follow_up_timeline_events_exceed_checks", "warning", "record.review.events",
        "The timeline contains more follow-up events than the case contains follow-up checks.");
    }
  } else if (shadow || action || checks.length) {
    add("review_timeline_not_recorded", "warning", "record.review.events",
      "This case has review data but no decision event timeline; this may be a legacy record.");
  }

  if (shadow && independent && action && typeof action.time === "number" && Number.isFinite(action.time)) {
    const reviewedAt = typeof independent.recordedAt === "string"
      ? parseOffsetIsoTimestamp(independent.recordedAt) : undefined;
    if (reviewedAt !== undefined && action.time < reviewedAt) {
      add("action_precedes_independent_review", "info", "record.review.action.time",
        "The action predates the independent review. This can describe a historical replay and does not establish prospective first-check timing.");
    }
  }
  if (action && (typeof action.time !== "number" || !Number.isFinite(action.time) ||
      !Number.isFinite(new Date(action.time).getTime()))) {
    add("action_time_missing_or_invalid", "warning", "record.review.action.time",
      "The recorded action has no valid timestamp.");
  }

  if (!action && checks.length > 0) {
    add("follow_up_before_action", "error", "record.review.checks",
      "Follow-up checks are recorded even though the case has no recorded action.");
  }
  const followUp = checks.length > 0
    ? action ? "recorded" : "recorded_without_action"
    : action ? "awaiting_follow_up" : "awaiting_action";
  const hasErrors = findings.some((finding) => finding.severity === "error");
  const hasWarnings = findings.some((finding) => finding.severity === "warning");
  return {
    ruleSet: "control-os.plant-case-process-audit.v1",
    status: hasErrors ? "inconsistent" : hasWarnings ? "incomplete" : "consistent",
    reviewMode: shadow ? "shadow" : "standard",
    followUp,
    recordedChecks: checks.length,
    checkOutcomes: checks.map((check, index) => ({
      index,
      status: typeof check?.outcome?.status === "string" ? check.outcome.status : "unrecorded",
    })),
    findings,
  };
}

export async function verifyPlantCaseText(text, sourcePaths = {}) {
  const bundle = await parsePlantCaseBundle(text);
  const suppliedIds = new Set(Object.keys(sourcePaths));
  const knownIds = new Set(bundle.sources.map((source) => source.id));
  const unknownIds = [...suppliedIds].filter((id) => !knownIds.has(id)).sort();
  if (unknownIds.length) throw Error(`Source mapping references unknown source ID(s): ${unknownIds.join(", ")}`);

  const sourceFiles = await Promise.all(bundle.sources.map(async (source) => {
    const expectedSha256 = source.sha256.toLowerCase();
    if (!Object.hasOwn(sourcePaths, source.id)) {
      return { id: source.id, name: source.name, expectedSha256, status: "not_provided" };
    }
    try {
      const actualSha256 = await sha256File(sourcePaths[source.id]);
      return {
        id: source.id,
        name: source.name,
        expectedSha256,
        actualSha256,
        status: actualSha256 === expectedSha256 ? "verified" : "mismatch",
      };
    } catch {
      return { id: source.id, name: source.name, expectedSha256, status: "unreadable" };
    }
  }));

  const references = collectReferences(bundle);
  const referenceIssues = findReferenceIssues(bundle, references);
  const windowReconstruction = await reconstructReviewWindows(bundle, sourcePaths, sourceFiles);
  const mismatches = sourceFiles.filter((source) => source.status === "mismatch");
  const unreadable = sourceFiles.filter((source) => source.status === "unreadable");
  const notProvided = sourceFiles.filter((source) => source.status === "not_provided");
  const hasReferenceGaps = referenceIssues.unregistered.length > 0 || referenceIssues.ambiguousWindows.length > 0;
  const status = mismatches.length || unreadable.length || windowReconstruction.status === "invalid" ? "invalid"
    : notProvided.length || hasReferenceGaps || windowReconstruction.status === "incomplete" ? "incomplete"
      : "verified";

  return {
    verifier: verifierName,
    status,
    caseId: bundle.caseId,
    schema: bundle.schema,
    bundle: { status: "verified", sha256: bundle.bundleSha256.toLowerCase() },
    sources: {
      status: mismatches.length || unreadable.length ? "invalid"
        : notProvided.length ? "incomplete"
          : "verified",
      registered: bundle.sources.length,
      provided: sourceFiles.length - notProvided.length,
      verified: sourceFiles.filter((source) => source.status === "verified").length,
      files: sourceFiles,
    },
    references: {
      status: hasReferenceGaps ? "incomplete" : "verified",
      unregistered: referenceIssues.unregistered,
      ambiguousSourceWindows: referenceIssues.ambiguousWindows,
    },
    windowReconstruction,
    processAudit: auditPlantCaseProcess(bundle),
    limits: [
      "SHA-256 verifies content identity only; it does not establish who authored or approved the bundle.",
      "Source files not explicitly supplied to this run are reported as not_provided and are not independently verified.",
    ],
  };
}

function parseArguments(args) {
  const result = { bundlePath: undefined, sourcePaths: {}, help: false };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--help" || arg === "-h") result.help = true;
    else if (arg === "--source") {
      const mapping = args[++index];
      const equals = mapping?.indexOf("=") ?? -1;
      if (equals < 1 || equals === mapping.length - 1) throw Error("--source expects SOURCE_ID=PATH.");
      const id = mapping.slice(0, equals);
      if (Object.hasOwn(result.sourcePaths, id)) throw Error(`Source ID mapped more than once: ${id}`);
      result.sourcePaths[id] = mapping.slice(equals + 1);
    } else if (arg.startsWith("-")) throw Error(`Unknown option: ${arg}`);
    else if (result.bundlePath) throw Error("Only one Plant Case Bundle path is allowed.");
    else result.bundlePath = arg;
  }
  if (!result.help && !result.bundlePath) throw Error("A Plant Case Bundle JSON path is required.");
  return result;
}

const usage = `Usage: node --experimental-strip-types tools/verify-plant-case.mjs BUNDLE.json [--source SOURCE_ID=PATH]...\n\nReads a local Plant Case Bundle and optional source files. Emits a stable JSON report.\nExit codes: 0 bundle, supplied sources, references, and process audit pass; 1 invalid bundle/source or inconsistent process timeline; 2 valid but incomplete source or process evidence.`;

async function main(args) {
  let options;
  try {
    options = parseArguments(args);
  } catch (error) {
    process.stderr.write(`${error.message}\n${usage}\n`);
    process.exitCode = 1;
    return;
  }
  if (options.help) {
    process.stdout.write(`${usage}\n`);
    return;
  }

  let report;
  try {
    const bundleStat = await stat(options.bundlePath);
    assertPlantCaseBundleSize(bundleStat.size);
    const text = await readFile(options.bundlePath, "utf8");
    report = await verifyPlantCaseText(text, options.sourcePaths);
  } catch (error) {
    report = {
      verifier: verifierName,
      status: "invalid",
      error: error instanceof Error ? error.message : "Plant Case verification failed.",
    };
  }
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.status === "invalid" || report.processAudit?.status === "inconsistent") process.exitCode = 1;
  else if (report.status === "incomplete" || report.processAudit?.status === "incomplete") process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
