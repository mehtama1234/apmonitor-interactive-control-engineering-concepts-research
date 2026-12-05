#!/usr/bin/env node

import { readFile, stat } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import {
  assertPlantCaseHistorySize,
  canonicalPlantCaseJson,
  parsePlantCaseHistory,
} from "../src/lib/plantCase.ts";
import { verifyPlantCaseText } from "./verify-plant-case.mjs";

const verifierName = "control-os.plant-case-history-verifier.v1";

function parseArguments(args) {
  const options = { historyPath: undefined, sourcePaths: new Map(), help: false };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--source") {
      const value = args[++index];
      const mapping = value?.indexOf(":") ?? -1;
      const equals = mapping < 0 ? -1 : value.indexOf("=", mapping + 1);
      if (mapping < 1 || equals <= mapping + 1 || equals === value.length - 1)
        throw Error("--source expects REVISION:SOURCE_ID=PATH (revision numbers start at 1).");
      const revision = Number(value.slice(0, mapping));
      const sourceId = value.slice(mapping + 1, equals);
      if (!Number.isSafeInteger(revision) || revision < 1) throw Error("Source revision must be a positive integer.");
      const key = `${revision}:${sourceId}`;
      if (options.sourcePaths.has(key)) throw Error(`Source mapping repeated: ${key}`);
      options.sourcePaths.set(key, value.slice(equals + 1));
    } else if (arg.startsWith("-")) throw Error(`Unknown option: ${arg}`);
    else if (options.historyPath) throw Error("Only one Plant Case history path is allowed.");
    else options.historyPath = arg;
  }
  if (!options.help && !options.historyPath) throw Error("A Plant Case history JSON path is required.");
  return options;
}

const usage = `Usage: node --experimental-strip-types tools/verify-plant-case-history.mjs HISTORY.json [--source REVISION:SOURCE_ID=PATH]...

Verifies the complete Plant Case revision chain and audits each revision's supplied source files and reconstructable review windows.
Revision numbers start at 1. The same source file can be mapped separately to each revision that references it.
Exit codes: 0 all revision, source, window, reference and process checks pass; 1 invalid history, source/window evidence or process timeline; 2 valid history with incomplete evidence or process metadata.
SHA-256 verifies content and lineage only; it does not authenticate authorship or site approval.`;

async function verifyHistoryText(text, sourceMappings = new Map()) {
  let history;
  try { history = await parsePlantCaseHistory(text); }
  catch (error) {
    return {
      verifier: verifierName,
      status: "invalid",
      error: error instanceof Error ? error.message : "Plant Case history verification failed.",
    };
  }
  for (const [key] of sourceMappings) {
    const revision = Number(key.slice(0, key.indexOf(":")));
    if (revision > history.revisions.length) throw Error(`Source mapping references unknown revision ${revision}.`);
    const sourceId = key.slice(key.indexOf(":") + 1);
    if (!history.revisions[revision - 1].bundle.sources.some((source) => source.id === sourceId))
      throw Error(`Source mapping references unknown source ID in revision ${revision}: ${sourceId}`);
  }

  const revisions = [];
  for (const revision of history.revisions) {
    const sourcePaths = {};
    for (const [key, path] of sourceMappings) {
      if (key.startsWith(`${revision.sequence}:`))
        sourcePaths[key.slice(key.indexOf(":") + 1)] = path;
    }
    const audit = await verifyPlantCaseText(canonicalPlantCaseJson(revision.bundle), sourcePaths);
    revisions.push({
      sequence: revision.sequence,
      bundleSha256: revision.bundle.bundleSha256.toLowerCase(),
      supersedesBundleSha256: revision.supersedesBundleSha256,
      change: revision.change,
      changedPaths: revision.changedPaths,
      audit,
    });
  }

  const statuses = revisions.map(({ audit }) => audit.status);
  const processStatuses = revisions.map(({ audit }) => audit.processAudit?.status ?? "not_applicable");
  const status = statuses.includes("invalid") || processStatuses.includes("inconsistent") ? "invalid"
    : statuses.includes("incomplete") || processStatuses.includes("incomplete") ? "incomplete"
      : "verified";
  return {
    verifier: verifierName,
    status,
    caseId: history.caseId,
    history: { status: "verified", sha256: history.historySha256.toLowerCase(), revisionCount: revisions.length },
    revisions,
    limits: [
      "Revision and bundle SHA-256 values verify content and lineage only; they do not establish authenticated authorship or site approval.",
      "Source files not explicitly supplied for a revision are reported as not_provided and are not independently verified.",
      "Historical actions and recorded observations are not proof that an action occurred or that it caused a measured outcome.",
    ],
  };
}

async function main(args) {
  let options;
  try { options = parseArguments(args); }
  catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n${usage}\n`);
    process.exitCode = 1;
    return;
  }
  if (options.help) {
    process.stdout.write(`${usage}\n`);
    return;
  }

  let report;
  try {
    const metadata = await stat(options.historyPath);
    assertPlantCaseHistorySize(metadata.size);
    const text = await readFile(options.historyPath, "utf8");
    report = await verifyHistoryText(text, options.sourcePaths);
  } catch (error) {
    report = {
      verifier: verifierName,
      status: "invalid",
      error: error instanceof Error ? error.message : "Plant Case history verification failed.",
    };
  }
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.status === "invalid") process.exitCode = 1;
  else if (report.status === "incomplete") process.exitCode = 2;
}

export { verifyHistoryText };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main(process.argv.slice(2));
