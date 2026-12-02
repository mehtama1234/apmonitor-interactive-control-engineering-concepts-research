// node --experimental-strip-types tests/replay-historian.mjs <anonymous-csv-dir> [module-path]
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";

const [directory, modulePath] = process.argv.slice(2);
const moduleUrl = modulePath ? pathToFileURL(path.resolve(modulePath)) :
  new URL("../src/lib/historian.ts", import.meta.url);
const { parseCsv, autoMap, summarize, explain } = await import(moduleUrl.href);
const output = [];
for (const file of fs.readdirSync(directory).filter(s => /^[BH]\d{3}\.csv$/.test(s)).sort()) {
  const bytes = fs.readFileSync(path.join(directory, file));
  const entry = { id: file.slice(0, 4), sha256: createHash("sha256").update(bytes).digest("hex") };
  try {
    const csv = parseCsv(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    const summary = summarize(csv, autoMap(csv.headers));
    const { action, disposition } = explain(summary);
    Object.assign(entry, { samples: summary.count, action, disposition });
  } catch (error) {
    entry.error = error.message;
  }
  output.push(entry);
}
console.log(JSON.stringify(output, null, 2));
