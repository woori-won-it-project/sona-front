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

export async function getExperimentComparison(scope, signal) {
  const { reviewId, baselineExperimentId, targetExperimentId } = scope;
  const { data } = await client.get(
    `/reviews/${encodeURIComponent(reviewId)}/experiments/compare`,
    {
      params: { baselineExperimentId, targetExperimentId },
      signal,
    },
  );
  return readComparison(data?.data, scope);
}
