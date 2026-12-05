import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createPlantCaseBundle, canonicalPlantCaseJson } from "../../src/lib/plantCase.ts";
import { parseCsv, selectWindow, summarize } from "../../src/lib/historian.ts";
import { shadowExposureBasisSha256 } from "../../src/lib/shadowExposureBasis.ts";

const [sourcePath, outputPath] = process.argv.slice(2);
const bytes = await readFile(sourcePath);
const sourceText = bytes.toString("utf8");
const csv = parseCsv(sourceText);
const mapping = { timestamp: "timestamp", loop: "loop", pv: "pv", sp: "sp", request: "op", mode: "mode" };
const window = summarize(selectWindow(csv, 1, csv.rows.length), mapping);
const sourceSha256 = createHash("sha256").update(bytes).digest("hex");
const frozenAt = "2026-10-01T09:03:00.000Z";
const startedAt = "2026-10-01T09:03:01.000Z";
const recordedAt = "2026-10-01T09:03:31.000Z";
const review = {
  id: "synthetic-enrolled-case",
  baseline: {
    name: "synthetic.csv", sha256: sourceSha256, mapping, requestInPercent: false,
    window, firstSample: 1, lastSample: csv.rows.length, sourceSampleCount: csv.rows.length,
  },
  advice: { action: "Inspect feedback", firstCheckDetail: "Compare request with travel", disposition: "open", hypotheses: [] },
  shadow: {
    frozenAt,
    independent: {
      reviewer: "reviewer-a", reviewerShift: "day", firstCheck: "Compare request with travel",
      startedAt, recordedAt, elapsedSeconds: 30, activeSeconds: 30,
    },
  },
  events: [
    { id: "baseline-import-1", kind: "baseline_imported", recordedAt: "2026-10-01T09:02:00.000Z", detail: "synthetic.csv", sourceSha256: [sourceSha256] },
    { id: "independent-check-1", kind: "independent_check", recordedAt, detail: "Compare request with travel", actor: "reviewer-a", sourceSha256: [sourceSha256] },
  ],
  checks: [],
};
review.shadow.independent.exposureBasisSha256 = await shadowExposureBasisSha256(review);

const bundle = await createPlantCaseBundle({
  caseId: review.id,
  createdAt: recordedAt,
  sources: [{
    id: "baseline", name: "synthetic.csv", sha256: sourceSha256,
    window: {
      firstSample: 1, lastSample: csv.rows.length, sourceSamples: csv.rows.length,
      start: new Date(window.start).toISOString(), end: new Date(window.end).toISOString(),
    },
  }],
  record: { review },
});
await writeFile(outputPath, canonicalPlantCaseJson(bundle), "utf8");
process.stdout.write(JSON.stringify({ caseId: review.id, sourceSha256, exposureBasisSha256: review.shadow.independent.exposureBasisSha256 }));
