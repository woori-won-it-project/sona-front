import { pendingReviewWrite } from '@/hooks/pendingReviewWrites';

export const analysisLookupError =
  '분석 진행 상태를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

const intents = new Map();
const afterAnalysis = new Set([
  'QUESTION_SELECT',
  'ANSWER_APPROVE',
  'PERSONA_SELECT',
  'EXPERIMENT',
  'REPORT',
  'REVISION',
  'REUPLOAD',
]);

export function analysisPath(reviewId, search = '') {
  const params = new URLSearchParams(search);
  if (import.meta.env.DEV && params.get('mock') === '1') {
    const mock = new URLSearchParams({ mock: '1' });
    if (params.get('scenario') === 'numeric') mock.set('scenario', 'numeric');
    for (const name of ['homeScenario', 'analysisScenario']) {
      if (params.get(name)) mock.set(name, params.get(name));
    }
    return '/analysis/' + reviewId + '?' + mock;
  }
  return '/analysis/' + reviewId;
}

export function createAnalysisIntent(reviewId) {
  const token = globalThis.crypto.randomUUID();
  intents.set(String(reviewId), token);
  return token;
}

export function consumeAnalysisIntent(reviewId, token) {
  const id = String(reviewId);
  if (!token || intents.get(id) !== token) return false;
  intents.delete(id);
  return true;
}

export function canOpenQuestions(review) {
  return afterAnalysis.has(review?.currentStep);
}

export function analysisWriteMarkers(reviewId, mock) {
  const scope = mock ? 'mock' : 'server';
  const id = String(reviewId);
  return {
    pending: pendingReviewWrite(scope, 'analysis', id),
    failed: pendingReviewWrite(scope, 'analysis-failed', id),
  };
}

export function isDefiniteAnalysisFailure(error) {
  return ['AI_CALL_FAILED', 'INTERNAL_ERROR', 'REQUIRED_DOCUMENT_MISSING'].includes(error?.code);
}
