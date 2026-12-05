type BasisReview = {
  id: string;
  baseline: {
    sha256: string;
    mapping?: Record<string, unknown>;
    unit?: string;
    firstSample?: number;
    lastSample?: number;
    window: {
      loop: string;
      start?: number;
      end?: number;
      sampleOrder?: boolean;
    };
  };
  advice: {
    action: string;
    firstCheckDetail?: string;
    disposition?: string;
    hypotheses: Array<{ name: string; evidence: string; test: string }>;
  };
  shadow: {
    frozenAt: string;
    independent: {
      reviewer: string;
      reviewerShift: string;
      firstCheck: string;
      startedAt: string;
      recordedAt: string;
      elapsedSeconds: number;
      activeSeconds: number;
    };
  };
};

function text(value: unknown): string {
  return value === null || value === undefined ? "" : String(value);
}

/**
 * Portable, value-only review basis. Keep this ordered string vector in sync with
 * `shadow_exposure_basis_sha256` in score_shadow_reviews.py.
 */
export function shadowExposureBasisValues(review: BasisReview): string[] {
  const independent = review.shadow.independent;
  const mapping = review.baseline.mapping ?? {};
  return [
    "control-os.shadow-exposure-basis.v2",
    text(review.id),
    text(review.baseline.sha256).toLowerCase(),
    text(review.baseline.window.loop),
    text(review.baseline.window.start),
    text(review.baseline.window.end),
    text(review.baseline.window.sampleOrder),
    text(review.baseline.firstSample),
    text(review.baseline.lastSample),
    text(review.baseline.unit),
    text(mapping.pv),
    text(mapping.sp),
    text(mapping.request),
    text(review.advice.action),
    text(review.advice.firstCheckDetail),
    text(review.advice.disposition),
    ...review.advice.hypotheses.flatMap((hypothesis) => [
      text(hypothesis.name), text(hypothesis.evidence), text(hypothesis.test),
    ]),
    text(review.shadow.frozenAt),
    text(independent.reviewer),
    text(independent.reviewerShift),
    text(independent.firstCheck),
    text(independent.startedAt),
    text(independent.recordedAt),
    text(independent.elapsedSeconds),
    text(independent.activeSeconds),
  ];
}

/** Original v1 basis retained only to verify already-exported study rows. */
export function legacyShadowExposureBasisValuesV1(review: BasisReview): string[] {
  const independent = review.shadow.independent;
  const mapping = review.baseline.mapping ?? {};
  return [
    "control-os.shadow-exposure-basis.v1",
    text(review.id),
    text(review.baseline.sha256).toLowerCase(),
    text(review.baseline.window.loop),
    text(review.baseline.window.start),
    text(review.baseline.window.end),
    text(review.baseline.window.sampleOrder),
    text(review.baseline.firstSample),
    text(review.baseline.lastSample),
    text(review.baseline.unit),
    text(mapping.pv),
    text(mapping.sp),
    text(mapping.op),
    text(review.advice.action),
    text(review.advice.firstCheckDetail),
    text(review.advice.disposition),
    ...review.advice.hypotheses.flatMap((hypothesis) => [
      text(hypothesis.name), text(hypothesis.evidence), text(hypothesis.test),
    ]),
    text(review.shadow.frozenAt),
    text(independent.reviewer),
    text(independent.reviewerShift),
    text(independent.firstCheck),
    text(independent.startedAt),
    text(independent.recordedAt),
    text(independent.elapsedSeconds),
    text(independent.activeSeconds),
  ];
}

export async function shadowExposureBasisSha256(review: BasisReview): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(shadowExposureBasisValues(review)));
  const hash = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
