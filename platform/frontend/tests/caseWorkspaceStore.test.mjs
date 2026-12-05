import test from "node:test";
import assert from "node:assert/strict";
import {
  appendWorkspaceEvent,
  appendWorkspaceEventStatus,
  beginLocalCaseDeletion,
  clearLocalCaseDeletion,
  getActivePlantCase,
  readWorkspaceEvents,
  recoverPlantCaseLifecycleTransactions,
  restoreWorkspaceRecords,
  setActivePlantCase,
  withPlantCaseLifecycleLocks,
  withPlantCaseLifecycleTransaction,
  withPlantCasebookLifecycleTransaction,
  workspaceEventOrderForCase,
  workspaceRecordsForCase,
} from "../src/lib/caseWorkspaceStore.ts";

test("workspace results append to the active case and survive bundle re-import", async () => {
  const original = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    setActivePlantCase("");
    assert.equal(getActivePlantCase(), null);
    assert.equal(await appendWorkspaceEvent({
      workspace: "safety", status: "completed", execution: "simulation",
      evidenceClass: "simulated", sourceSha256: [], result: { controlOsViolations: 0 },
    }), false);
    assert.equal(await appendWorkspaceEventStatus({
      workspace: "safety", status: "completed", execution: "simulation",
      evidenceClass: "simulated", sourceSha256: [], result: {},
    }), "no-active-case");

    setActivePlantCase("case-42");
    for (const result of [{ controlOsViolations: 1 }, { controlOsViolations: 0 }]) {
      assert.equal(await appendWorkspaceEvent({
        workspace: "safety", status: "completed", execution: "offline-kernel",
        evidenceClass: "historical", sourceSha256: ["a".repeat(64)], result,
      }), true);
    }
    const records = workspaceRecordsForCase("case-42");
    assert.equal(records.safety.status, "completed");
    assert.equal(records.safety.result.latest.controlOsViolations, 0);
    assert.equal(records.safety.result.history.length, 2);
    await appendWorkspaceEvent({
      workspace: "safety", status: "inconclusive", execution: "offline-kernel",
      evidenceClass: "historical", sourceSha256: ["a".repeat(64)], result: { controlOsViolations: 1 },
    });
    assert.equal(readWorkspaceEvents("case-42").length, 3);
    const firstRestore = await restoreWorkspaceRecords("case-42", records);
    assert.deepEqual({ added: firstRestore.added, unchanged: firstRestore.unchanged }, { added: 0, unchanged: 2 });
    assert.equal(readWorkspaceEvents("case-42").length, 3);
    const secondRestore = await restoreWorkspaceRecords("case-42", records);
    assert.deepEqual({ added: secondRestore.added, unchanged: secondRestore.unchanged }, { added: 0, unchanged: 2 });

    const conflicted = { ...records.safety.result.history[0], result: { controlOsViolations: 99 } };
    await assert.rejects(restoreWorkspaceRecords("case-42", {
      safety: { status: "completed", result: { history: [conflicted] } },
    }), /conflicts with a local event ID/);
    assert.equal(readWorkspaceEvents("case-42").length, 3);
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});

test("workspace store refuses to label simulated or replayed results as observed", async () => {
  const original = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    for (const execution of ["simulation", "replay"]) {
      assert.equal(await appendWorkspaceEventStatus({
        workspace: "safety", status: "completed", execution,
        evidenceClass: "observed", sourceSha256: [], result: { violations: 0 },
      }, `overclaimed-${execution}`), "evidence-class-conflict");
      assert.equal(values.has(`control-os.case-workspaces.v1.overclaimed-${execution}`), false);
    }
    assert.equal(await appendWorkspaceEventStatus({
      workspace: "safety", status: "completed", execution: "observed",
      evidenceClass: "simulated", sourceSha256: [], result: { violations: 0 },
    }, "overclaimed-observation"), "evidence-class-conflict");
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});

test("workspace save reports local storage failures instead of treating them as saved", async () => {
  const original = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (key) => key === "control-os.active-case.v1" ? "case-storage-failure" : null,
    setItem: (key) => { if (key.startsWith("control-os.case-workspaces.v1.")) throw Error("quota"); },
    removeItem: () => {},
  };
  try {
    assert.equal(await appendWorkspaceEventStatus({
      workspace: "drift", status: "completed", execution: "offline-kernel",
      evidenceClass: "historical", sourceSha256: [], result: {},
    }), "storage-error");
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});

test("workspace appends and bundle restores serialize through a case-scoped Web Lock", async () => {
  const originalStorage = globalThis.localStorage;
  const originalWindow = globalThis.window;
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const values = new Map();
  const queues = new Map();
  const lockKeys = [];
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { locks: {
    request(key, callback) {
      lockKeys.push(key);
      const previous = queues.get(key) ?? Promise.resolve();
      const current = previous.then(callback, callback);
      queues.set(key, current.catch(() => {}));
      return current;
    },
  } } });
  globalThis.window = {};
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    const results = await Promise.all(Array.from({ length: 12 }, (_, index) =>
      appendWorkspaceEventStatus({ workspace: "safety", status: "completed", execution: "simulation",
        evidenceClass: "simulated", sourceSha256: [], result: { index } }, "case-locked")));
    assert.deepEqual(results, Array(12).fill("saved"));
    assert.equal(readWorkspaceEvents("case-locked").length, 12);
    const records = workspaceRecordsForCase("case-locked");
    const eventOrder = workspaceEventOrderForCase("case-locked");
    values.delete("control-os.case-workspaces.v1.case-locked");
    await restoreWorkspaceRecords("case-locked", records, eventOrder);
    assert.equal(readWorkspaceEvents("case-locked").length, 12);
    assert.deepEqual(new Set(lockKeys), new Set([
      "loop-doctor.cases.v1",
      "control-os.case-workspaces.v1.case-locked",
      "control-os.case-history.v1.case-locked",
    ]));
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator);
    else delete globalThis.navigator;
  }
});

test("workspace appends fail closed when an available Web Lock rejects", async () => {
  const originalStorage = globalThis.localStorage;
  const originalWindow = globalThis.window;
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const values = new Map();
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { locks: {
    request() { throw Error("lock unavailable"); },
  } } });
  globalThis.window = {};
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    assert.equal(await appendWorkspaceEventStatus({ workspace: "drift", status: "completed", execution: "simulation",
      evidenceClass: "simulated", sourceSha256: [], result: {} }, "case-lock-failure"), "storage-error");
    assert.equal(localStorage.getItem("control-os.case-workspaces.v1.case-lock-failure"), null);
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator);
    else delete globalThis.navigator;
  }
});

test("browser history mutations fail closed when cross-tab Web Locks are unavailable", async () => {
  const originalStorage = globalThis.localStorage;
  const originalWindow = globalThis.window;
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const values = new Map([["control-os.case-workspaces.v1.no-lock", "[]"]]);
  globalThis.window = {};
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: {} });
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    assert.equal(await appendWorkspaceEventStatus({ workspace: "safety", status: "completed", execution: "simulation",
      evidenceClass: "simulated", sourceSha256: [], result: {} }, "no-lock"), "storage-error");
    await assert.rejects(restoreWorkspaceRecords("no-lock", {}), /cannot safely serialize/);
    assert.throws(() => beginLocalCaseDeletion("no-lock"), /cannot safely serialize/);
    assert.equal(values.get("control-os.case-workspaces.v1.no-lock"), "[]");
    assert.equal(values.has("control-os.deleted-cases.v1.no-lock"), false);
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator);
    else delete globalThis.navigator;
  }
});

test("casebook lifecycle transaction commits the whole portfolio or rolls every case back", async () => {
  const original = globalThis.localStorage;
  const values = new Map([
    ["loop-doctor.cases.v1", '[{"id":"old"}]'],
    ["control-os.case-workspaces.v1.alpha", "alpha-before"],
    ["control-os.case-history.v1.alpha", "history-alpha-before"],
  ]);
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    await assert.rejects(withPlantCasebookLifecycleTransaction(["alpha", "beta"], "loop-doctor.cases.v1", async () => {
      localStorage.setItem("loop-doctor.cases.v1", '[{"id":"alpha"}]');
      localStorage.setItem("control-os.case-workspaces.v1.alpha", "changed");
      localStorage.setItem("control-os.case-history.v1.beta", "partial");
      throw Error("simulated mid-portfolio quota failure");
    }), /simulated mid-portfolio quota failure/);
    assert.equal(values.get("loop-doctor.cases.v1"), '[{"id":"old"}]');
    assert.equal(values.get("control-os.case-workspaces.v1.alpha"), "alpha-before");
    assert.equal(values.has("control-os.case-history.v1.beta"), false);
    assert.equal(values.has("control-os.casebook-import-journal.v1"), false);

    await withPlantCasebookLifecycleTransaction(["alpha", "beta"], "loop-doctor.cases.v1", () => {
      localStorage.setItem("loop-doctor.cases.v1", '[{"id":"alpha"},{"id":"beta"}]');
      return true;
    });
    assert.equal(values.get("loop-doctor.cases.v1"), '[{"id":"alpha"},{"id":"beta"}]');
    assert.equal(values.has("control-os.casebook-import-journal.v1"), false);
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});

test("case lifecycle operations acquire Loop Doctor and workspace locks in stable order", async () => {
  const originalStorage = globalThis.localStorage;
  const originalWindow = globalThis.window;
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const values = new Map([
    ["control-os.case-workspaces.v1.shared-lock", "[]"],
    ["control-os.case-history.v1.shared-lock", "revision-history"],
  ]);
  const keys = [];
  globalThis.window = {};
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { locks: {
    request(key, callback) { keys.push(key); return Promise.resolve(callback()); },
  } } });
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    await withPlantCaseLifecycleLocks("shared-lock", "loop-doctor.cases.v1",
      () => beginLocalCaseDeletion("shared-lock"));
    assert.deepEqual(keys, [
      "control-os.case-history.v1.shared-lock",
      "control-os.case-workspaces.v1.shared-lock",
      "loop-doctor.cases.v1",
    ]);
    assert.equal(values.has("control-os.case-workspaces.v1.shared-lock"), false);
    assert.equal(values.has("control-os.case-history.v1.shared-lock"), false);
    assert.equal(values.get("control-os.deleted-cases.v1.shared-lock"), "deleted");
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator);
    else delete globalThis.navigator;
  }
});

test("Plant Case import holds both storage locks through commit against concurrent analysis", async () => {
  const originalStorage = globalThis.localStorage;
  const originalWindow = globalThis.window;
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const values = new Map();
  const queues = new Map();
  let releaseImport;
  let enteredImport;
  const importEntered = new Promise((resolve) => { enteredImport = resolve; });
  const importGate = new Promise((resolve) => { releaseImport = resolve; });
  globalThis.window = {};
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { locks: {
    request(key, callback) {
      const previous = queues.get(key) ?? Promise.resolve();
      const current = previous.then(callback, callback);
      queues.set(key, current.catch(() => {}));
      return current;
    },
  } } });
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    const importing = withPlantCaseLifecycleLocks("import-race", "loop-doctor.cases.v1", async () => {
      enteredImport();
      await importGate;
      values.set("loop-doctor.cases.v1", "import-committed");
    });
    await importEntered;
    const appending = appendWorkspaceEventStatus({ workspace: "safety", status: "completed", execution: "simulation",
      evidenceClass: "simulated", sourceSha256: [], result: { afterImport: true } }, "import-race");
    await Promise.resolve();
    assert.equal(values.has("control-os.case-workspaces.v1.import-race"), false);
    releaseImport();
    await importing;
    assert.equal(await appending, "saved");
    assert.equal(readWorkspaceEvents("import-race").length, 1);
    assert.equal(values.get("loop-doctor.cases.v1"), "import-committed");
  } finally {
    releaseImport?.();
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator);
    else delete globalThis.navigator;
  }
});

test("startup recovery rolls back an interrupted multi-key case operation", async () => {
  const originalStorage = globalThis.localStorage;
  const originalWindow = globalThis.window;
  const values = new Map([
    ["loop-doctor.cases.v1", "new-case-state"],
    ["control-os.case-workspaces.v1.crashed", "new-history-state"],
    ["control-os.deleted-cases.v1.crashed", "deleted"],
    ["control-os.case-lifecycle-journal.v1.crashed", JSON.stringify({
      version: 1, caseId: "crashed", caseStorageKey: "loop-doctor.cases.v1", state: "pending",
      entries: [
        { key: "loop-doctor.cases.v1", before: "old-case-state" },
        { key: "control-os.case-workspaces.v1.crashed", before: "old-history-state" },
        { key: "control-os.deleted-cases.v1.crashed", before: null },
      ],
    })],
  ]);
  globalThis.localStorage = {
    get length() { return values.size; },
    key: (index) => [...values.keys()][index] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    await recoverPlantCaseLifecycleTransactions("loop-doctor.cases.v1");
    assert.equal(values.get("loop-doctor.cases.v1"), "old-case-state");
    assert.equal(values.get("control-os.case-workspaces.v1.crashed"), "old-history-state");
    assert.equal(values.has("control-os.deleted-cases.v1.crashed"), false);
    assert.equal(values.has("control-os.case-lifecycle-journal.v1.crashed"), false);
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});

test("startup recovery rolls back an interrupted portfolio casebook import", async () => {
  const originalStorage = globalThis.localStorage;
  const before = new Map([
    ["loop-doctor.cases.v1", '[{"id":"old"}]'],
    ["control-os.case-workspaces.v1.portfolio-a", "workspace-before-a"],
    ["control-os.case-history.v1.portfolio-b", "history-before-b"],
    ["control-os.active-case.v1", "old"],
  ]);
  const ids = ["portfolio-a", "portfolio-b"];
  const keys = ["loop-doctor.cases.v1", ...ids.flatMap((id) => [
    `control-os.case-workspaces.v1.${id}`,
    `control-os.deleted-cases.v1.${id}`,
    `control-os.case-history.v1.${id}`,
  ])].sort();
  const values = new Map(before);
  values.set("loop-doctor.cases.v1", '[{"id":"old"},{"id":"portfolio-a"},{"id":"portfolio-b"}]');
  values.set("control-os.case-workspaces.v1.portfolio-a", "partial-a");
  values.set("control-os.case-history.v1.portfolio-b", "partial-b");
  values.set("control-os.deleted-cases.v1.portfolio-a", "deleted");
  values.set("control-os.active-case.v1", "portfolio-b");
  values.set("control-os.casebook-import-journal.v1", JSON.stringify({
    version: 1, caseStorageKey: "loop-doctor.cases.v1", caseIds: ids, state: "pending", activeBefore: "old",
    entries: keys.map((key) => ({ key, before: before.get(key) ?? null })),
  }));
  globalThis.localStorage = {
    get length() { return values.size; },
    key: (index) => [...values.keys()][index] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    await recoverPlantCaseLifecycleTransactions("loop-doctor.cases.v1");
    assert.equal(values.get("loop-doctor.cases.v1"), '[{"id":"old"}]');
    assert.equal(values.get("control-os.case-workspaces.v1.portfolio-a"), "workspace-before-a");
    assert.equal(values.get("control-os.case-history.v1.portfolio-b"), "history-before-b");
    assert.equal(values.has("control-os.deleted-cases.v1.portfolio-a"), false);
    assert.equal(values.get("control-os.active-case.v1"), "old");
    assert.equal(values.has("control-os.casebook-import-journal.v1"), false);
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
  }
});

test("workspace append recovers a crashed case transaction before attaching analysis", async () => {
  const originalStorage = globalThis.localStorage;
  const originalWindow = globalThis.window;
  const caseId = "recovery-before-append";
  const storeKey = `control-os.case-workspaces.v1.${caseId}`;
  const deletedKey = `control-os.deleted-cases.v1.${caseId}`;
  const revisionKey = `control-os.case-history.v1.${caseId}`;
  const journalKey = `control-os.case-lifecycle-journal.v1.${caseId}`;
  const priorCases = JSON.stringify([{ id: caseId, state: "before" }]);
  const priorRevision = JSON.stringify({ history: "before" });
  const values = new Map([
    ["loop-doctor.cases.v1", "partial-case-update"],
    [storeKey, "partial-workspace-update"],
    [deletedKey, "deleted"],
    [revisionKey, "partial-revision-update"],
    [journalKey, JSON.stringify({
      version: 2, caseId, caseStorageKey: "loop-doctor.cases.v1", state: "pending",
      entries: [
        { key: "loop-doctor.cases.v1", before: priorCases },
        { key: storeKey, before: "[]" },
        { key: deletedKey, before: null },
        { key: revisionKey, before: priorRevision },
      ],
    })],
  ]);
  globalThis.localStorage = {
    get length() { return values.size; },
    key: (index) => [...values.keys()][index] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    const status = await appendWorkspaceEventStatus({
      workspace: "safety", status: "completed", execution: "simulation",
      evidenceClass: "simulated", sourceSha256: [], result: { violations: 0 },
    }, caseId);
    assert.equal(status, "saved");
    assert.equal(values.get("loop-doctor.cases.v1"), priorCases);
    assert.equal(values.get(revisionKey), priorRevision);
    assert.equal(values.has(deletedKey), false);
    assert.equal(values.has(journalKey), false);
    assert.equal(readWorkspaceEvents(caseId).length, 1);
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});

test("workspace append blocks without writing when its case recovery journal is unreadable", async () => {
  const originalStorage = globalThis.localStorage;
  const caseId = "unreadable-recovery-before-append";
  const storeKey = `control-os.case-workspaces.v1.${caseId}`;
  const journalKey = `control-os.case-lifecycle-journal.v1.${caseId}`;
  const values = new Map([[storeKey, "[]"], [journalKey, "not-json"]]);
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    assert.equal(await appendWorkspaceEventStatus({
      workspace: "safety", status: "completed", execution: "simulation",
      evidenceClass: "simulated", sourceSha256: [], result: { violations: 0 },
    }, caseId), "recovery-blocked");
    assert.equal(values.get(storeKey), "[]");
    assert.equal(values.get(journalKey), "not-json");
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
  }
});

test("lifecycle journal keeps committed updates and rolls back declined updates", async () => {
  const originalStorage = globalThis.localStorage;
  const values = new Map([["loop-doctor.cases.v1", "old-case"]]);
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    assert.equal(await withPlantCaseLifecycleTransaction("commit-case", "loop-doctor.cases.v1", () => {
      values.set("loop-doctor.cases.v1", "new-case");
      return true;
    }), true);
    assert.equal(values.get("loop-doctor.cases.v1"), "new-case");
    assert.equal(values.has("control-os.case-lifecycle-journal.v1.commit-case"), false);

    assert.equal(await withPlantCaseLifecycleTransaction("declined-case", "loop-doctor.cases.v1", () => {
      values.set("loop-doctor.cases.v1", "partial-case");
      return false;
    }), false);
    assert.equal(values.get("loop-doctor.cases.v1"), "new-case");
    assert.equal(values.has("control-os.case-lifecycle-journal.v1.declined-case"), false);
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
  }
});

test("lifecycle transaction refuses quota failure before invoking a mutating callback", async () => {
  const originalStorage = globalThis.localStorage;
  const values = new Map([["loop-doctor.cases.v1", "before"]]);
  let called = false;
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      if (key.startsWith("control-os.case-lifecycle-journal.v1.")) throw Error("quota");
      values.set(key, String(value));
    },
    removeItem: (key) => values.delete(key),
  };
  try {
    await assert.rejects(withPlantCaseLifecycleTransaction("quota-case", "loop-doctor.cases.v1", () => {
      called = true;
      values.set("loop-doctor.cases.v1", "after");
      return true;
    }), /quota/);
    assert.equal(called, false);
    assert.equal(values.get("loop-doctor.cases.v1"), "before");
  } finally {
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
  }
});

test("async workspace results stay linked to the case active when the analysis began", async () => {
  const original = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    setActivePlantCase("case-at-start");
    const caseIdAtStart = getActivePlantCase();
    setActivePlantCase("case-selected-later");
    assert.equal(await appendWorkspaceEventStatus({
      workspace: "economic", status: "completed", execution: "offline-kernel",
      evidenceClass: "simulated", sourceSha256: [], result: { run: "started earlier" },
    }, caseIdAtStart), "saved");
    assert.equal(readWorkspaceEvents("case-at-start").length, 1);
    assert.equal(readWorkspaceEvents("case-selected-later").length, 0);
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});

test("active case selection is isolated per tab while case data remains shareable", () => {
  const originalWindow = globalThis.window;
  const originalLocalStorage = globalThis.localStorage;
  const tabStorage = () => {
    const values = new Map();
    return {
      values,
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    };
  };
  const firstTab = tabStorage();
  const secondTab = tabStorage();
  const sharedLocal = tabStorage();
  globalThis.localStorage = sharedLocal;
  try {
    globalThis.window = { sessionStorage: firstTab };
    setActivePlantCase("case-first-tab");
    globalThis.window = { sessionStorage: secondTab };
    assert.equal(getActivePlantCase(), null);
    setActivePlantCase("case-second-tab");
    globalThis.window = { sessionStorage: firstTab };
    assert.equal(getActivePlantCase(), "case-first-tab");
    assert.equal(sharedLocal.getItem("control-os.active-case.v1"), null);
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalLocalStorage;
  }
});

test("active case selection remains tab-local in memory when session storage writes fail", () => {
  const originalWindow = globalThis.window;
  const originalLocalStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: () => "another-tab-case",
    setItem: () => {},
    removeItem: () => {},
  };
  globalThis.window = { sessionStorage: {
    getItem: () => { throw Error("blocked"); },
    setItem: () => { throw Error("blocked"); },
    removeItem: () => { throw Error("blocked"); },
  } };
  try {
    setActivePlantCase("visible-tab-case");
    assert.equal(getActivePlantCase(), "visible-tab-case");
    setActivePlantCase("");
    assert.equal(getActivePlantCase(), null);
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalLocalStorage;
    setActivePlantCase("");
  }
});

test("local removal blocks late analysis writes and can restore history on rollback", async () => {
  const original = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    setActivePlantCase("case-remove");
    await appendWorkspaceEvent({ workspace: "safety", status: "completed", execution: "simulation",
      evidenceClass: "simulated", sourceSha256: [], result: { run: 1 } });
    const before = localStorage.getItem("control-os.case-workspaces.v1.case-remove");
    const deletion = beginLocalCaseDeletion("case-remove");
    assert.equal(await appendWorkspaceEventStatus({ workspace: "safety", status: "completed", execution: "simulation",
      evidenceClass: "simulated", sourceSha256: [], result: { run: 2 } }, "case-remove"), "case-deleted");
    deletion.rollback();
    assert.equal(localStorage.getItem("control-os.case-workspaces.v1.case-remove"), before);
    const completed = beginLocalCaseDeletion("case-remove");
    assert.equal(localStorage.getItem("control-os.case-workspaces.v1.case-remove"), null);
    clearLocalCaseDeletion("case-remove");
    assert.equal(await appendWorkspaceEventStatus({ workspace: "safety", status: "completed", execution: "simulation",
      evidenceClass: "simulated", sourceSha256: [], result: { run: 3 } }, "case-remove"), "saved");
    assert.throws(() => completed.rollback(), /changed during removal/);
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});

test("workspace append removes a write raced by a cross-tab tombstone", async () => {
  const original = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, String(value));
      if (key === "control-os.case-workspaces.v1.case-race")
        values.set("control-os.deleted-cases.v1.case-race", "deleted");
    },
    removeItem: (key) => values.delete(key),
  };
  try {
    assert.equal(await appendWorkspaceEventStatus({ workspace: "drift", status: "completed", execution: "simulation",
      evidenceClass: "simulated", sourceSha256: [], result: { late: true } }, "case-race"), "case-deleted");
    assert.equal(localStorage.getItem("control-os.case-workspaces.v1.case-race"), null);
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});

test("portable workspace history restores the cross-workspace event order", async () => {
  const original = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  try {
    setActivePlantCase("case-order");
    for (const workspace of ["safety", "economic", "safety"]) {
      assert.equal(await appendWorkspaceEvent({
        workspace, status: "completed", execution: "offline-kernel",
        evidenceClass: "historical", sourceSha256: [], result: { workspace },
      }), true);
    }
    const expectedOrder = workspaceEventOrderForCase("case-order");
    const records = workspaceRecordsForCase("case-order");
    values.delete("control-os.case-workspaces.v1.case-order");
    const restoration = await restoreWorkspaceRecords("case-order", records, expectedOrder);
    assert.deepEqual(workspaceEventOrderForCase("case-order"), expectedOrder);
    restoration.rollback();
    assert.deepEqual(readWorkspaceEvents("case-order"), []);
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});
