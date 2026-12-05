import { mkdir, writeFile } from "node:fs/promises";
import { createPlantCaseBundle, createPlantCaseHistory, appendPlantCaseCorrection } from "../../src/lib/plantCase.ts";

const [directory] = process.argv.slice(2);
await mkdir(directory, { recursive: true });
for (const caseId of ["case-a", "case-b"]) {
  const first = await createPlantCaseBundle({
    caseId, createdAt: "2026-12-01T10:00:00Z", sources: [], record: { disposition: "open" },
  });
  const caseBundle = caseId === "case-a"
    ? await createPlantCaseBundle({
        caseId, createdAt: "2026-12-01T10:00:00Z", sources: [], record: { disposition: "corrected" },
      })
    : first;
  const path = `${directory}/${caseId}.json`;
  if (caseId === "case-a") await writeFile(`${directory}/${caseId}-open.json`, JSON.stringify(first));
  await writeFile(path, JSON.stringify(caseBundle));
  if (caseId === "case-a") {
    let history = await createPlantCaseHistory(first, {
      actorRole: "controls engineer", reason: "Initial review", recordedAt: "2026-12-01T10:00:00Z",
    });
    history = await appendPlantCaseCorrection(history, caseBundle, {
      actorRole: "shift engineer", reason: "Corrected disposition", recordedAt: "2026-12-02T10:00:00Z",
    });
    await writeFile(`${directory}/${caseId}-history.json`, JSON.stringify(history));
  }
}
const study = await createPlantCaseBundle({
  caseId: "sealed-study-case", createdAt: "2026-12-01T10:00:00Z", sources: [],
  record: { review: { shadow: { frozenAt: "2026-12-01T10:00:00Z" } } },
});
await writeFile(`${directory}/sealed-study-case.json`, JSON.stringify(study));
