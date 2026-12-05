import type { CaseWorkspace, WorkspaceRecord } from "./plantCase";

const activeCaseKey = "control-os.active-case.v1";
const caseStorageKey = "loop-doctor.cases.v1";
const storePrefix = "control-os.case-workspaces.v1.";
const deletedPrefix = "control-os.deleted-cases.v1.";
const lifecycleJournalPrefix = "control-os.case-lifecycle-journal.v1.";
const caseHistoryPrefix = "control-os.case-history.v1.";
const casebookJournalKey = "control-os.casebook-import-journal.v1";
let volatileActiveCase: string | null | undefined;
const inProcessQueues = new Map<string, Promise<unknown>>();
const workspaceNames: CaseWorkspace[] = ["crossLoop", "drift", "safety", "economic"];
const eventStatuses = ["completed", "inconclusive", "failed"] as const;
const executions = ["offline-kernel", "fastapi", "simulation", "replay", "observed"] as const;
const fallbackReasons = ["remote-consent-disabled", "insecure-remote-api", "request-not-allowlisted", "api-unavailable", "api-error", "incompatible-response"] as const;
const apiHostClasses = ["local", "remote"] as const;
const engineMetadataSources = ["frontend-package", "configured-api-headers"] as const;
const evidenceClasses = ["simulated", "historical", "observed", "unavailable"] as const;
const inputEvidenceClasses = ["simulated", "historical", "observed"] as const;

function activeCaseStorage(): Storage | undefined {
  if (typeof window !== "undefined") {
    try { return window.sessionStorage; }
    catch { return undefined; }
  }
  // Node tests have no browser tab context, so use their localStorage fixture.
  return typeof localStorage === "undefined" ? undefined : localStorage;
}

function withStorageLocks<T>(keys: string[], action: () => T | Promise<T>): Promise<Awaited<T>> {
  const orderedKeys = [...new Set(keys)].sort();
  let locks: LockManager | undefined;
  try {
    if (typeof window !== "undefined" && typeof navigator !== "undefined") locks = navigator.locks;
  } catch {
    locks = undefined;
  }
  if (locks) {
    try {
      const enter = (index: number): Promise<Awaited<T>> => index === orderedKeys.length
        ? Promise.resolve(action())
        : locks!.request(orderedKeys[index], () => enter(index + 1)) as unknown as Promise<Awaited<T>>;
      return enter(0);
    }
    catch (error) { return Promise.reject(error); }
  }
  if (typeof window !== "undefined")
    return Promise.reject(Error("This browser cannot safely serialize Plant Case history across tabs. No history was changed."));
  // Node-based contract tests have no browser tabs; serialize their shared storage fixture locally.
  const key = orderedKeys.join("\u0000");
  const previous = inProcessQueues.get(key) ?? Promise.resolve();
  const current = previous.then(action, action);
  inProcessQueues.set(key, current.then(() => undefined, () => undefined));
  return current as Promise<Awaited<T>>;
}

/** Hold the Loop Doctor case-list and workspace-history locks together in stable order. */
export function withPlantCaseLifecycleLocks<T>(caseId: string, caseStorageKey: string,
                                                action: () => T | Promise<T>): Promise<Awaited<T>> {
  return withStorageLocks([caseStorageKey, storePrefix + caseId, caseHistoryPrefix + caseId], action);
}

export function caseHistoryStorageKey(caseId: string): string {
  return caseHistoryPrefix + caseId;
}

export function withPlantCaseHistoryLock<T>(caseId: string, caseStorageKey: string,
                                             action: () => T | Promise<T>): Promise<Awaited<T>> {
  const portfolio = readCasebookJournal(caseStorageKey);
  const portfolioKeys = portfolio ? [casebookJournalKey, ...portfolio.caseIds.flatMap((id) => lifecycleKeys(id, caseStorageKey))] : [];
  return withStorageLocks([caseStorageKey, storePrefix + caseId, caseHistoryPrefix + caseId, ...portfolioKeys], () => {
    recoverCasebookJournal(caseStorageKey);
    recoverLifecycleJournal(caseId, caseStorageKey);
    return action();
  });
}

type LifecycleJournal = {
  version: 1 | 2;
  caseId: string;
  caseStorageKey: string;
  state: "pending" | "committed";
  entries: Array<{ key: string; before: string | null }>;
};

type CasebookJournal = {
  version: 1;
  caseStorageKey: string;
  caseIds: string[];
  state: "pending" | "committed";
  activeBefore: string | null;
  entries: Array<{ key: string; before: string | null }>;
};

function restoreCasebookJournal(journal: CasebookJournal): void {
  if (journal.state === "pending") {
    for (const entry of journal.entries) {
      if (entry.before === null) localStorage.removeItem(entry.key);
      else localStorage.setItem(entry.key, entry.before);
    }
    const active = activeCaseStorage();
    if (journal.activeBefore === null) active?.removeItem(activeCaseKey);
    else active?.setItem(activeCaseKey, journal.activeBefore);
    volatileActiveCase = undefined;
  }
  localStorage.removeItem(casebookJournalKey);
}

function readCasebookJournal(caseStorageKey: string): CasebookJournal | null {
  const raw = localStorage.getItem(casebookJournalKey);
  if (raw === null) return null;
  let value: unknown;
  try { value = JSON.parse(raw); }
  catch { throw Error("A casebook recovery journal is unreadable; no new changes were made."); }
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("A casebook recovery journal is malformed; no new changes were made.");
  const journal = value as Partial<CasebookJournal>;
  const ids = journal.caseIds;
  const expected = Array.isArray(ids) ? [...new Set(ids.flatMap((id) => typeof id === "string" && id ? lifecycleKeys(id, caseStorageKey) : []))].sort() : [];
  if (journal.version !== 1 || journal.caseStorageKey !== caseStorageKey || !Array.isArray(ids) || !ids.length ||
      ids.some((id) => typeof id !== "string" || !id) || new Set(ids).size !== ids.length ||
      !["pending", "committed"].includes(journal.state ?? "") ||
      !(journal.activeBefore === null || typeof journal.activeBefore === "string") ||
      !Array.isArray(journal.entries) || journal.entries.length !== expected.length ||
      journal.entries.some((entry) => !entry || !expected.includes(entry.key) || !(entry.before === null || typeof entry.before === "string")) ||
      new Set(journal.entries.map((entry) => entry.key)).size !== expected.length)
    throw Error("A casebook recovery journal is malformed; no new changes were made.");
  return journal as CasebookJournal;
}

function recoverCasebookJournal(caseStorageKey: string): void {
  const journal = readCasebookJournal(caseStorageKey);
  if (journal) restoreCasebookJournal(journal);
}

/** Apply a multi-case casebook as one recoverable local-storage transaction. */
export function withPlantCasebookLifecycleTransaction<T>(caseIds: string[], caseStorageKey: string,
                                                          action: () => T | Promise<T>): Promise<Awaited<T>> {
  const ids = [...new Set(caseIds)].sort();
  if (!ids.length || ids.some((id) => !id)) return Promise.reject(Error("A casebook transaction needs valid case IDs."));
  const keys = [caseStorageKey, casebookJournalKey, ...ids.flatMap((id) => lifecycleKeys(id, caseStorageKey))];
  return withStorageLocks(keys, async () => {
    recoverCasebookJournal(caseStorageKey);
    for (const id of ids) recoverLifecycleJournal(id, caseStorageKey);
    const entries = [...new Set(keys.filter((key) => key !== casebookJournalKey))].sort()
      .map((key) => ({ key, before: localStorage.getItem(key) }));
    const activeBefore = activeCaseStorage()?.getItem(activeCaseKey) ?? null;
    const pending: CasebookJournal = { version: 1, caseStorageKey, caseIds: ids, state: "pending", activeBefore, entries };
    localStorage.setItem(casebookJournalKey, JSON.stringify(pending));
    try {
      const result = await action();
      if (result === false) { restoreCasebookJournal(pending); return result; }
      localStorage.setItem(casebookJournalKey, JSON.stringify({ ...pending, state: "committed" } satisfies CasebookJournal));
      try { localStorage.removeItem(casebookJournalKey); } catch { /* committed journal is cleared on recovery */ }
      return result;
    } catch (error) {
      try { restoreCasebookJournal(pending); }
      catch (rollbackError) {
        throw Error("Casebook restore failed and automatic rollback is incomplete. The recovery journal was kept for the next load. " +
          String(rollbackError instanceof Error ? rollbackError.message : rollbackError));
      }
      throw error;
    }
  });
}

function lifecycleKeys(caseId: string, caseStorageKey: string): string[] {
  return [caseStorageKey, storePrefix + caseId, deletedPrefix + caseId, caseHistoryPrefix + caseId];
}

function readLifecycleJournal(caseId: string, caseStorageKey: string): LifecycleJournal | null {
  const journalKey = lifecycleJournalPrefix + caseId;
  const raw = localStorage.getItem(journalKey);
  if (raw === null) return null;
  let value: unknown;
  try { value = JSON.parse(raw); }
  catch { throw Error("A Plant Case recovery journal is unreadable; no new changes were made."); }
  const expected = (value && typeof value === "object" && !Array.isArray(value) &&
    (value as Partial<LifecycleJournal>).version === 1
    ? [caseStorageKey, storePrefix + caseId, deletedPrefix + caseId]
    : lifecycleKeys(caseId, caseStorageKey)).sort();
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("A Plant Case recovery journal is malformed; no new changes were made.");
  const journal = value as Partial<LifecycleJournal>;
  if (![1, 2].includes(journal.version ?? 0) || journal.caseId !== caseId || journal.caseStorageKey !== caseStorageKey ||
      !["pending", "committed"].includes(journal.state ?? "") || !Array.isArray(journal.entries) ||
      journal.entries.length !== expected.length ||
      journal.entries.some((entry) => !entry || typeof entry.key !== "string" ||
        !expected.includes(entry.key) || !(entry.before === null || typeof entry.before === "string")) ||
      new Set(journal.entries.map((entry) => entry.key)).size !== expected.length)
    throw Error("A Plant Case recovery journal is malformed; no new changes were made.");
  return journal as LifecycleJournal;
}

function restoreJournalSnapshot(journal: LifecycleJournal): void {
  if (journal.state === "pending") {
    for (const entry of journal.entries) {
      if (entry.before === null) localStorage.removeItem(entry.key);
      else localStorage.setItem(entry.key, entry.before);
    }
  }
  localStorage.removeItem(lifecycleJournalPrefix + journal.caseId);
}

function recoverLifecycleJournal(caseId: string, caseStorageKey: string): void {
  const journal = readLifecycleJournal(caseId, caseStorageKey);
  if (journal) restoreJournalSnapshot(journal);
}

/** Roll back interrupted multi-key edits before the case list is exposed to the user. */
export async function recoverPlantCaseLifecycleTransactions(caseStorageKey: string): Promise<void> {
  const portfolio = readCasebookJournal(caseStorageKey);
  if (portfolio) {
    const portfolioKeys = [caseStorageKey, casebookJournalKey,
      ...portfolio.caseIds.flatMap((id) => lifecycleKeys(id, caseStorageKey))];
    await withStorageLocks(portfolioKeys, () => recoverCasebookJournal(caseStorageKey));
  }
  const journalKeys: string[] = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key?.startsWith(lifecycleJournalPrefix)) journalKeys.push(key);
  }
  for (const journalKey of journalKeys) {
    const caseId = journalKey.slice(lifecycleJournalPrefix.length);
    if (!caseId) throw Error("A Plant Case recovery journal has no case identity.");
    await withPlantCaseLifecycleLocks(caseId, caseStorageKey, () => recoverLifecycleJournal(caseId, caseStorageKey));
  }
}

/** Journal multi-key case changes so a later tab load can roll back an interrupted operation. */
export function withPlantCaseLifecycleTransaction<T>(caseId: string, caseStorageKey: string,
                                                       action: () => T | Promise<T>): Promise<Awaited<T>> {
  return withPlantCaseLifecycleLocks(caseId, caseStorageKey, async () => {
    recoverLifecycleJournal(caseId, caseStorageKey);
    const keys = lifecycleKeys(caseId, caseStorageKey);
    const entries = keys.map((key) => ({ key, before: localStorage.getItem(key) }));
    const pending: LifecycleJournal = { version: 2, caseId, caseStorageKey, state: "pending", entries };
    const journalKey = lifecycleJournalPrefix + caseId;
    // If this write fails (for example due to quota), no case data has changed yet.
    localStorage.setItem(journalKey, JSON.stringify(pending));
    try {
      const result = await action();
      if (result === false) {
        restoreJournalSnapshot(pending);
        return result;
      }
      localStorage.setItem(journalKey, JSON.stringify({ ...pending, state: "committed" } satisfies LifecycleJournal));
      try { localStorage.removeItem(journalKey); } catch { /* committed journal is cleared on the next load */ }
      return result;
    } catch (error) {
      try { restoreJournalSnapshot(pending); }
      catch (rollbackError) {
        throw Error("Plant Case update failed and automatic rollback is incomplete. The recovery journal was kept for the next load. " +
          String(rollbackError instanceof Error ? rollbackError.message : rollbackError));
      }
      throw error;
    }
  });
}

function isJsonValue(value: unknown, ancestors = new Set<object>()): boolean {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "object") return false;
  if (ancestors.has(value)) return false;
  if (Array.isArray(value)) {
    ancestors.add(value);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const keysAreIndexes = Reflect.ownKeys(value).every((key) => key === "length" ||
      (typeof key === "string" && /^(0|[1-9]\d*)$/.test(key) && Number(key) < value.length));
    let valid = keysAreIndexes;
    for (let index = 0; valid && index < value.length; index += 1) {
      const descriptor = descriptors[String(index)];
      valid = !!descriptor?.enumerable && Object.prototype.hasOwnProperty.call(descriptor, "value") &&
        isJsonValue(descriptor.value, ancestors);
    }
    ancestors.delete(value);
    return valid;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  ancestors.add(value);
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(value);
  const valid = keys.every((key) => typeof key === "string" && key !== "__proto__" &&
    !!descriptors[key]?.enumerable && Object.prototype.hasOwnProperty.call(descriptors[key], "value") &&
    descriptors[key].value !== undefined && isJsonValue(descriptors[key].value, ancestors));
  ancestors.delete(value);
  return valid;
}

export type WorkspaceEvent = {
  id: string;
  workspace: CaseWorkspace;
  recordedAt: string;
  status: "completed" | "inconclusive" | "failed";
  execution: "offline-kernel" | "fastapi" | "simulation" | "replay" | "observed";
  fallbackReason?: typeof fallbackReasons[number];
  apiHostClass?: typeof apiHostClasses[number];
  apiRequestAttempted?: boolean;
  engine?: string;
  engineVersion?: string;
  engineRevision?: string;
  /** Origin of the build strings; API headers are server-reported and unauthenticated. */
  engineMetadataSource?: typeof engineMetadataSources[number];
  evidenceClass: "simulated" | "historical" | "observed" | "unavailable";
  /** Evidence class of the inputs; optional for compatibility with earlier v1 events. */
  inputEvidenceClass?: "simulated" | "historical" | "observed";
  /** Basis for the input classification; optional for compatibility with earlier v1 events. */
  inputEvidenceClassBasis?: string;
  sourceSha256: string[];
  assumptions?: Record<string, unknown>;
  result: unknown;
};

function validEvent(value: unknown, workspace?: string): value is WorkspaceEvent {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const event = value as Partial<WorkspaceEvent>;
  return typeof event.id === "string" && event.id.length > 0 &&
    workspaceNames.includes(event.workspace as CaseWorkspace) && (!workspace || event.workspace === workspace) &&
    typeof event.recordedAt === "string" && Number.isFinite(Date.parse(event.recordedAt)) &&
    (eventStatuses as readonly unknown[]).includes(event.status) &&
    (executions as readonly unknown[]).includes(event.execution) &&
    (event.fallbackReason === undefined || (fallbackReasons as readonly unknown[]).includes(event.fallbackReason)) &&
    (event.fallbackReason === undefined || event.execution === "offline-kernel") &&
    (event.apiHostClass === undefined || (apiHostClasses as readonly unknown[]).includes(event.apiHostClass)) &&
    (event.apiRequestAttempted === undefined || typeof event.apiRequestAttempted === "boolean") &&
    (event.apiHostClass === undefined || event.apiRequestAttempted !== undefined) &&
    (event.apiRequestAttempted !== true || event.apiHostClass !== undefined) &&
    (event.execution !== "fastapi" || event.apiHostClass === undefined || event.apiRequestAttempted === true) &&
    (event.apiRequestAttempted !== false || (event.execution === "offline-kernel" &&
      (event.fallbackReason === "request-not-allowlisted" || (event.apiHostClass === "remote" &&
        ["remote-consent-disabled", "insecure-remote-api"].includes(event.fallbackReason ?? ""))))) &&
    (event.apiRequestAttempted !== true || event.execution === "fastapi" || event.fallbackReason !== undefined) &&
    (event.engine === undefined || typeof event.engine === "string") &&
    (event.engineVersion === undefined || typeof event.engineVersion === "string") &&
    (event.engineRevision === undefined || typeof event.engineRevision === "string") &&
    (event.engineMetadataSource === undefined || (engineMetadataSources as readonly unknown[]).includes(event.engineMetadataSource)) &&
    (evidenceClasses as readonly unknown[]).includes(event.evidenceClass) &&
    (event.evidenceClass === "observed" ? event.execution === "observed" : event.execution !== "observed") &&
    (event.inputEvidenceClass === undefined || (inputEvidenceClasses as readonly unknown[]).includes(event.inputEvidenceClass)) &&
    (event.assumptions?.inputEvidenceClass === undefined || (inputEvidenceClasses as readonly unknown[]).includes(event.assumptions.inputEvidenceClass)) &&
    (event.inputEvidenceClass === undefined || event.assumptions?.inputEvidenceClass === undefined ||
      event.inputEvidenceClass === event.assumptions.inputEvidenceClass) &&
    (event.inputEvidenceClassBasis === undefined || (typeof event.inputEvidenceClassBasis === "string" && event.inputEvidenceClassBasis.trim().length > 0)) &&
    (event.assumptions?.inputEvidenceClassBasis === undefined ||
      (typeof event.assumptions.inputEvidenceClassBasis === "string" && event.assumptions.inputEvidenceClassBasis.trim().length > 0)) &&
    (event.inputEvidenceClassBasis === undefined || event.inputEvidenceClass !== undefined || event.assumptions?.inputEvidenceClass !== undefined) &&
    (event.assumptions?.inputEvidenceClassBasis === undefined || event.inputEvidenceClass !== undefined || event.assumptions.inputEvidenceClass !== undefined) &&
    (event.inputEvidenceClassBasis === undefined || event.assumptions?.inputEvidenceClassBasis === undefined ||
      event.inputEvidenceClassBasis === event.assumptions.inputEvidenceClassBasis) &&
    Array.isArray(event.sourceSha256) && event.sourceSha256.every((hash) => /^[a-f\d]{64}$/i.test(hash)) &&
    Object.prototype.hasOwnProperty.call(value, "result") && isJsonValue(event.result) &&
    (event.evidenceClass !== "unavailable" || (event.status === "failed" && event.execution === "fastapi" &&
      !!event.result && typeof event.result === "object" && (event.result as { outcome?: unknown }).outcome === "request_rejected")) &&
    (event.assumptions === undefined || isJsonValue(event.assumptions));
}

function stableJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return "[" + value.map(stableJson).join(",") + "]";
  const object = value as Record<string, unknown>;
  return "{" + Object.keys(object).sort().map((key) => JSON.stringify(key) + ":" + stableJson(object[key])).join(",") + "}";
}

function storedEvents(key: string): WorkspaceEvent[] {
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  const value = JSON.parse(raw) as unknown;
  if (!Array.isArray(value) || !value.every((event) => validEvent(event)))
    throw Error("Stored workspace history is malformed; it was left unchanged.");
  return value;
}

export function setActivePlantCase(caseId: string): void {
  const selected = caseId || null;
  try {
    const storage = activeCaseStorage();
    if (!storage) {
      volatileActiveCase = selected;
      return;
    }
    if (selected) storage.setItem(activeCaseKey, selected);
    else storage.removeItem(activeCaseKey);
    volatileActiveCase = undefined;
  } catch {
    volatileActiveCase = selected;
  }
}

export function getActivePlantCase(): string | null {
  if (volatileActiveCase !== undefined) return volatileActiveCase;
  try { return activeCaseStorage()?.getItem(activeCaseKey) ?? null; }
  catch { return null; }
}

export async function appendWorkspaceEvent(
  event: Omit<WorkspaceEvent, "id" | "recordedAt">,
  caseId: string | null = getActivePlantCase(),
): Promise<boolean> {
  return (await appendWorkspaceEventStatus(event, caseId)) === "saved";
}

export type WorkspaceAppendStatus = "saved" | "no-active-case" | "case-deleted" | "storage-error" | "evidence-class-conflict" | "recovery-blocked";

export function clearLocalCaseDeletion(caseId: string): void {
  if (typeof localStorage !== "undefined") localStorage.removeItem(deletedPrefix + caseId);
}

export function isLocalCaseDeleted(caseId: string): boolean {
  return typeof localStorage !== "undefined" && localStorage.getItem(deletedPrefix + caseId) !== null;
}

/** Mark first so late async analyses cannot recreate history after local removal. */
export function beginLocalCaseDeletion(caseId: string): { rollback: () => void } {
  if (typeof window !== "undefined") {
    let hasCrossTabLock = false;
    try { hasCrossTabLock = typeof navigator !== "undefined" && !!navigator.locks; }
    catch { hasCrossTabLock = false; }
    if (!hasCrossTabLock)
      throw Error("This browser cannot safely serialize Plant Case removal across tabs. No case was removed.");
  }
  const marker = deletedPrefix + caseId;
  const history = storePrefix + caseId;
  const revisions = caseHistoryPrefix + caseId;
  const previousMarker = localStorage.getItem(marker);
  const previousHistory = localStorage.getItem(history);
  const previousRevisions = localStorage.getItem(revisions);
  localStorage.setItem(marker, "deleted");
  try {
    localStorage.removeItem(history);
    localStorage.removeItem(revisions);
  } catch (error) {
    if (previousHistory !== null) localStorage.setItem(history, previousHistory);
    if (previousRevisions !== null) localStorage.setItem(revisions, previousRevisions);
    if (previousMarker === null) localStorage.removeItem(marker);
    else localStorage.setItem(marker, previousMarker);
    throw error;
  }
  return { rollback: () => {
    if (localStorage.getItem(history) !== null || localStorage.getItem(revisions) !== null)
      throw Error("Workspace history changed during removal; newer entries were preserved.");
    if (previousHistory !== null) localStorage.setItem(history, previousHistory);
    if (previousRevisions !== null) localStorage.setItem(revisions, previousRevisions);
    if (previousMarker === null) localStorage.removeItem(marker);
    else localStorage.setItem(marker, previousMarker);
  } };
}

export function appendWorkspaceEventStatus(
  event: Omit<WorkspaceEvent, "id" | "recordedAt">,
  caseId: string | null = getActivePlantCase(),
): Promise<WorkspaceAppendStatus> {
  if (!caseId) return Promise.resolve("no-active-case");
  if (event.evidenceClass === "observed" ? event.execution !== "observed" : event.execution === "observed")
    return Promise.resolve("evidence-class-conflict");
  return withPlantCaseLifecycleLocks(caseId, caseStorageKey, () => {
    try { recoverLifecycleJournal(caseId, caseStorageKey); }
    catch (error) {
      if (error instanceof Error && error.message.startsWith("A Plant Case recovery journal")) return "recovery-blocked";
      throw error;
    }
    if (localStorage.getItem(deletedPrefix + caseId)) return "case-deleted";
    const key = storePrefix + caseId;
    const previous = storedEvents(key);
    previous.push({ ...event, id: crypto.randomUUID(), recordedAt: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(previous));
    // A different tab may have tombstoned the case between the first check and this write.
    if (localStorage.getItem(deletedPrefix + caseId)) {
      localStorage.removeItem(key);
      return "case-deleted";
    }
    return "saved";
  }).catch(() => "storage-error");
}

export function readWorkspaceEvents(caseId: string): WorkspaceEvent[] {
  let value: unknown;
  try {
    value = JSON.parse(localStorage.getItem(storePrefix + caseId) || "[]");
  } catch {
    throw Error("Stored workspace history is not valid JSON; it was left unchanged.");
  }
  if (!Array.isArray(value) || !value.every((event) => validEvent(event)))
    throw Error("Stored workspace history is malformed; it was left unchanged.");
  return value;
}

export function workspaceEventOrderForCase(caseId: string): string[] {
  return readWorkspaceEvents(caseId).map((event) => event.id);
}

export function workspaceRecordsForCase(caseId: string): Partial<Record<CaseWorkspace, WorkspaceRecord>> {
  const events = readWorkspaceEvents(caseId);
  const workspaces = [...new Set(events.map((event) => event.workspace))];
  return Object.fromEntries(workspaces.map((workspace) => {
    const history = events.filter((event) => event.workspace === workspace);
    const latest = history.at(-1)!;
    return [workspace, {
      status: latest.status,
      recordedAt: latest.recordedAt,
      sourceSha256: [...new Set(history.flatMap((event) => event.sourceSha256))],
      execution: latest.execution,
      result: { latest: latest.result, history },
    }];
  }));
}

/** Restore while the caller already holds the Plant Case history lock. */
export function restoreWorkspaceRecordsUnderLock(
  caseId: string,
  records: Partial<Record<CaseWorkspace, WorkspaceRecord>>,
  eventOrder?: string[],
): { added: number; unchanged: number; rollback: () => void } {
    const key = storePrefix + caseId;
    const previousRaw = localStorage.getItem(key);
    const current = storedEvents(key);
    const byId = new Map(current.map((event) => [event.id, event]));
    let added = 0;
    let unchanged = 0;
    const incoming: WorkspaceEvent[] = [];
    for (const [workspace, record] of Object.entries(records)) {
      const result = record?.result as { history?: WorkspaceEvent[] } | undefined;
      if (!result || !Array.isArray(result.history)) continue;
      for (const event of result.history) {
        if (!validEvent(event, workspace)) throw Error("Imported workspace history is malformed; no events were restored.");
        const previous = byId.get(event.id);
        if (previous) {
          if (stableJson(previous) !== stableJson(event))
            throw Error("Imported workspace history conflicts with a local event ID; local history was left unchanged.");
          unchanged += 1;
        } else {
          incoming.push(event);
          byId.set(event.id, event);
          added += 1;
        }
      }
    }
    let committedRaw = previousRaw;
    if (added > 0) {
      const order = new Map((eventOrder ?? []).map((id, index) => [id, index]));
      const priorOrder = new Map(current.map((event, index) => [event.id, index]));
      const merged = [...current, ...incoming];
      merged.sort((left, right) => {
        const leftRank = order.get(left.id);
        const rightRank = order.get(right.id);
        if (leftRank !== undefined && rightRank !== undefined) return leftRank - rightRank;
        const byTime = Date.parse(left.recordedAt) - Date.parse(right.recordedAt);
        if (byTime !== 0) return byTime;
        if (leftRank !== undefined) return -1;
        if (rightRank !== undefined) return 1;
        return (priorOrder.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
          (priorOrder.get(right.id) ?? Number.MAX_SAFE_INTEGER);
      });
      committedRaw = JSON.stringify(merged);
      localStorage.setItem(key, committedRaw);
    }
    return {
      added,
      unchanged,
      rollback: () => {
        if (added === 0) return;
        if (localStorage.getItem(key) !== committedRaw)
          throw Error("Workspace history changed during import; rollback was skipped to preserve the newer entries.");
        if (previousRaw === null) localStorage.removeItem(key);
        else localStorage.setItem(key, previousRaw);
      },
    };
}

export function restoreWorkspaceRecords(
  caseId: string,
  records: Partial<Record<CaseWorkspace, WorkspaceRecord>>,
  eventOrder?: string[],
): Promise<{ added: number; unchanged: number; rollback: () => void }> {
  return withPlantCaseLifecycleLocks(caseId, caseStorageKey, () => {
    recoverLifecycleJournal(caseId, caseStorageKey);
    return restoreWorkspaceRecordsUnderLock(caseId, records, eventOrder);
  });
}
