import { readFile } from "node:fs/promises";
import { parsePlantCaseBundle, plantCaseHandoff } from "../src/lib/plantCase.ts";

const files = process.argv.slice(2);
if (!files.length) {
  process.stderr.write("Provide at least one Plant Case bundle.\n");
  process.exit(2);
}
try {
  const bundles = [];
  for (const filename of files) {
    const bundle = await parsePlantCaseBundle(await readFile(filename, "utf8"));
    const review = bundle.record && typeof bundle.record === "object" ? bundle.record.review : undefined;
    if (review && typeof review === "object" && review.shadow)
      throw Error("Sealed shadow-evaluation cases belong to their study protocol.");
    bundles.push(bundle);
  }
  const sections = bundles.map((bundle) => plantCaseHandoff(bundle).trim());
  process.stdout.write([
    "Shift Casebook Handoff",
    `Cases included: ${bundles.length}`,
    "Each case retains its own evidence class, uncertainty, decision, owner, and follow-up boundary.",
    "Original historian CSV bytes are not included. Content hashes do not authenticate a sender or site approval.",
    "",
    sections.join("\n\n" + "─".repeat(72) + "\n\n"),
    "",
  ].join("\n"));
} catch (error) {
  process.stderr.write(String(error instanceof Error ? error.message : error));
  process.exit(1);
}
