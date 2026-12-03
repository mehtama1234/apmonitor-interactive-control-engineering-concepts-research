// node --experimental-strip-types replay-event-windows.mjs engine.ts csv-directory
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";

const [engine, folder] = process.argv.slice(2);
const api = await import(pathToFileURL(path.resolve(engine)).href);
const results = [];
for (const name of fs.readdirSync(folder).filter(n => /^[BHF]\d{3}\.csv$/.test(n)).sort()) {
  const raw = fs.readFileSync(path.join(folder, name));
  const sha256 = createHash("sha256").update(raw).digest("hex");
  let csv;
  let error;
  try { csv = api.parseCsv(new TextDecoder("utf-8", {fatal: true}).decode(raw)); }
  catch (err) { error = err.message; }
  for (const scope of ["whole", "first12000"]) {
    const result = { id: name.slice(0, 4), sha256, scope };
    try {
      if (!csv) throw Error(error);
      const last = Math.min(csv.rows.length, 12000);
      const window = scope === "whole" ? csv :
        api.selectWindow ? api.selectWindow(csv, 1, last) :
        { headers: csv.headers, rows: csv.rows.slice(0, last) };
      const summary = api.summarize(window, api.autoMap(csv.headers));
      const advice = api.explain(summary);
      Object.assign(result, { rows: window.rows.length, action: advice.action });
      if (process.argv.includes("--first-check")) {
        result.firstCheck = advice.firstCheckDetail || advice.action;
        result.disposition = advice.disposition;
      }
    } catch (err) { result.error = err.message; }
    results.push(result);
  }
}
console.log(JSON.stringify(results, null, 2));
