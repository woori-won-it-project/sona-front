import client from './client';

const validId = (value) => typeof value === 'string' && /^[1-9]\d*$/.test(value);

export function isComparisonSelectionValid({ reviewId, baselineExperimentId, targetExperimentId }) {
  return (
    [reviewId, baselineExperimentId, targetExperimentId].every(validId) &&
    baselineExperimentId !== targetExperimentId
  );
}

export function isComparisonUnavailable(error) {
  return [
    // 서버 ErrorCode
    'INVALID_INPUT',
    'NOT_FOUND',
    'REPORT_NOT_READY',
    'COMPARISON_NOT_AVAILABLE',
    // 개발 목업 코드
    'INVALID_REQUEST',
    'REVIEW_NOT_FOUND',
    'EXPERIMENT_NOT_FOUND',
    'EXPERIMENT_NOT_COMPLETED',
    'COMPARISON_CONTEXT_MISMATCH',
  ].includes(error?.code);
}

export function readComparison(data, scope) {
  if (!data) return null;
  const { baseline, target } = data;
  if (
    String(data.reviewId) !== scope.reviewId ||
    (baseline && String(baseline.experimentId) !== scope.baselineExperimentId) ||
    (target && String(target.experimentId) !== scope.targetExperimentId)
  ) {
    throw { code: 'COMPARISON_CONTEXT_MISMATCH' };
  }
  if (!baseline || !target || baseline.roundNumber == null || target.roundNumber == null) {
    return null;
  }
  if (
    !Number.isSafeInteger(baseline.roundNumber) ||
    !Number.isSafeInteger(target.roundNumber) ||
    baseline.roundNumber < 1 ||
    baseline.roundNumber >= target.roundNumber
  ) {
    throw { code: 'COMPARISON_CONTEXT_MISMATCH' };
  }
  return { baseline, target };
}

/**
 * 비교할 수 있는 버전 목록: 이 검수의 완료된 실험 (GET /reviews/{id}/experiments).
 * 12 리포트의 비교 모달이 쓰는 모양 {reviewId, experimentId, roundNumber, status, documentVersion} 으로 바꾼다.
 */
export async function listCompletedExperiments({ reviewId, signal }) {
  const { data } = await client.get(`/reviews/${encodeURIComponent(reviewId)}/experiments`, {
    signal,
  });
  const rows = Array.isArray(data?.data) ? data.data : [];
  return rows.map((row) => ({
    reviewId: String(reviewId),
    experimentId: String(row.experimentId),
    roundNumber: row.roundNumber,
    documentVersion: row.documentVersion,
    // 재실험의 기준 실험. 비교 창이 이 실험을 먼저 고르게 한다
    parentExperimentId: row.parentExperimentId == null ? null : String(row.parentExperimentId),
    status: 'COMPLETED',
  }));
}

export async function getExperimentComparison(scope, signal) {
  const { reviewId, baselineExperimentId, targetExperimentId } = scope;
  const { data } = await client.get(
    `/reviews/${encodeURIComponent(reviewId)}/experiments/compare`,
    {
      params: { baselineExperimentId, targetExperimentId },
      signal,
    },
  );
  const comparison = readComparison(data?.data, scope);
  // 조항별 비교(rows)도 함께 넘긴다. readComparison 은 두 버전만 검증해 돌려준다
  return comparison && { ...comparison, rows: Array.isArray(data.data.rows) ? data.data.rows : [] };
}
