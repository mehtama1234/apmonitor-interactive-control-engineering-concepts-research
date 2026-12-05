import { verifyPlantCaseBundle, type PlantCaseBundle } from "./plantCase.ts";
import { verifyShadowStudyCase, type ShadowStudyCase } from "./shadowStudyCase.ts";

export const shadowStudyExposureHeader =
  "case,reviewer,reviewer_shift,arm,started_at,submitted_at,elapsed_seconds,active_seconds,judgment,evidence_ref,exposure_basis_sha256,adjudicator";

export type ShadowStudyExposure = {
  caseId: string;
  reviewer: string;
  reviewerShift?: string;
  startedAt?: string;
  submittedAt: string;
  elapsedSeconds?: number;
  activeSeconds: number;
  evidenceRef: string;
  exposureBasisSha256: string;
};

function csvCell(value: string): string {
  return '"' + value.replace(/"/g, '""') + '"';
}

/** Create adjudication-ready ledger rows from verified paired sessions without inventing judgments. */
export async function shadowStudySessionsCsv(envelope: ShadowStudyCase, blindedBundle: PlantCaseBundle): Promise<string> {
  if (!(await verifyShadowStudyCase(envelope)) || !(await verifyPlantCaseBundle(blindedBundle)) ||
      envelope.caseId !== blindedBundle.caseId || envelope.blindedBundleCreatedAt !== blindedBundle.createdAt ||
      envelope.blindedBundleSha256.toLowerCase() !== blindedBundle.bundleSha256.toLowerCase()) return "";
  const review = blindedBundle.record.review;
  if (!review || typeof review !== "object" || Array.isArray(review)) return "";
  const reviewerRecord = review as Record<string, unknown>;
  if (reviewerRecord.id !== blindedBundle.caseId || !Array.isArray(reviewerRecord.checks) || reviewerRecord.checks.length !== 0 ||
      Object.keys(reviewerRecord).some((key) => !["id", "baseline", "advice", "checks"].includes(key)) ||
      Object.keys(blindedBundle.record).some((key) => !["loop", "review"].includes(key)) ||
      Object.values(blindedBundle.workspaces).some((workspace) => workspace.status !== "not_run") ||
      blindedBundle.sources.length !== 1 || blindedBundle.sources[0].id !== "baseline") return "";
  const fingerprints = blindedBundle.sources.map((source) => source.sha256.toLowerCase());
  const rows = envelope.sessions.map((session) => {
    const values = [
      envelope.caseId, session.reviewerCode, session.reviewerShift, session.arm, session.startedAt,
      session.submittedAt, String(session.elapsedSeconds), String(session.activeSeconds), "",
      `first check: ${session.firstCheck}; source ${fingerprints.map((hash) => `sha256:${hash}`).join(" ")}`,
      session.basisSha256, "",
    ];
    return values.map(csvCell).join(",");
  });
  return shadowStudyExposureHeader + "\n" + (rows.length ? rows.join("\n") + "\n" : "");
}

/** Render the pre-recommendation first check as an unaided row; judgment follows blinded review. */
export function shadowStudyExposureCsv(exposure: ShadowStudyExposure): string {
  if (!exposure.caseId.trim() || !exposure.reviewer.trim() || !exposure.reviewerShift?.trim() ||
      !exposure.startedAt || !exposure.submittedAt || !exposure.evidenceRef.trim() ||
      !/^[a-f\d]{64}$/i.test(exposure.exposureBasisSha256) ||
      !Number.isFinite(exposure.elapsedSeconds) ||
      !Number.isFinite(exposure.activeSeconds)) return "";
  const elapsed = Math.max(1, Math.round(exposure.elapsedSeconds!));
  const active = Math.max(1, Math.round(exposure.activeSeconds));
  if (active > elapsed) return "";
  const values = [
    exposure.caseId,
    exposure.reviewer,
    exposure.reviewerShift,
    "unaided",
    exposure.startedAt,
    exposure.submittedAt,
    String(elapsed),
    String(active),
    "",
    exposure.evidenceRef,
    exposure.exposureBasisSha256.toLowerCase(),
    "",
  ];
  return shadowStudyExposureHeader + "\n" + values.map(csvCell).join(",") + "\n";
}
