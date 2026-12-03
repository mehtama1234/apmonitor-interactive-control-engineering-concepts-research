import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { candidate } from "./sparse-candidate.mjs";
const [engine, dir] = process.argv.slice(2);
const { parseCsv, autoMap, summarize, explain } = await import(pathToFileURL(path.resolve(engine)).href);
const results = [];
for (const id of fs.readdirSync(dir).filter(n => n.endsWith(".csv")).sort()) {
  const bytes = fs.readFileSync(path.join(dir,id));
  const row = {id:id.slice(0,-4), sha256:createHash("sha256").update(bytes).digest("hex")};
  try {
    const csv = parseCsv(bytes.toString("utf8")), map = autoMap(csv.headers);
    const advice = explain(summarize(csv,map));
    row.rows = csv.rows.length;
    row.baseline = advice.firstCheckDetail || advice.action;
    row.candidate = candidate(csv, map, row.baseline);
  } catch (e) { row.error = e.message; }
  results.push(row);
}
console.log(JSON.stringify(results));
