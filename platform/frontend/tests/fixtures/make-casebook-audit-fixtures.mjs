import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { createPlantCaseBundle, createPlantCaseHistory, appendPlantCaseCorrection, canonicalPlantCaseJson } from "../../src/lib/plantCase.ts";
import { parseCsv, selectWindow, summarize } from "../../src/lib/historian.ts";

const [directory] = process.argv.slice(2);
await mkdir(directory, { recursive: true });
const csv = "timestamp,loop,pv,sp,op,mode\n" + Array.from({ length: 12 }, (_, index) =>
  `2026-12-01T10:00:${String(index).padStart(2, "0")}.000Z,PIC-1,${50 + index},50,${20 + index},AUTO`).join("\n") + "\n";
const sourcePath = `${directory}/historian.csv`;
await writeFile(sourcePath, csv, "utf8");
const sourceSha256 = createHash("sha256").update(csv).digest("hex");
const mapping = { timestamp: "timestamp", loop: "loop", pv: "pv", sp: "sp", request: "op", mode: "mode" };
const window = summarize(selectWindow(parseCsv(csv), 1, 12), mapping);

async function bundle(caseId, disposition) {
  const review = {
    id: caseId,
    baseline: { name: "historian.csv", sha256: sourceSha256, mapping, requestInPercent: false,
      window, firstSample: 1, lastSample: 12, sourceSampleCount: 12 },
    advice: { action: "Compare request and travel", disposition, hypotheses: [] },
    checks: [],
  };
  return createPlantCaseBundle({
    caseId, createdAt: "2026-12-01T10:01:00Z",
    sources: [{ id: "baseline", name: "historian.csv", sha256: sourceSha256,
      window: { firstSample: 1, lastSample: 12, sourceSamples: 12, start: new Date(window.start).toISOString(), end: new Date(window.end).toISOString() } }],
    record: { review },
  });
}

const first = await bundle("case-audit-a", "open");
let corrected = await bundle("case-audit-a", "inconclusive");
await writeFile(`${directory}/case-a.json`, canonicalPlantCaseJson(corrected), "utf8");
let history = await createPlantCaseHistory(first, {
  actorRole: "controls engineer", reason: "Record initial case disposition.", recordedAt: "2026-12-01T10:01:00Z",
});
history = await appendPlantCaseCorrection(history, corrected, {
  actorRole: "shift engineer", reason: "Retain unresolved state pending a comparable follow-up.", recordedAt: "2026-12-01T10:02:00Z",
});
await writeFile(`${directory}/case-a-history.json`, JSON.stringify(history), "utf8");
await writeFile(`${directory}/case-b.json`, canonicalPlantCaseJson(await bundle("case-audit-b", "open")), "utf8");
