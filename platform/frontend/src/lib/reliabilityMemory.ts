import type { CaseWorkspace, PlantCaseBundle } from "./plantCase.ts";

export type MemoryOutcomeStatus =
  | "Improved"
  | "Not improved"
  | "Inconclusive"
  | "Pending"
  | "No follow-up";

export type MemoryEntry = {
  caseId: string;
  bundleSha256: string;
  createdAt: string;
  tag: string;
  unit: string;
  firstCheck: string;
  actionSummary: string;
  owner: string;
  outcomeStatus: MemoryOutcomeStatus;
  driftComparable: boolean | "not_run";
  evidenceClasses: string[];
  simulatedOnly: boolean;
  workspaceTags: string[];
  sourceSha256s: string[];
};

export type RecurringPattern = {
  signature: string;
  caseIds: string[];
  improvedCount: number;
  counterexampleCaseIds: string[];
  unresolvedCaseIds: string[];
  nonSimulatedCount: number;
  supportStatus: "low_support" | "conflicted" | "supported_with_caveats";
};

export type ReliabilityMemoryIndex = {
  schema: "control-os.reliability-memory-index.v1";
  totalIndexed: number;
  excludedShadowCount: number;
  improvedCount: number;
  notImprovedCount: number;
  inconclusiveCount: number;
  pendingCount: number;
  nonComparableDriftCount: number;
  simulatedOnlyCount: number;
  entries: MemoryEntry[];
  recurringPatterns: RecurringPattern[];
  availableWorkspaceTags: string[];
};

export type MemoryQuery = {
  tag?: string;
  text?: string;
  workspaceTag?: string;
  excludeSimulatedOnly?: boolean;
};

export type MemoryMatch = {
  entry: MemoryEntry;
  score: number;
  matchedOn: string[];
};

export type MemoryQueryResult = {
  query: MemoryQuery;
  totalCandidates: number;
  supportingCases: MemoryMatch[];
  counterexamples: MemoryMatch[];
  unresolvedCases: MemoryMatch[];
  abstain: boolean;
  abstentionReason: string | null;
  authorityBoundary: string;
};

const WORKSPACES: CaseWorkspace[] = ["crossLoop", "drift", "safety", "economic"];

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeOutcome(raw: unknown): MemoryOutcomeStatus {
  const s = asText(raw);
  if (s === "Improved") return "Improved";
  if (s === "Not improved" || s === "Worse" || s === "No improvement") return "Not improved";
  if (s === "Inconclusive") return "Inconclusive";
  if (s === "Pending") return "Pending";
  return "No follow-up";
}

function extractWorkspaceMetadata(bundle: PlantCaseBundle): {
  evidenceClasses: string[];
  workspaceTags: string[];
  driftComparable: boolean | "not_run";
} {
  const evidence = new Set<string>();
  const tags = new Set<string>();
  let driftComparable: boolean | "not_run" = "not_run";

  for (const name of WORKSPACES) {
    const ws = bundle.workspaces?.[name];
    if (!ws || ws.status === "not_run") continue;
    const res = asRecord(ws.result);
    const history = Array.isArray(res?.history)
      ? res.history.map(asRecord).filter((x): x is Record<string, unknown> => Boolean(x))
      : [];
    const events = history.length ? history : res ? [res] : [];

    for (const ev of events) {
      const evClass = asText(ev.evidenceClass);
      const inClass = asText(ev.inputEvidenceClass);
      if (evClass) evidence.add(evClass);
      if (inClass) evidence.add(inClass);

      const payload = asRecord(ev.result) ?? ev;
      if (name === "crossLoop") {
        const lpm = asText(payload.lpm);
        if (lpm) tags.add(`lpm:${lpm}`);
        const exc = asRecord(payload.excitation);
        const excClass = asText(exc?.classification);
        if (excClass) tags.add(`excitation:${excClass}`);
        const links = Array.isArray(payload.links) ? payload.links : [];
        for (const item of links) {
          const link = asRecord(item);
          const rel = asText(link?.relation);
          if (rel) tags.add(`crossLoop:${rel}`);
        }
        if (typeof payload.iaeReductionPct === "number" && Number.isFinite(payload.iaeReductionPct)) {
          tags.add("counterfactual:feedforward_replay");
        }
      } else if (name === "drift") {
        const status = asText(payload.regimeStatus);
        if (status) tags.add(`drift:${status}`);
        if (typeof payload.comparable === "boolean") {
          driftComparable = payload.comparable;
        }
      } else if (name === "safety") {
        const hits = payload.cbfInterventions;
        if (typeof hits === "number" && hits > 0) tags.add("safety:cbf_interventions");
      } else if (name === "economic") {
        if (payload.unshieldedTrip === true && payload.shieldedTrip === false) {
          tags.add("economic:trip_prevented");
        }
      }
    }
  }

  return {
    evidenceClasses: [...evidence].sort(),
    workspaceTags: [...tags].sort(),
    driftComparable,
  };
}

/** Build a deterministic, site-scoped Reliability Memory index from Plant Case bundles. */
export function buildReliabilityMemoryIndex(
  bundles: PlantCaseBundle[],
): ReliabilityMemoryIndex {
  let excludedShadowCount = 0;
  const entries: MemoryEntry[] = [];
  const allWorkspaceTags = new Set<string>();

  for (const bundle of bundles) {
    const review = asRecord(bundle.record?.review);
    if (review?.shadow) {
      excludedShadowCount += 1;
      continue;
    }

    const advice = asRecord(review?.advice);
    const action = asRecord(review?.action);
    const checks = Array.isArray(review?.checks)
      ? review.checks.map(asRecord).filter((x): x is Record<string, unknown> => Boolean(x))
      : [];
    const latestCheck = checks.at(-1);
    const latestOutcome = asRecord(latestCheck?.outcome);
    const checkDrift = asRecord(asRecord(latestCheck?.driftAudit)?.result);

    const { evidenceClasses, workspaceTags, driftComparable: wsDrift } =
      extractWorkspaceMetadata(bundle);
    const driftComparable: boolean | "not_run" =
      typeof checkDrift?.comparable === "boolean" ? checkDrift.comparable : wsDrift;

    let outcomeStatus = normalizeOutcome(latestOutcome?.status);
    if (outcomeStatus === "Improved" && driftComparable === false) {
      outcomeStatus = "Inconclusive";
    }

    const baseline = asRecord(review?.baseline);
    const sourceSha256s = [
      ...new Set(
        [
          ...(Array.isArray(bundle.sources) ? bundle.sources.map((s) => asText(s.sha256)) : []),
          asText(baseline?.sha256),
        ].filter(Boolean),
      ),
    ].sort();

    if (evidenceClasses.length === 0) {
      evidenceClasses.push(sourceSha256s.length > 0 ? "historical" : "simulated");
    }

    const simulatedOnly = evidenceClasses.every((c) => c === "simulated");
    for (const t of workspaceTags) allWorkspaceTags.add(t);

    entries.push({
      caseId: bundle.caseId,
      bundleSha256: bundle.bundleSha256,
      createdAt: bundle.createdAt,
      tag: asText(review?.tag) || asText(baseline?.tag) || "untagged",
      unit: asText(review?.unit) || asText(baseline?.unit) || "unspecified",
      firstCheck:
        asText(advice?.check) ||
        asText(advice?.action) ||
        asText(advice?.title) ||
        asText(advice?.summary) ||
        "unspecified",
      actionSummary: asText(action?.summary) || asText(action?.action) || "no action recorded",
      owner: asText(action?.owner) || "unassigned",
      outcomeStatus,
      driftComparable,
      evidenceClasses,
      simulatedOnly,
      workspaceTags,
      sourceSha256s,
    });
  }

  // Group recurring patterns by primary signature (first workspace tag or firstCheck)
  const grouped = new Map<string, MemoryEntry[]>();
  for (const entry of entries) {
    const keys =
      entry.workspaceTags.length > 0
        ? entry.workspaceTags
        : [`check:${entry.firstCheck.toLowerCase()}`];
    for (const key of keys) {
      const list = grouped.get(key) ?? [];
      list.push(entry);
      grouped.set(key, list);
    }
  }

  const recurringPatterns: RecurringPattern[] = [...grouped.entries()]
    .map(([signature, list]) => {
      const improved = list.filter((e) => e.outcomeStatus === "Improved" && e.driftComparable !== false);
      const counterexamples = list.filter(
        (e) =>
          e.outcomeStatus === "Not improved" ||
          e.outcomeStatus === "Inconclusive" ||
          e.driftComparable === false,
      );
      const unresolved = list.filter(
        (e) => e.outcomeStatus === "Pending" || e.outcomeStatus === "No follow-up",
      );
      const nonSimulatedCount = list.filter((e) => !e.simulatedOnly).length;
      const supportStatus: RecurringPattern["supportStatus"] =
        nonSimulatedCount < 3
          ? "low_support"
          : counterexamples.length >= improved.length
            ? "conflicted"
            : "supported_with_caveats";
      return {
        signature,
        caseIds: list.map((e) => e.caseId),
        improvedCount: improved.length,
        counterexampleCaseIds: counterexamples.map((e) => e.caseId),
        unresolvedCaseIds: unresolved.map((e) => e.caseId),
        nonSimulatedCount,
        supportStatus,
      };
    })
    .sort((a, b) => b.caseIds.length - a.caseIds.length || a.signature.localeCompare(b.signature));

  return {
    schema: "control-os.reliability-memory-index.v1",
    totalIndexed: entries.length,
    excludedShadowCount,
    improvedCount: entries.filter((e) => e.outcomeStatus === "Improved").length,
    notImprovedCount: entries.filter((e) => e.outcomeStatus === "Not improved").length,
    inconclusiveCount: entries.filter((e) => e.outcomeStatus === "Inconclusive").length,
    pendingCount: entries.filter(
      (e) => e.outcomeStatus === "Pending" || e.outcomeStatus === "No follow-up",
    ).length,
    nonComparableDriftCount: entries.filter((e) => e.driftComparable === false).length,
    simulatedOnlyCount: entries.filter((e) => e.simulatedOnly).length,
    entries,
    recurringPatterns,
    availableWorkspaceTags: [...allWorkspaceTags].sort(),
  };
}

/** Query the Reliability Memory index with transparent match reasons, counterexamples, and fail-closed abstention. */
export function queryReliabilityMemory(
  index: ReliabilityMemoryIndex,
  query: MemoryQuery = {},
): MemoryQueryResult {
  const tagNeedle = (query.tag ?? "").trim().toLowerCase();
  const textTokens = (query.text ?? "")
    .trim()
    .toLowerCase()
    .split(/[\s,;/]+/)
    .filter((t) => t.length >= 2);
  const wsTag = (query.workspaceTag ?? "").trim();
  const excludeSim = Boolean(query.excludeSimulatedOnly);

  const matches: MemoryMatch[] = [];
  for (const entry of index.entries) {
    if (excludeSim && entry.simulatedOnly) continue;
    const matchedOn: string[] = [];
    let score = 0;

    if (tagNeedle) {
      if (entry.tag.toLowerCase() === tagNeedle) {
        score += 4;
        matchedOn.push(`exact tag (${entry.tag})`);
      } else if (entry.tag.toLowerCase().includes(tagNeedle)) {
        score += 2;
        matchedOn.push(`partial tag (${entry.tag})`);
      }
    }

    if (wsTag) {
      if (entry.workspaceTags.includes(wsTag)) {
        score += 3;
        matchedOn.push(`signature (${wsTag})`);
      }
    }

    if (textTokens.length > 0) {
      const haystack = [
        entry.tag,
        entry.unit,
        entry.firstCheck,
        entry.actionSummary,
        ...entry.workspaceTags,
      ]
        .join(" ")
        .toLowerCase();
      const hits = textTokens.filter((tok) => haystack.includes(tok));
      if (hits.length > 0) {
        score += hits.length;
        matchedOn.push(`terms (${hits.join(", ")})`);
      }
    }

    const hasFilters = Boolean(tagNeedle || wsTag || textTokens.length > 0);
    if (!hasFilters || score > 0) {
      matches.push({
        entry,
        score: hasFilters ? score : 1,
        matchedOn: hasFilters ? matchedOn : ["all indexed cases"],
      });
    }
  }

  matches.sort(
    (a, b) =>
      b.score - a.score ||
      b.entry.createdAt.localeCompare(a.entry.createdAt) ||
      a.entry.caseId.localeCompare(b.entry.caseId),
  );

  const supportingCases = matches.filter(
    (m) => m.entry.outcomeStatus === "Improved" && m.entry.driftComparable !== false,
  );
  const counterexamples = matches.filter(
    (m) =>
      m.entry.outcomeStatus === "Not improved" ||
      m.entry.outcomeStatus === "Inconclusive" ||
      m.entry.driftComparable === false,
  );
  const unresolvedCases = matches.filter(
    (m) =>
      m.entry.outcomeStatus === "Pending" || m.entry.outcomeStatus === "No follow-up",
  );

  const nonSimulatedMatches = matches.filter((m) => !m.entry.simulatedOnly);
  let abstain = false;
  let abstentionReason: string | null = null;

  if (matches.length === 0) {
    abstain = true;
    abstentionReason = "No reviewed Plant Cases match this query.";
  } else if (nonSimulatedMatches.length === 0) {
    abstain = true;
    abstentionReason =
      "All matching cases are simulated-only; do not treat synthetic replays as plant operating precedent.";
  } else if (nonSimulatedMatches.length < 2) {
    abstain = true;
    abstentionReason = `Low sample support (${nonSimulatedMatches.length} non-simulated case); abstain from generalizing a pattern until at least 2 comparable reviewed cases exist.`;
  } else if (supportingCases.length === 0 || counterexamples.length >= supportingCases.length) {
    abstain = true;
    abstentionReason = `Conflicting or inconclusive precedent (${supportingCases.length} comparable improved vs. ${counterexamples.length} counterexample/non-comparable cases); review counterexamples before acting.`;
  }

  return {
    query,
    totalCandidates: matches.length,
    supportingCases,
    counterexamples,
    unresolvedCases,
    abstain,
    abstentionReason,
    authorityBoundary:
      "Site-scoped local reliability memory. Retrieved cases and counterexamples inform human review only; they do not authorize plant changes or substitute for operating-context checks.",
  };
}

export function formatMemoryBriefText(
  index: ReliabilityMemoryIndex,
  result: MemoryQueryResult,
): string {
  const lines = [
    "CONTROL OS — SITE-SCOPED RELIABILITY MEMORY BRIEF",
    `Denominator: ${index.totalIndexed} ordinary cases indexed (${index.excludedShadowCount} sealed shadow cases excluded)`,
    `Outcomes: ${index.improvedCount} Improved · ${index.notImprovedCount} Not improved · ${index.inconclusiveCount} Inconclusive · ${index.pendingCount} Pending/No follow-up · ${index.nonComparableDriftCount} Non-comparable drift · ${index.simulatedOnlyCount} Simulated-only`,
    `Authority: ${result.authorityBoundary}`,
    "",
    `QUERY MATCHES: ${result.totalCandidates} total · Abstain: ${result.abstain ? "YES" : "NO"}`,
  ];
  if (result.abstentionReason) {
    lines.push(`Abstention reason: ${result.abstentionReason}`);
  }
  lines.push("", "SUPPORTING CASES (COMPARABLE IMPROVED)");
  if (result.supportingCases.length === 0) {
    lines.push("- None");
  } else {
    for (const m of result.supportingCases) {
      lines.push(
        `- ${m.entry.caseId} [${m.entry.tag}] (${m.entry.bundleSha256.slice(0, 12)}): ${m.entry.actionSummary} · evidence=${m.entry.evidenceClasses.join("+")}`,
      );
    }
  }
  lines.push("", "COUNTEREXAMPLES & NON-COMPARABLE CASES (NEVER HIDDEN)");
  if (result.counterexamples.length === 0) {
    lines.push("- None");
  } else {
    for (const m of result.counterexamples) {
      lines.push(
        `- ${m.entry.caseId} [${m.entry.tag}] (${m.entry.outcomeStatus}, driftComparable=${String(m.entry.driftComparable)}): ${m.entry.actionSummary}`,
      );
    }
  }
  lines.push("", "UNRESOLVED / PENDING CASES");
  if (result.unresolvedCases.length === 0) {
    lines.push("- None");
  } else {
    for (const m of result.unresolvedCases) {
      lines.push(`- ${m.entry.caseId} [${m.entry.tag}] (${m.entry.outcomeStatus}): ${m.entry.firstCheck}`);
    }
  }
  return lines.join("\n");
}
