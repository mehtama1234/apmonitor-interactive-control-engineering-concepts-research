const { maxLocalImportBytes, maxLocalImportRows, maxLocalImportColumns, maxLocalImportCells } = require("./importLimits.js");

/** @typedef {{ headers: string[], rows: string[][] }} Csv */

/** Strict, quote-aware parser shared by every CSV-backed workspace.
 * @param {string} input
 * @returns {Csv}
 */
function parseCsv(input) {
  if (input.length > maxLocalImportBytes) throw Error("Use an export under 32 MB.");
  const text = input.replace(/^\uFEFF/, "");
  const firstLine = text.split(/[\r\n]/, 1)[0].replace(/"(?:[^"]|"")*"/g, "");
  const delimiter = [";", "\t", ","].sort(
    (a, b) => firstLine.split(b).length - firstLine.split(a).length,
  )[0];
  const records = [];
  let row = [];
  let cell = "";
  let quoted = false;
  let closed = false;
  let parsedCells = 0;
  function pushCell(value) {
    if (row.length >= maxLocalImportColumns)
      throw Error(`CSV columns exceed the ${maxLocalImportColumns}-column local import limit.`);
    if (parsedCells >= maxLocalImportCells)
      throw Error(`CSV fields exceed the ${maxLocalImportCells}-cell local import limit.`);
    row.push(value.trim());
    parsedCells += 1;
  }
  function finishRow() {
    pushCell(cell);
    if (row.length > 1 || row[0]) {
      if (records.length >= maxLocalImportRows + 1)
        throw Error(`CSV rows exceed the ${maxLocalImportRows}-row local import limit.`);
      records.push(row);
    }
    row = [];
    cell = "";
    closed = false;
  }
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character !== '"') cell += character;
      else if (text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (character === delimiter) {
      pushCell(cell);
      cell = "";
      closed = false;
    } else if (character === "\r" || character === "\n") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      finishRow();
    } else if (character === '"' && !cell && !closed) quoted = true;
    else if (character === '"' || (closed && character.trim()))
      throw Error("Malformed quoted CSV field.");
    else cell += character;
  }
  if (quoted) throw Error("Unclosed quoted CSV field.");
  finishRow();
  const [headers, ...rows] = records;
  const normalizedHeaders = headers?.map((header) => header.toLowerCase());
  if (!headers || !rows.length || headers.some((header) => !header) || new Set(normalizedHeaders).size !== headers.length)
    throw Error("Supply a delimited header with unique column names and data rows.");
  if (rows.some((record) => record.length !== headers.length))
    throw Error("Each row must have the same number of columns as the header.");
  return { headers, rows };
}

/** Empty/malformed values are missing; they must not be coerced to zero.
 * @param {string | undefined} value
 * @returns {number | undefined}
 */
function parseFiniteCsvNumber(value) {
  const raw = value?.trim() ?? "";
  if (!raw) return undefined;
  const normalized = raw.replace(/^([+-]?\d+),(\d+(?:e[+-]?\d+)?)$/i, "$1.$2");
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)) return undefined;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : undefined;
}

exports.parseCsv = parseCsv;
exports.parseFiniteCsvNumber = parseFiniteCsvNumber;
