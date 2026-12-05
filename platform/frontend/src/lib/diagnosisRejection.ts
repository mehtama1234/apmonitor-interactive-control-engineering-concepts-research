import { DiagnosisRejectedError } from "./api";
import {
  appendWorkspaceEventStatus,
  WorkspaceAppendStatus,
} from "./caseWorkspaceStore";
import type { CaseWorkspace } from "./plantCase";

export type RejectedDiagnosisContext = {
  workspace: CaseWorkspace;
  inputEvidenceClass: "simulated" | "historical" | "observed";
  inputEvidenceClassBasis: string;
  sourceSha256: string[];
  assumptions?: Record<string, unknown>;
};

/** Preserve a reached API validation rejection without storing its request or response body. */
export async function recordRejectedDiagnosis(
  error: unknown,
  context: RejectedDiagnosisContext,
  caseId: string | null,
): Promise<WorkspaceAppendStatus | null> {
  if (!(error instanceof DiagnosisRejectedError)) return null;
  return appendWorkspaceEventStatus({
    workspace: context.workspace,
    status: "failed",
    execution: "fastapi",
    engine: `Configured diagnosis API · ${error.route}`,
    engineVersion: error.engineVersion,
    engineRevision: error.engineRevision,
    engineMetadataSource: error.engineMetadataSource,
    apiHostClass: error.apiHostClass,
    apiRequestAttempted: true,
    evidenceClass: "unavailable",
    inputEvidenceClass: context.inputEvidenceClass,
    inputEvidenceClassBasis: context.inputEvidenceClassBasis,
    sourceSha256: context.sourceSha256,
    assumptions: context.assumptions,
    result: {
      outcome: "request_rejected",
      route: error.route,
      httpStatus: error.status,
    },
  }, caseId);
}

export function rejectedDiagnosisStorageNotice(status: WorkspaceAppendStatus | null): string {
  return status !== null && status !== "saved" && status !== "no-active-case"
    ? " The rejected API attempt could not be attached to the active Plant Case."
    : "";
}
