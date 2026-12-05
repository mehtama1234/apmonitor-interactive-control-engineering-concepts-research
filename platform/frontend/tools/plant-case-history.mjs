#!/usr/bin/env node

import { readFile, stat, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import {
  appendPlantCaseCorrection,
  assertPlantCaseBundleSize,
  assertPlantCaseHistorySize,
  createPlantCaseHistory,
  parsePlantCaseBundle,
  parsePlantCaseHistory,
} from "../src/lib/plantCase.ts";

function parseArguments(args) {
  const options = { bundle: undefined, history: undefined, output: undefined, actorRole: undefined,
    reason: undefined, recordedAt: undefined, originRecordedAt: undefined, help: false };
  const flags = new Map([
    ["--bundle", "bundle"], ["--history", "history"], ["--output", "output"],
    ["--actor-role", "actorRole"], ["--reason", "reason"], ["--recorded-at", "recordedAt"],
    ["--origin-recorded-at", "originRecordedAt"],
  ]);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--help" || arg === "-h") options.help = true;
    else {
      const key = flags.get(arg);
      if (!key) throw Error(`Unknown option: ${arg}`);
      const value = args[++index];
      if (!value || value.startsWith("--")) throw Error(`${arg} requires a value.`);
      if (options[key]) throw Error(`${arg} may be supplied only once.`);
      options[key] = value;
    }
  }
  if (!options.help && (!options.bundle || !options.output))
    throw Error("--bundle and --output are required.");
  if (!options.help && options.history && (!options.actorRole || !options.reason || !options.recordedAt))
    throw Error("Appending a correction requires --actor-role, --reason, and --recorded-at.");
  if (!options.help && !options.history && (options.actorRole || options.reason || options.recordedAt))
    throw Error("Correction metadata requires --history; the initial v1 origin remains explicitly unattributed.");
  if (!options.help && options.history && options.originRecordedAt)
    throw Error("--origin-recorded-at applies only when creating the initial history.");
  return options;
}

const usage = `Usage:
  node --experimental-strip-types tools/plant-case-history.mjs --bundle CASE.json [--origin-recorded-at TIMESTAMP] --output HISTORY.json
  node --experimental-strip-types tools/plant-case-history.mjs --bundle CORRECTED.json --history HISTORY.json \\
    --actor-role "controls engineer" --reason "Corrected after reviewing missing travel evidence." \\
    --recorded-at 2026-12-05T09:00:00Z --output UPDATED-HISTORY.json

Creates a portable, checksummed revision history or appends a corrected Plant Case bundle.
Each correction records a declared role, reason, timestamp, prior bundle digest, and derived changed paths.
Hashes verify content and lineage only; role attribution is not an authenticated identity or site approval.
Output paths are created exclusively and never overwrite an existing file.`;

async function readBounded(path, sizeCheck) {
  const metadata = await stat(path);
  sizeCheck(metadata.size);
  return readFile(path, "utf8");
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
  try {
    const bundle = await parsePlantCaseBundle(await readBounded(options.bundle, assertPlantCaseBundleSize));
    let history;
    if (options.history) {
      const previous = await parsePlantCaseHistory(await readBounded(options.history, assertPlantCaseHistorySize));
      history = await appendPlantCaseCorrection(previous, bundle, {
        actorRole: options.actorRole,
        reason: options.reason,
        recordedAt: options.recordedAt,
      });
    } else history = await createPlantCaseHistory(bundle, { recordedAt: options.originRecordedAt });
    const output = JSON.stringify(history, null, 2) + "\n";
    assertPlantCaseHistorySize(Buffer.byteLength(output, "utf8"));
    await writeFile(options.output, output, { encoding: "utf8", flag: "wx" });
    const latest = history.revisions.at(-1);
    process.stdout.write(`${JSON.stringify({
      status: "verified",
      historyPath: options.output,
      caseId: history.caseId,
      revisionCount: history.revisions.length,
      latestBundleSha256: latest.bundle.bundleSha256,
      latestRevisionSha256: latest.revisionSha256,
      changedPaths: latest.changedPaths,
      authorship: "declared role only; not authenticated",
      siteApproval: "not established",
    }, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : "Plant Case history operation failed."}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
