#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  assertPlantCaseBundleSize,
  parsePlantCaseBundle,
} from "../src/lib/plantCase.ts";
import {
  appendShadowStudySession,
  createBlindedShadowStudyBundle,
  createShadowStudyCase,
  createShadowStudyCases,
  mergeShadowStudyCases,
  sealShadowStudyAssignmentRoster,
  verifyShadowStudyCase,
} from "../src/lib/shadowStudyCase.ts";
import { shadowStudySessionsCsv } from "../src/lib/shadowStudyCsv.ts";

const MAX_ENVELOPE_BYTES = 32 * 1024 * 1024;

function json(path, label, limit = MAX_ENVELOPE_BYTES) {
  const bytes = readFileSync(path);
  if (bytes.byteLength > limit) throw Error(`${label} exceeds the 32 MB local file limit.`);
  try { return JSON.parse(bytes.toString("utf8")); }
  catch { throw Error(`${label} is not valid JSON.`); }
}

function write(value) {
  process.stdout.write(JSON.stringify(value, null, 2) + "\n");
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command === "create" && args.length === 3) {
    const bundleText = readFileSync(args[0]);
    assertPlantCaseBundleSize(bundleText.byteLength);
    const bundle = await parsePlantCaseBundle(bundleText.toString("utf8"));
    const roster = json(args[1], "Assignment roster");
    write(await createShadowStudyCase(bundle, roster, args[2]));
    return;
  }
  if (command === "issue" && args.length === 3) {
    const bundleText = readFileSync(args[0]);
    assertPlantCaseBundleSize(bundleText.byteLength);
    const bundle = await parsePlantCaseBundle(bundleText.toString("utf8"));
    const roster = json(args[1], "Assignment roster");
    const envelopes = await createShadowStudyCases(bundle, roster);
    const directory = args[2];
    await mkdir(directory);
    const files = ["reviewer-01.json", "reviewer-02.json"].map((name) => join(directory, name));
    try {
      for (let index = 0; index < files.length; index++)
        await writeFile(files[index], JSON.stringify(envelopes[index], null, 2) + "\n", { flag: "wx" });
    } catch (error) {
      await rm(directory, { recursive: true, force: true });
      throw error;
    }
    write({ status: "issued", reviewerEnvelopeCount: files.length, files });
    return;
  }
  if (command === "roster" && args.length === 1) {
    const roster = json(args[0], "Assignment roster");
    write(await sealShadowStudyAssignmentRoster(roster));
    return;
  }
  if (command === "blind" && args.length === 1) {
    const bundleText = readFileSync(args[0]);
    assertPlantCaseBundleSize(bundleText.byteLength);
    const bundle = await parsePlantCaseBundle(bundleText.toString("utf8"));
    write(await createBlindedShadowStudyBundle(bundle));
    return;
  }
  if (command === "append" && args.length === 3) {
    const envelope = json(args[0], "Study envelope");
    const bundleText = readFileSync(args[1]);
    assertPlantCaseBundleSize(bundleText.byteLength);
    const bundle = await parsePlantCaseBundle(bundleText.toString("utf8"));
    const session = json(args[2], "Reviewer session");
    write(await appendShadowStudySession(envelope, bundle, session));
    return;
  }
  if (command === "merge" && args.length === 2) {
    write(await mergeShadowStudyCases(json(args[0], "Left study envelope"), json(args[1], "Right study envelope")));
    return;
  }
  if (command === "verify" && args.length === 2) {
    const envelope = json(args[0], "Study envelope");
    const bundleText = readFileSync(args[1]);
    assertPlantCaseBundleSize(bundleText.byteLength);
    const bundle = await parsePlantCaseBundle(bundleText.toString("utf8"));
    const valid = await verifyShadowStudyCase(envelope) && envelope.caseId === bundle.caseId &&
      envelope.blindedBundleCreatedAt === bundle.createdAt &&
      envelope.blindedBundleSha256 === bundle.bundleSha256.toLowerCase();
    write({ status: valid ? "verified" : "inconsistent", caseId: envelope.caseId ?? null,
      sessionCount: Array.isArray(envelope.sessions) ? envelope.sessions.length : 0,
      pairReady: envelope.status === "ready_for_adjudication" });
    if (!valid) process.exitCode = 1;
    return;
  }
  if (command === "exposures" && args.length === 2) {
    const envelope = json(args[0], "Study envelope");
    const bundleText = readFileSync(args[1]);
    assertPlantCaseBundleSize(bundleText.byteLength);
    const bundle = await parsePlantCaseBundle(bundleText.toString("utf8"));
    const csv = await shadowStudySessionsCsv(envelope, bundle);
    if (!csv) throw Error("Verified paired sessions and their matching blinded bundle are required.");
    process.stdout.write(csv);
    return;
  }
  throw Error("Usage: shadow-study-case.mjs blind <outcome-bundle.json> | roster <roster-input.json> | create <blinded-bundle.json> <sealed-roster.json> <assignment-ref> | issue <blinded-bundle.json> <sealed-roster.json> <new-output-dir> | append <assigned-envelope.json> <blinded-bundle.json> <session.json> | merge <left.json> <right.json> | verify <envelope.json> <blinded-bundle.json> | exposures <paired-envelope.json> <blinded-bundle.json>");
}

main().catch((error) => {
  process.stderr.write((error instanceof Error ? error.message : String(error)) + "\n");
  process.exitCode = 1;
});
