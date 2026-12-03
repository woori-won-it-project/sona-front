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
    accepted: pendingReviewWrite(scope, 'analysis-accepted', id),
  };
}

/** 분석 중(ANALYZING) 검수 상세를 다시 읽는 간격 (서버는 202 로 접수하고 뒤에서 분석한다) */
export const ANALYSIS_POLL_MS = 3000;

/** POST /reviews/{id}/analysis 응답: 202 + ANALYZING (접수). 이미 끝나 QUESTION_SELECT 로 와도 받아들인다 */
export function isAcceptedAnalysis(status, result, reviewId) {
  return (
    (status === 202 || status === 200) &&
    result?.reviewId === Number(reviewId) &&
    (result.currentStep === 'ANALYZING' || result.currentStep === 'QUESTION_SELECT')
  );
}

const requestTimeoutCodes = ['ECONNABORTED', 'ETIMEDOUT'];

/**
 * 분석 요청이 정말 시간 초과인지. 요청 응답(202)이 늦게 와 브라우저가 시간 초과로 끊어도, 검수가 분석 중(ANALYZING) 이후로 보이면 서버가
 * 접수한 것이라 시간 초과로 보지 않는다 (sona-front #113). 검수를 아직 못 읽었거나 DOC_UPLOAD 그대로일 때만 시간 초과다.
 */
export function analysisRequestTimedOut(writeResult, review) {
  if (!requestTimeoutCodes.includes(writeResult?.code)) return false;
  return !review || review.currentStep === 'DOC_UPLOAD';
}

/** 폴링 간격: 실서버에서 분석 중일 때만 3초 */
export function analysisPollInterval(review, mock) {
  return !mock && review?.currentStep === 'ANALYZING' ? ANALYSIS_POLL_MS : false;
}

/**
 * 접수(202)를 받은 뒤 검수가 DOC_UPLOAD 로 돌아왔으면 분석 실패다 (서버는 실패하면 문서를 둔 채 DOC_UPLOAD 로 되돌린다).
 * accepted 는 이 화면에서 202 를 받았거나, 앞서 접수 표시가 남아 있는 경우.
 */
export function isAnalysisFailedAfterAccept(review, { accepted, writing }) {
  return review?.currentStep === 'DOC_UPLOAD' && accepted && !writing;
}

export function isDefiniteAnalysisFailure(error) {
  return ['AI_CALL_FAILED', 'INTERNAL_ERROR', 'REQUIRED_DOCUMENT_MISSING'].includes(error?.code);
}
