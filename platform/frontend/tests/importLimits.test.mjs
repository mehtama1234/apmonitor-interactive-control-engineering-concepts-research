import assert from "node:assert/strict";
import test from "node:test";
import { parseCsv } from "../src/lib/csvParser.js";
import {
  maxLocalImportCells,
  maxLocalImportColumns,
  maxLocalImportRows,
} from "../src/lib/importLimits.js";

test("CSV parser rejects excessive width before retaining the full table", () => {
  const header = Array.from({ length: maxLocalImportColumns + 1 }, (_, index) => `c${index}`).join(",");
  assert.throws(() => parseCsv(`${header}\n${Array(maxLocalImportColumns + 1).fill("1").join(",")}`),
    /column local import limit/);
});

test("CSV parser enforces the declared row count bound", () => {
  const tooManyRows = `time\n${"0\n".repeat(maxLocalImportRows + 1)}`;
  assert.throws(() => parseCsv(tooManyRows), new RegExp(`${maxLocalImportRows}-row local import limit`));
});

test("CSV parser enforces a total cell budget independently of row and column limits", () => {
  const columns = 128;
  const fields = Array(columns).fill("1").join(",");
  const dataRows = Math.ceil(maxLocalImportCells / columns);
  const header = Array.from({ length: columns }, (_, index) => `c${index}`).join(",");
  const overBudget = `${header}\n${`${fields}\n`.repeat(dataRows)}`;
  assert.throws(() => parseCsv(overBudget), new RegExp(`${maxLocalImportCells}-cell local import limit`));
});
