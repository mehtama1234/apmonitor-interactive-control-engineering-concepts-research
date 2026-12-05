import { readFile } from "node:fs/promises";
import { parsePlantCaseBundle, parsePlantCaseHistory } from "../src/lib/plantCase.ts";

const [kind, filename] = process.argv.slice(2);
if (!filename || !["case", "history"].includes(kind)) {
  process.stderr.write("Usage: verify-casebook-member.mjs case|history FILE\n");
  process.exit(2);
}
try {
  const text = await readFile(filename, "utf8");
  const value = kind === "case" ? await parsePlantCaseBundle(text) : await parsePlantCaseHistory(text);
  if (kind === "case" && value.record?.review?.shadow)
    throw Error("Sealed shadow-evaluation cases belong to their study protocol and cannot enter an ordinary casebook.");
  process.stdout.write(JSON.stringify({
    caseId: value.caseId,
    schema: value.schema,
    bundleSha256: kind === "case" ? value.bundleSha256 : undefined,
    latestBundleSha256: kind === "history" ? value.revisions.at(-1).bundle.bundleSha256 : undefined,
  }));
} catch (error) {
  process.stderr.write(String(error instanceof Error ? error.message : error));
  process.exit(1);
}
