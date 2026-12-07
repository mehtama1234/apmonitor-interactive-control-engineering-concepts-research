#!/usr/bin/env node
/**
 * Offline, fail-closed Reliability Memory CLI.
 * Verifies every supplied Plant Case bundle or Casebook via canonical SHA-256
 * before indexing and querying patterns + counterexamples.
 *
 * Exit codes:
 *   0 - All inputs verified and query returned non-abstained precedent
 *   2 - All inputs verified, but Reliability Memory abstained (low support / simulated / conflicted / no match)
 *   1 - Usage error, oversized file, tampered/invalid bundle/casebook, or conflicting duplicate caseId
 */
import fs from "node:fs";
import path from "node:path";
import {
  maxPlantCaseBundleBytes,
  plantCaseSchema,
  verifyPlantCaseBundle,
} from "../src/lib/plantCase.ts";
import {
  maxPlantCasebookBytes,
  plantCasebookSchema,
  verifyPlantCasebook,
} from "../src/lib/plantCasebook.ts";
import {
  buildReliabilityMemoryIndex,
  formatMemoryBriefText,
  queryReliabilityMemory,
} from "../src/lib/reliabilityMemory.ts";

function parseArgs(argv) {
  const opts = {
    files: [],
    tag: "",
    text: "",
    signature: "",
    includeSimulated: false,
    format: "json",
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--tag" && i + 1 < argv.length) {
      opts.tag = argv[++i];
    } else if (arg === "--text" && i + 1 < argv.length) {
      opts.text = argv[++i];
    } else if (arg === "--signature" && i + 1 < argv.length) {
      opts.signature = argv[++i];
    } else if (arg === "--include-simulated") {
      opts.includeSimulated = true;
    } else if (arg === "--format" && i + 1 < argv.length) {
      const fmt = argv[++i];
      if (fmt !== "json" && fmt !== "text") {
        throw Error("--format must be json or text.");
      }
      opts.format = fmt;
    } else if (arg.startsWith("--")) {
      throw Error(`Unknown option: ${arg}`);
    } else {
      opts.files.push(arg);
    }
  }
  if (opts.files.length === 0) {
    throw Error(
      "Usage: node --experimental-strip-types tools/query-reliability-memory.mjs <bundle-or-casebook.json>... [--tag TAG] [--text TERMS] [--signature SIG] [--include-simulated] [--format json|text]",
    );
  }
  return opts;
}

async function loadVerifiedBundles(filePaths) {
  const byId = new Map();
  const verifiedFiles = [];

  for (const rawPath of filePaths) {
    const resolved = path.resolve(rawPath);
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) throw Error(`Not a file: ${rawPath}`);
    if (stat.size > maxPlantCasebookBytes) {
      throw Error(`File exceeds the 64 MB local limit: ${rawPath}`);
    }
    const text = fs.readFileSync(resolved, "utf8");
    const parsed = JSON.parse(text);
    const schema = parsed?.schema;

    let bundles = [];
    if (schema === plantCasebookSchema) {
      if (!(await verifyPlantCasebook(parsed))) {
        throw Error(`Casebook failed canonical SHA-256 verification: ${rawPath}`);
      }
      bundles = parsed.cases.map((item) => item.bundle);
    } else if (schema === plantCaseSchema) {
      if (stat.size > maxPlantCaseBundleBytes) {
        throw Error(`Plant Case bundle exceeds the 32 MB local limit: ${rawPath}`);
      }
      if (!(await verifyPlantCaseBundle(parsed))) {
        throw Error(`Plant Case bundle failed canonical SHA-256 verification: ${rawPath}`);
      }
      bundles = [parsed];
    } else {
      throw Error(`Unsupported schema in ${rawPath}: expected ${plantCaseSchema} or ${plantCasebookSchema}`);
    }

    verifiedFiles.push({ path: rawPath, schema, cases: bundles.length });
    for (const bundle of bundles) {
      const existing = byId.get(bundle.caseId);
      if (existing) {
        if (existing.bundleSha256.toLowerCase() !== bundle.bundleSha256.toLowerCase()) {
          throw Error(`Conflicting digests for duplicate caseId ${bundle.caseId} across supplied inputs.`);
        }
      } else {
        byId.set(bundle.caseId, bundle);
      }
    }
  }

  return { bundles: [...byId.values()], verifiedFiles };
}

async function main() {
  try {
    const opts = parseArgs(process.argv.slice(2));
    const { bundles, verifiedFiles } = await loadVerifiedBundles(opts.files);
    const index = buildReliabilityMemoryIndex(bundles);
    const result = queryReliabilityMemory(index, {
      tag: opts.tag,
      text: opts.text,
      workspaceTag: opts.signature,
      excludeSimulatedOnly: !opts.includeSimulated,
    });

    if (opts.format === "text") {
      process.stdout.write(formatMemoryBriefText(index, result) + "\n");
    } else {
      process.stdout.write(
        JSON.stringify(
          {
            schema: "control-os.reliability-memory-query.v1",
            verifiedFiles,
            denominator: {
              totalIndexed: index.totalIndexed,
              excludedShadowCount: index.excludedShadowCount,
              improvedCount: index.improvedCount,
              notImprovedCount: index.notImprovedCount,
              inconclusiveCount: index.inconclusiveCount,
              pendingCount: index.pendingCount,
              nonComparableDriftCount: index.nonComparableDriftCount,
              simulatedOnlyCount: index.simulatedOnlyCount,
            },
            result,
          },
          null,
          2,
        ) + "\n",
      );
    }
    process.exit(result.abstain ? 2 : 0);
  } catch (err) {
    process.stderr.write(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }) + "\n",
    );
    process.exit(1);
  }
}

await main();
