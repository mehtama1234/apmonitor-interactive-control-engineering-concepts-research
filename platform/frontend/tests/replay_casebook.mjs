import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { revise } from "../src/lib/investigation.ts";

const cases = JSON.parse(readFileSync(new URL("./benchmarks/investigation-casebook.json", import.meta.url)));
const directory = mkdtempSync(join(tmpdir(), "loop-doctor-investigation-"));
try {
  const file = join(directory, "frozen.ts");
  writeFileSync(file, execFileSync("git", ["show", "e30cb7f:platform/frontend/src/lib/investigation.ts"], {
    cwd: fileURLToPath(new URL(".", import.meta.url)),
  }));
  const frozen = await import(pathToFileURL(file).href);
  for (const c of cases.cases) {
    const findings = observation => [{ observation, source: c.observation, reviewer: "Retrospective extraction" }];
    const original = frozen.revise(findings(c.frozenInput));
    const released = revise(findings(c.releaseInput));
    assert.match(original, /Keep the cause open/);
    assert.match(released, c.releaseInput === "feedback-disagreed" ? /feedback points disagree/ : /Keep the cause open/);
    assert.match(cases.sources[c.source].source_sha256, /^[a-f0-9]{64}$/);
    console.log(c.id, JSON.stringify({ original, released }));
  }
} finally {
  rmSync(directory, { recursive: true, force: true });
}
