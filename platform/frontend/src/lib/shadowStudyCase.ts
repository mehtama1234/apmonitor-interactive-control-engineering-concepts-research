import {
  createPlantCaseBundle,
  type PlantCaseBundle,
  verifyPlantCaseBundle,
} from "./plantCase.ts";
import { parseOffsetIsoTimestamp } from "./sourceScope.js";

export const shadowStudyCaseSchema = "control-os.shadow-review-study-case.v2" as const;
export type ShadowStudyArm = "unaided" | "assisted";
export type ShadowStudySessionInput = {
  sessionId: string;
  assignmentRef: string;
  arm: ShadowStudyArm;
  reviewerCode: string;
  reviewerShift: string;
  firstCheck: string;
  startedAt: string;
  submittedAt: string;
  elapsedSeconds: number;
  activeSeconds: number;
  adviceVisibleBeforeStart: boolean;
};
export type ShadowStudySession = ShadowStudySessionInput & { basisSha256: string };
export type ShadowStudyAssignment = {
  assignmentRef: string;
  arm: ShadowStudyArm;
  reviewerCode: string;
  commitmentNonce: string;
};
export type ShadowStudyAssignmentInput = Omit<ShadowStudyAssignment, "commitmentNonce">;
export type ShadowStudyAssignmentRoster = {
  schema: "control-os.shadow-review-assignment.v2";
  rosterId: string;
  caseId: string;
  blindedBundleSha256: string;
  assignments: ShadowStudyAssignment[];
  rosterSha256: string;
};
export type ShadowStudyAssignmentRosterInput = Omit<ShadowStudyAssignmentRoster, "schema" | "rosterSha256" | "assignments"> & {
  assignments: ShadowStudyAssignmentInput[];
};
export type ShadowStudyAssignmentCapsule = {
  schema: "control-os.shadow-review-assignment-capsule.v1";
  rosterId: string;
  caseId: string;
  blindedBundleSha256: string;
  assignment: ShadowStudyAssignment;
  siblingLeafSha256: string;
  rosterSha256: string;
};
export type ShadowStudyCase = {
  schema: typeof shadowStudyCaseSchema;
  caseId: string;
  blindedBundleCreatedAt: string;
  blindedBundleSha256: string;
  assignmentCapsules: ShadowStudyAssignmentCapsule[];
  assignmentRosterSha256: string;
  sessions: ShadowStudySession[];
  status: "awaiting_review" | "incomplete" | "ready_for_adjudication";
  envelopeSha256: string;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function canonical(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw Error("Study envelope contains a non-finite number.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (isObject(value)) return "{" + Object.keys(value).sort().map((key) =>
    JSON.stringify(key) + ":" + canonical(value[key]),
  ).join(",") + "}";
  throw Error("Study envelope contains a value that is not JSON serializable.");
}

async function sha256(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonical(value));
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function parseTimestamp(value: string): number | undefined {
  return parseOffsetIsoTimestamp(value);
}

function expectedStatus(sessions: ShadowStudySession[]): ShadowStudyCase["status"] {
  if (!sessions.length) return "awaiting_review";
  return sessions.length === 2 && new Set(sessions.map((session) => session.arm)).size === 2
    ? "ready_for_adjudication" : "incomplete";
}

function unsigned(envelope: ShadowStudyCase): Omit<ShadowStudyCase, "envelopeSha256"> {
  const { envelopeSha256: _digest, ...body } = envelope;
  return body;
}

async function assignmentLeaf(assignment: ShadowStudyAssignment): Promise<string> {
  return sha256({ contract: "control-os.shadow-review-assignment-leaf.v1", assignment });
}

async function rosterCommitment(rosterId: string, caseId: string, blindedBundleSha256: string,
  leafHashes: string[]): Promise<string> {
  return sha256({ contract: "control-os.shadow-review-assignment-roster-root.v1", rosterId, caseId,
    blindedBundleSha256: blindedBundleSha256.toLowerCase(), assignmentLeafSha256s: [...leafHashes].sort() });
}

function randomNonce(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function sealShadowStudyAssignmentRoster(input: ShadowStudyAssignmentRosterInput): Promise<ShadowStudyAssignmentRoster> {
  const candidate = input as unknown as Record<string, unknown>;
  const assignments = candidate.assignments;
  if (!isObject(input) || typeof candidate.rosterId !== "string" || !candidate.rosterId.trim() ||
      typeof candidate.caseId !== "string" || !candidate.caseId.trim() ||
      typeof candidate.blindedBundleSha256 !== "string" || !/^[a-f\d]{64}$/i.test(candidate.blindedBundleSha256) ||
      !Array.isArray(assignments) || assignments.length !== 2 ||
      !assignments.every((assignment) => isObject(assignment) &&
        JSON.stringify(Object.keys(assignment).sort()) === JSON.stringify(["arm", "assignmentRef", "reviewerCode"]) &&
        typeof assignment.assignmentRef === "string" && !!assignment.assignmentRef.trim() &&
        typeof assignment.reviewerCode === "string" && !!assignment.reviewerCode.trim() &&
        (assignment.arm === "unaided" || assignment.arm === "assisted")) ||
      new Set(input.assignments.map((assignment) => assignment.assignmentRef)).size !== 2 ||
      new Set(input.assignments.map((assignment) => assignment.reviewerCode)).size !== 2 ||
      new Set(input.assignments.map((assignment) => assignment.arm)).size !== 2 ||
      !input.assignments.every((assignment) => assignment.arm === "unaided" || assignment.arm === "assisted")) {
    throw Error("The assignment roster must name one distinct reviewer and assignment for each arm.");
  }
  const body = { schema: "control-os.shadow-review-assignment.v2" as const, rosterId: input.rosterId,
    caseId: input.caseId, blindedBundleSha256: input.blindedBundleSha256.toLowerCase(),
    assignments: input.assignments.map((assignment) => ({ ...assignment, commitmentNonce: randomNonce() })) };
  const leaves = await Promise.all(body.assignments.map(assignmentLeaf));
  return { ...body, rosterSha256: await rosterCommitment(body.rosterId, body.caseId, body.blindedBundleSha256, leaves) };
}

export async function createBlindedShadowStudyBundle(outcomeBundle: PlantCaseBundle): Promise<PlantCaseBundle> {
  if (!(await verifyPlantCaseBundle(outcomeBundle))) throw Error("The outcome Plant Case Bundle does not verify.");
  const review = outcomeBundle.record.review;
  if (!isObject(review) || review.id !== outcomeBundle.caseId)
    throw Error("The Plant Case has no supported baseline and recommendation to prepare for independent review.");
  const baseline = review.baseline;
  const baselineSha256 = isObject(baseline) ? baseline.sha256 : undefined;
  if (!isObject(baseline) || !isObject(review.advice) || typeof baselineSha256 !== "string")
    throw Error("The Plant Case has no supported baseline and recommendation to prepare for independent review.");
  const sourceMatches = outcomeBundle.sources.filter((source) =>
    source.id === "baseline" && source.sha256.toLowerCase() === baselineSha256.toLowerCase());
  if (sourceMatches.length !== 1) throw Error("The Plant Case must register exactly one baseline source for the blinded review.");
  const blindedReview = {
    id: outcomeBundle.caseId,
    baseline: review.baseline,
    advice: review.advice,
    checks: [],
  };
  return createPlantCaseBundle({
    caseId: outcomeBundle.caseId,
    createdAt: outcomeBundle.createdAt,
    sources: [sourceMatches[0]],
    record: {
      ...(typeof outcomeBundle.record.loop === "string" ? { loop: outcomeBundle.record.loop } : {}),
      review: blindedReview,
    },
  });
}

async function verifyRoster(roster: ShadowStudyAssignmentRoster): Promise<boolean> {
  if (!isObject(roster) || roster.schema !== "control-os.shadow-review-assignment.v2" ||
      typeof roster.rosterId !== "string" || !roster.rosterId.trim() ||
      typeof roster.caseId !== "string" || !roster.caseId.trim() ||
      typeof roster.blindedBundleSha256 !== "string" || !/^[a-f\d]{64}$/i.test(roster.blindedBundleSha256) ||
      !Array.isArray(roster.assignments) || roster.assignments.length !== 2 ||
      !roster.assignments.every((assignment) => isObject(assignment) &&
        JSON.stringify(Object.keys(assignment).sort()) === JSON.stringify(["arm", "assignmentRef", "commitmentNonce", "reviewerCode"]) &&
        typeof assignment.assignmentRef === "string" && !!assignment.assignmentRef.trim() &&
        typeof assignment.reviewerCode === "string" && !!assignment.reviewerCode.trim() &&
        typeof assignment.commitmentNonce === "string" && /^[a-f\d]{32}$/i.test(assignment.commitmentNonce) &&
        (assignment.arm === "unaided" || assignment.arm === "assisted")) ||
      new Set(roster.assignments.map((assignment) => assignment.assignmentRef)).size !== 2 ||
      new Set(roster.assignments.map((assignment) => assignment.reviewerCode)).size !== 2 ||
      new Set(roster.assignments.map((assignment) => assignment.arm)).size !== 2 ||
      typeof roster.rosterSha256 !== "string" || !/^[a-f\d]{64}$/i.test(roster.rosterSha256)) return false;
  try {
    const leaves = await Promise.all(roster.assignments.map(assignmentLeaf));
    return await rosterCommitment(roster.rosterId, roster.caseId, roster.blindedBundleSha256, leaves) === roster.rosterSha256.toLowerCase();
  }
  catch { return false; }
}

async function verifyAssignmentCapsule(capsule: ShadowStudyAssignmentCapsule): Promise<boolean> {
  const allowedKeys = ["assignment", "blindedBundleSha256", "caseId", "rosterId", "rosterSha256", "schema", "siblingLeafSha256"];
  if (!isObject(capsule) || JSON.stringify(Object.keys(capsule).sort()) !== JSON.stringify(allowedKeys) ||
      capsule.schema !== "control-os.shadow-review-assignment-capsule.v1" ||
      typeof capsule.rosterId !== "string" || !capsule.rosterId.trim() ||
      typeof capsule.caseId !== "string" || !capsule.caseId.trim() ||
      !/^[a-f\d]{64}$/i.test(capsule.blindedBundleSha256) ||
      !/^[a-f\d]{64}$/i.test(capsule.siblingLeafSha256) || !/^[a-f\d]{64}$/i.test(capsule.rosterSha256) ||
      !isObject(capsule.assignment) || typeof capsule.assignment.assignmentRef !== "string" || !capsule.assignment.assignmentRef.trim() ||
      typeof capsule.assignment.reviewerCode !== "string" || !capsule.assignment.reviewerCode.trim() ||
      typeof capsule.assignment.commitmentNonce !== "string" || !/^[a-f\d]{32}$/i.test(capsule.assignment.commitmentNonce) ||
      JSON.stringify(Object.keys(capsule.assignment).sort()) !== JSON.stringify(["arm", "assignmentRef", "commitmentNonce", "reviewerCode"]) ||
      (capsule.assignment.arm !== "unaided" && capsule.assignment.arm !== "assisted")) return false;
  try {
    const ownLeaf = await assignmentLeaf(capsule.assignment);
    return await rosterCommitment(capsule.rosterId, capsule.caseId, capsule.blindedBundleSha256,
      [ownLeaf, capsule.siblingLeafSha256]) === capsule.rosterSha256.toLowerCase();
  } catch { return false; }
}

function capsuleFor(roster: ShadowStudyAssignmentRoster, index: number, leafHashes: string[]): ShadowStudyAssignmentCapsule {
  const assignment = roster.assignments[index];
  return { schema: "control-os.shadow-review-assignment-capsule.v1", rosterId: roster.rosterId,
    caseId: roster.caseId, blindedBundleSha256: roster.blindedBundleSha256,
    assignment, siblingLeafSha256: leafHashes[1 - index], rosterSha256: roster.rosterSha256 };
}

function validateSessions(sessions: unknown, earliestStart?: number): sessions is ShadowStudySession[] {
  if (!Array.isArray(sessions) || sessions.length > 2) return false;
  const ids = new Set<string>();
  const reviewers = new Set<string>();
  const arms = new Set<string>();
  const allowedKeys = ["activeSeconds", "adviceVisibleBeforeStart", "arm", "assignmentRef", "basisSha256",
    "elapsedSeconds", "firstCheck", "reviewerCode", "reviewerShift", "sessionId", "startedAt", "submittedAt"];
  for (const session of sessions) {
    const elapsedSeconds = isObject(session) ? session.elapsedSeconds : undefined;
    const activeSeconds = isObject(session) ? session.activeSeconds : undefined;
    if (!isObject(session) || JSON.stringify(Object.keys(session).sort()) !== JSON.stringify(allowedKeys) ||
        typeof session.sessionId !== "string" || !session.sessionId.trim() ||
        typeof session.assignmentRef !== "string" || !session.assignmentRef.trim() ||
        (session.arm !== "unaided" && session.arm !== "assisted") ||
        typeof session.reviewerCode !== "string" || !session.reviewerCode.trim() ||
        typeof session.reviewerShift !== "string" || !session.reviewerShift.trim() ||
        typeof session.firstCheck !== "string" || !session.firstCheck.trim() ||
        typeof session.startedAt !== "string" || typeof session.submittedAt !== "string" ||
        typeof session.adviceVisibleBeforeStart !== "boolean" ||
        session.adviceVisibleBeforeStart !== (session.arm === "assisted") ||
        typeof elapsedSeconds !== "number" || !Number.isSafeInteger(elapsedSeconds) || elapsedSeconds <= 0 ||
        typeof activeSeconds !== "number" || !Number.isSafeInteger(activeSeconds) || activeSeconds <= 0 ||
        activeSeconds > elapsedSeconds ||
        typeof session.basisSha256 !== "string" || !/^[a-f\d]{64}$/i.test(session.basisSha256)) return false;
    const started = parseTimestamp(session.startedAt);
    const submitted = parseTimestamp(session.submittedAt);
    if (started === undefined || submitted === undefined || submitted <= started ||
        (earliestStart !== undefined && started < earliestStart) ||
        Math.abs((submitted - started) / 1000 - elapsedSeconds) > 2) return false;
    if (ids.has(session.sessionId) || reviewers.has(session.reviewerCode) || arms.has(session.arm)) return false;
    ids.add(session.sessionId);
    reviewers.add(session.reviewerCode);
    arms.add(session.arm);
  }
  return true;
}

export async function createShadowStudyCase(
  blindedBundle: PlantCaseBundle,
  assignmentRoster: ShadowStudyAssignmentRoster,
  assignmentRef: string,
): Promise<ShadowStudyCase> {
  if (!(await verifyPlantCaseBundle(blindedBundle))) throw Error("The blinded Plant Case Bundle does not verify.");
  if (!(await verifyRoster(assignmentRoster)) || assignmentRoster.caseId !== blindedBundle.caseId ||
      assignmentRoster.blindedBundleSha256.toLowerCase() !== blindedBundle.bundleSha256.toLowerCase())
    throw Error("A verified assignment roster matching the blinded Plant Case is required.");
  const assignmentIndex = assignmentRoster.assignments.findIndex((assignment) => assignment.assignmentRef === assignmentRef);
  if (assignmentIndex < 0) throw Error("The selected assignment reference is not in the coordinator roster.");
  const review = blindedBundle.record.review;
  if (!isObject(review) || review.id !== blindedBundle.caseId || !isObject(review.baseline) || !isObject(review.advice) ||
      !Array.isArray(review.checks) || review.checks.length > 0 || review.action !== undefined ||
      review.findings !== undefined || review.shadow !== undefined || review.events !== undefined ||
      Object.keys(review).some((key) => !["id", "baseline", "advice", "checks"].includes(key)) ||
      Object.keys(blindedBundle.record).some((key) => !["loop", "review"].includes(key)) ||
      blindedBundle.sources.length !== 1 || blindedBundle.sources[0].id !== "baseline" ||
      blindedBundle.sources[0].sha256.toLowerCase() !== String(review.baseline.sha256).toLowerCase() ||
      Object.values(blindedBundle.workspaces).some((workspace) => workspace.status !== "not_run")) {
    throw Error("The reviewer-facing Plant Case must contain its baseline and advice only, with no prior review, action, or outcome.");
  }
  const leaves = await Promise.all(assignmentRoster.assignments.map(assignmentLeaf));
  const body = {
    schema: shadowStudyCaseSchema,
    caseId: blindedBundle.caseId,
    blindedBundleCreatedAt: blindedBundle.createdAt,
    blindedBundleSha256: blindedBundle.bundleSha256.toLowerCase(),
    assignmentCapsules: [capsuleFor(assignmentRoster, assignmentIndex, leaves)],
    assignmentRosterSha256: assignmentRoster.rosterSha256.toLowerCase(),
    sessions: [] as ShadowStudySession[],
    status: "awaiting_review" as const,
  };
  return { ...body, envelopeSha256: await sha256(body) };
}

export async function createShadowStudyCases(
  blindedBundle: PlantCaseBundle,
  assignmentRoster: ShadowStudyAssignmentRoster,
): Promise<ShadowStudyCase[]> {
  return Promise.all(assignmentRoster.assignments.map((assignment) =>
    createShadowStudyCase(blindedBundle, assignmentRoster, assignment.assignmentRef)));
}

async function appendSession(envelope: ShadowStudyCase, input: ShadowStudySessionInput): Promise<ShadowStudyCase> {
  const candidate = input as unknown as Record<string, unknown>;
  const inputKeys = ["activeSeconds", "adviceVisibleBeforeStart", "arm", "assignmentRef", "elapsedSeconds",
    "firstCheck", "reviewerCode", "reviewerShift", "sessionId", "startedAt", "submittedAt"];
  if (!isObject(input) || JSON.stringify(Object.keys(candidate).sort()) !== JSON.stringify(inputKeys) ||
      typeof candidate.sessionId !== "string" || typeof candidate.assignmentRef !== "string" ||
      typeof candidate.reviewerCode !== "string" || typeof candidate.reviewerShift !== "string" ||
      typeof candidate.firstCheck !== "string" || typeof candidate.startedAt !== "string" ||
      typeof candidate.submittedAt !== "string" || typeof candidate.elapsedSeconds !== "number" ||
      typeof candidate.activeSeconds !== "number" || typeof candidate.adviceVisibleBeforeStart !== "boolean" ||
      (candidate.arm !== "unaided" && candidate.arm !== "assisted")) {
    throw Error("The reviewer session is incomplete or its arm, timer, or advice visibility is invalid.");
  }
  const started = parseTimestamp(candidate.startedAt);
  const submitted = parseTimestamp(candidate.submittedAt);
  if (!candidate.sessionId.trim() || !candidate.assignmentRef.trim() || !candidate.reviewerCode.trim() ||
      !candidate.reviewerShift.trim() || !candidate.firstCheck.trim() || started === undefined || submitted === undefined ||
      submitted <= started || Math.abs((submitted - started) / 1000 - candidate.elapsedSeconds) > 2 ||
      !Number.isSafeInteger(candidate.elapsedSeconds) || candidate.elapsedSeconds <= 0 ||
      !Number.isSafeInteger(candidate.activeSeconds) || candidate.activeSeconds <= 0 ||
      candidate.activeSeconds > candidate.elapsedSeconds ||
      candidate.adviceVisibleBeforeStart !== (candidate.arm === "assisted")) {
    throw Error("The reviewer session is incomplete or its arm, timer, or advice visibility is invalid.");
  }
  const assigned = envelope.assignmentCapsules.length === 1 && await verifyAssignmentCapsule(envelope.assignmentCapsules[0])
    ? envelope.assignmentCapsules[0].assignment : undefined;
  if (!assigned || assigned.arm !== candidate.arm || assigned.reviewerCode !== candidate.reviewerCode)
    throw Error("The reviewer session does not match its frozen assignment capsule.");
  if (envelope.sessions.some((session) => session.sessionId === input.sessionId ||
      session.reviewerCode === candidate.reviewerCode || session.arm === candidate.arm)) {
    throw Error("A session, reviewer, or arm has already been recorded for this case.");
  }
  const basisBody = {
    contract: "control-os.shadow-review-session-basis.v2",
    caseId: envelope.caseId,
    blindedBundleSha256: envelope.blindedBundleSha256,
    assignmentRosterSha256: envelope.assignmentRosterSha256,
    ...input,
  };
  const session = { ...input, basisSha256: await sha256(basisBody) };
  const sessions = [...envelope.sessions, session];
  if (!validateSessions(sessions, parseTimestamp(envelope.blindedBundleCreatedAt)))
    throw Error("The session fields or chronology do not match the study envelope contract.");
  const body = { ...unsigned(envelope), sessions, status: expectedStatus(sessions) };
  return { ...body, envelopeSha256: await sha256(body) };
}

export async function appendShadowStudySession(
  envelope: ShadowStudyCase,
  blindedBundle: PlantCaseBundle,
  input: ShadowStudySessionInput,
): Promise<ShadowStudyCase> {
  if (!(await verifyShadowStudyCase(envelope)) || envelope.assignmentCapsules.length !== 1 || envelope.sessions.length !== 0)
    throw Error("Start from a verified single-assignment empty study envelope.");
  if (!(await verifyPlantCaseBundle(blindedBundle)) ||
      blindedBundle.caseId !== envelope.caseId ||
      blindedBundle.createdAt !== envelope.blindedBundleCreatedAt ||
      blindedBundle.bundleSha256.toLowerCase() !== envelope.blindedBundleSha256) {
    throw Error("The blinded Plant Case does not match this study envelope.");
  }
  return appendSession(envelope, input);
}

export async function mergeShadowStudyCases(left: ShadowStudyCase, right: ShadowStudyCase): Promise<ShadowStudyCase> {
  if (!(await verifyShadowStudyCase(left)) || !(await verifyShadowStudyCase(right)))
    throw Error("Both study envelopes must verify before merging.");
  if (left.caseId !== right.caseId || left.blindedBundleCreatedAt !== right.blindedBundleCreatedAt ||
      left.blindedBundleSha256 !== right.blindedBundleSha256 ||
      left.assignmentRosterSha256 !== right.assignmentRosterSha256)
    throw Error("Study envelopes refer to different case evidence or assignment rosters.");
  const sessions = [...left.sessions, ...right.sessions];
  if (!validateSessions(sessions)) throw Error("Merged study sessions repeat a reviewer, arm, or session ID.");
  const capsules = [...left.assignmentCapsules, ...right.assignmentCapsules];
  if (capsules.length !== 2 || new Set(capsules.map((capsule) => capsule.assignment.assignmentRef)).size !== 2 ||
      new Set(capsules.map((capsule) => capsule.assignment.arm)).size !== 2)
    throw Error("Merged envelopes must carry one capsule for each distinct assigned arm.");
  const body = { ...unsigned(left), assignmentCapsules: capsules, sessions, status: expectedStatus(sessions) };
  return { ...body, envelopeSha256: await sha256(body) };
}

export async function verifyShadowStudyCase(envelope: ShadowStudyCase): Promise<boolean> {
  if (!isObject(envelope) || envelope.schema !== shadowStudyCaseSchema ||
      typeof envelope.caseId !== "string" || !envelope.caseId.trim() ||
      typeof envelope.blindedBundleCreatedAt !== "string" || parseTimestamp(envelope.blindedBundleCreatedAt) === undefined ||
      !/^[a-f\d]{64}$/i.test(envelope.blindedBundleSha256) ||
      !Array.isArray(envelope.assignmentCapsules) || envelope.assignmentCapsules.length < 1 || envelope.assignmentCapsules.length > 2 ||
      envelope.assignmentCapsules.some((capsule) => !isObject(capsule) || capsule.caseId !== envelope.caseId ||
        capsule.blindedBundleSha256.toLowerCase() !== envelope.blindedBundleSha256.toLowerCase() ||
        capsule.rosterSha256.toLowerCase() !== envelope.assignmentRosterSha256.toLowerCase()) ||
      !validateSessions(envelope.sessions, parseTimestamp(envelope.blindedBundleCreatedAt)) ||
      envelope.status !== expectedStatus(envelope.sessions) ||
      !/^[a-f\d]{64}$/i.test(envelope.envelopeSha256)) return false;
  try {
    const expected = await sha256(unsigned(envelope));
    if (expected !== envelope.envelopeSha256.toLowerCase()) return false;
    for (const capsule of envelope.assignmentCapsules) if (!(await verifyAssignmentCapsule(capsule))) return false;
    if (new Set(envelope.assignmentCapsules.map((capsule) => capsule.assignment.assignmentRef)).size !== envelope.assignmentCapsules.length ||
        new Set(envelope.assignmentCapsules.map((capsule) => capsule.assignment.arm)).size !== envelope.assignmentCapsules.length ||
        new Set(envelope.assignmentCapsules.map((capsule) => capsule.assignment.reviewerCode)).size !== envelope.assignmentCapsules.length) return false;
    for (const session of envelope.sessions) {
      const assignment = envelope.assignmentCapsules.find((capsule) => capsule.assignment.assignmentRef === session.assignmentRef)?.assignment;
      if (!assignment || assignment.arm !== session.arm || assignment.reviewerCode !== session.reviewerCode) return false;
      const { basisSha256, ...input } = session;
      const basis = await sha256({
        contract: "control-os.shadow-review-session-basis.v2",
        caseId: envelope.caseId,
        blindedBundleSha256: envelope.blindedBundleSha256,
        assignmentRosterSha256: envelope.assignmentRosterSha256,
        ...input,
      });
      if (basis !== basisSha256.toLowerCase()) return false;
    }
    return true;
  } catch {
    return false;
  }
}
