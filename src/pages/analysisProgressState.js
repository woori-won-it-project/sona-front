import { pendingReviewWrite } from '@/hooks/pendingReviewWrites';

export const analysisLookupError =
  '분석 진행 상태를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

export const analysisPhaseCopy = {
  READING_DOCUMENTS: [
    '문서를 읽고 있어요.',
    '등록된 문서에서 분석에 필요한 내용과 구조를 파악하고 있어요.',
  ],
  SELECTING_TARGETS: [
    '주요 검증 대상을 선별하고 있어요.',
    '보장 범위와 지급 조건을 살펴보고 질문에 활용할 대상을 좁히고 있어요.',
  ],
  GENERATING_QUESTIONS: [
    '검증 질문을 생성하고 있어요.',
    '오해하기 쉬운 설명을 바탕으로 질문과 보기를 만들고, 관련성이 있는 분쟁사례를 참고해요.',
  ],
  REVIEWING_QUESTIONS: [
    '검증 질문을 평가하고 있어요.',
    '질문이 문서 내용에 맞는지, 답을 판단할 근거가 충분한지 확인해요.',
  ],
  FINALIZING: ['분석을 마무리하고 있어요.', '검토를 통과한 질문과 보기, 근거를 정리하고 있어요.'],
};

export function getVisibleAnalysisPhase(review) {
  const phase = review?.analysisPhase;
  return review?.currentStep === 'ANALYZING' &&
    typeof phase === 'string' &&
    Object.hasOwn(analysisPhaseCopy, phase)
    ? phase
    : null;
}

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
    awaitingFirstFailure: pendingReviewWrite(scope, 'analysis-awaiting-first-failure', id),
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

export function hasConfirmedAnalysisFailure(review) {
  return (
    review?.status === 'IN_PROGRESS' &&
    review.currentStep === 'DOC_UPLOAD' &&
    review.analysisStatus === 'FAILED'
  );
}

export function isDefiniteAnalysisFailure(error) {
  return ['AI_CALL_FAILED', 'INTERNAL_ERROR', 'REQUIRED_DOCUMENT_MISSING'].includes(error?.code);
}

function clearPendingAnalysis(markers) {
  markers.awaitingFirstFailure.clear();
  markers.pending.clear();
}

export async function readAnalysisReview(api, { reviewId, signal }, markers) {
  const wasPending = markers.pending.isPending();
  const review = await api.getReview({ reviewId, signal });
  signal?.throwIfAborted();
  if (review?.reviewId !== Number(reviewId) || typeof review.currentStep !== 'string') {
    throw new Error('요청한 검수의 상태를 확인하지 못했어요.');
  }
  if (wasPending && markers.pending.isPending()) {
    if (review.currentStep === 'ANALYZING') {
      markers.accepted.mark();
      clearPendingAnalysis(markers);
    } else if (
      canOpenQuestions(review) ||
      (markers.awaitingFirstFailure.isPending() && hasConfirmedAnalysisFailure(review))
    ) {
      clearPendingAnalysis(markers);
    }
  }
  return review;
}

export async function submitAnalysis(api, reviewId, markers) {
  const statusOnly = markers.pending.isPending();
  let latest;
  try {
    latest = await readAnalysisReview(api, { reviewId }, markers);
  } catch (error) {
    return { kind: 'lookup-error', code: error?.code };
  }
  if (
    statusOnly ||
    markers.pending.isPending() ||
    latest.currentStep !== 'DOC_UPLOAD' ||
    latest.status !== 'IN_PROGRESS'
  ) {
    return { kind: 'state', review: latest };
  }

  markers.failed.clear();
  markers.accepted.clear();
  // A FAILED status already present before submission cannot identify the new attempt.
  markers.awaitingFirstFailure.clear();
  if (!hasConfirmedAnalysisFailure(latest)) markers.awaitingFirstFailure.mark();
  markers.pending.mark();
  try {
    const review = await api.start({ reviewId });
    clearPendingAnalysis(markers);
    markers.accepted.mark();
    return { kind: 'state', review };
  } catch (error) {
    if (isDefiniteAnalysisFailure(error)) {
      clearPendingAnalysis(markers);
      markers.failed.mark();
      return { kind: 'failed', code: error.code };
    }
    return { kind: 'unconfirmed', code: error?.code };
  }
}
