import {
  plantCaseHandoff,
  maxPlantCaseBundleBytes,
  verifyPlantCaseBundle,
  verifyPlantCaseHistory,
} from "./plantCase.ts";
import type { PlantCaseBundle, PlantCaseHistory } from "./plantCase.ts";

export const plantCasebookSchema = "control-os.plant-casebook.v1" as const;
export const maxPlantCasebookBytes = 64 * 1024 * 1024;
export const maxPlantCasebookCases = 256;

export type PlantCasebookItem = { bundle: PlantCaseBundle; history?: PlantCaseHistory };
export type PlantCasebook = {
  schema: typeof plantCasebookSchema;
  createdAt: string;
  cases: PlantCasebookItem[];
  handoff: string;
  casebookSha256: string;
};

function canonical(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw Error("Casebook contains a non-finite number.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return "[" + value.map((entry) => canonical(entry)).join(",") + "]";
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    return "{" + Object.keys(object).filter((key) => object[key] !== undefined).sort()
      .map((key) => JSON.stringify(key) + ":" + canonical(object[key])).join(",") + "}";
  }
  throw Error("Casebook contains a value that cannot be represented as JSON.");
}

async function digest(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonical(value));
  const hash = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function unsigned(book: PlantCasebook): Omit<PlantCasebook, "casebookSha256"> {
  const { casebookSha256: _digest, ...body } = book;
  return body;
}

function renderHandoff(cases: PlantCasebookItem[]): string {
  return [
    "Shift Casebook Handoff",
    `Cases included: ${cases.length}`,
    "Each case retains its own evidence class, uncertainty, decision, owner, and follow-up boundary.",
    "Original historian CSV bytes are not included. Content hashes do not authenticate a sender or site approval.",
    "",
    cases.map(({ bundle }) => plantCaseHandoff(bundle).trim()).join("\n\n" + "─".repeat(72) + "\n\n"),
    "",
  ].join("\n");
}

function validTimestamp(value: unknown): value is string {
  return typeof value === "string" && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) && Number.isFinite(Date.parse(value));
}

export async function verifyPlantCasebook(value: unknown): Promise<boolean> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const book = value as PlantCasebook;
  if (book.schema !== plantCasebookSchema || !validTimestamp(book.createdAt) ||
      !Array.isArray(book.cases) || book.cases.length < 1 || book.cases.length > maxPlantCasebookCases ||
      typeof book.handoff !== "string" || !/^[a-f\d]{64}$/i.test(book.casebookSha256)) return false;
  const ids = new Set<string>();
  for (const item of book.cases) {
    if (!item || typeof item !== "object" || !item.bundle ||
        new TextEncoder().encode(JSON.stringify(item.bundle)).length > maxPlantCaseBundleBytes ||
        (item.history !== undefined && new TextEncoder().encode(JSON.stringify(item.history)).length > maxPlantCaseBundleBytes) ||
        !(await verifyPlantCaseBundle(item.bundle)) ||
        (item.history !== undefined && !(await verifyPlantCaseHistory(item.history)))) return false;
    if (!item.bundle.caseId || ids.has(item.bundle.caseId)) return false;
    ids.add(item.bundle.caseId);
    const review = item.bundle.record.review as Record<string, unknown> | undefined;
    if (review?.shadow) return false;
    if (item.history && (item.history.caseId !== item.bundle.caseId ||
        item.history.revisions.at(-1)?.bundle.bundleSha256.toLowerCase() !== item.bundle.bundleSha256.toLowerCase())) return false;
  }
  if (renderHandoff(book.cases) !== book.handoff) return false;
  try { return await digest(unsigned(book)) === book.casebookSha256.toLowerCase(); }
  catch { return false; }
}

export async function createPlantCasebook(cases: PlantCasebookItem[], createdAt = new Date().toISOString()): Promise<PlantCasebook> {
  if (!validTimestamp(createdAt)) throw Error("Casebook timestamp must include an ISO-8601 timezone.");
  if (!Array.isArray(cases) || !cases.length || cases.length > maxPlantCasebookCases)
    throw Error("A casebook must contain between 1 and 256 ordinary Plant Cases.");
  const handoff = renderHandoff(cases);
  const body = { schema: plantCasebookSchema, createdAt, cases, handoff };
  const text = JSON.stringify(body);
  if (new TextEncoder().encode(text).length > maxPlantCasebookBytes)
    throw Error("Use a casebook under 64 MB.");
  const book = { ...body, casebookSha256: await digest(body) };
  if (!(await verifyPlantCasebook(book))) throw Error("Casebook does not satisfy the v1 contract.");
  return book;
}

export async function parsePlantCasebook(text: string): Promise<PlantCasebook> {
  if (new TextEncoder().encode(text).length > maxPlantCasebookBytes) throw Error("Use a casebook under 64 MB.");
  let value: unknown;
  try { value = JSON.parse(text); }
  catch { throw Error("Casebook is not valid JSON."); }
  if (!(await verifyPlantCasebook(value))) throw Error("Casebook entries, handoff, lineage, or checksum do not verify.");
  return value as PlantCasebook;
}
