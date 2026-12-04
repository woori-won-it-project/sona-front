import { hasConfirmedAnalysisFailure } from './analysisProgressState';

import { kstParts } from '@/utils/serverTime';

const stages = {
  DOC_UPLOAD: '문서 등록',
  ANALYZING: '분석 진행',
  QUESTION_SELECT: '검증 질문 선택',
  ANSWER_APPROVE: '검증 문항 승인',
  PERSONA_SELECT: '페르소나 선택',
  EXPERIMENT: '실험 진행',
  REPORT: '분석 리포트',
  REVISION: '문서 수정',
  REUPLOAD: '수정 문서 등록',
};

// 첫 리포트까지의 단계. 진행 중 카드의 진행률은 지금 단계가 몇 번째인지로 계산한다 (서버 목록에는 진행률이 없다)
const progressSteps = [
  'DOC_UPLOAD',
  'ANALYZING',
  'QUESTION_SELECT',
  'ANSWER_APPROVE',
  'PERSONA_SELECT',
  'EXPERIMENT',
  'REPORT',
];

/** 지금 단계까지의 진행률(%). 리포트 이후(수정·수정본 등록)는 100, 모르는 단계는 null */
export function stepProgress(step) {
  if (['REPORT', 'REVISION', 'REUPLOAD'].includes(step)) return 100;
  const index = progressSteps.indexOf(step);
  return index < 0 ? null : Math.round(((index + 1) / progressSteps.length) * 100);
}

/** 실험을 마친 검수: 검수 완료이거나, 리포트 이후 단계(수정 제안·수정본 등록)에 있는 검수 */
export function hasReport(review) {
  return (
    review?.status === 'COMPLETED' ||
    ['REPORT', 'REVISION', 'REUPLOAD'].includes(review?.currentStep)
  );
}

export function stageLabel(step) {
  return Object.hasOwn(stages, step) ? stages[step] : '단계 확인 필요';
}

export function reviewHomeRoute(mock, search = '') {
  if (!mock) return '/reviews';
  const query = new URLSearchParams({ mock: '1' });
  const homeScenario = new URLSearchParams(search).get('homeScenario');
  if (homeScenario) query.set('scenario', homeScenario);
  return '/reviews?' + query;
}

export function canDeleteReview(review) {
  return (
    review.status === 'IN_PROGRESS' &&
    Object.hasOwn(stages, review.currentStep) &&
    !['ANALYZING', 'EXPERIMENT'].includes(review.currentStep)
  );
}

export function resumePath(review) {
  const { status, currentStep, reviewId } = review;
  if (status !== 'IN_PROGRESS' || !Number.isSafeInteger(reviewId) || reviewId < 1) return null;
  if (currentStep === 'DOC_UPLOAD') {
    return (hasConfirmedAnalysisFailure(review) ? '/analysis/' : '/documents/') + reviewId;
  }
  if (currentStep === 'ANALYZING') return '/analysis/' + reviewId;
  if (currentStep === 'QUESTION_SELECT') return '/questions/' + reviewId;
  if (currentStep === 'ANSWER_APPROVE') return '/approval/' + reviewId;
  if (currentStep === 'PERSONA_SELECT') return '/personas/' + reviewId;
  // 실험 이후 단계는 이 검수의 최신 리포트로 (그 화면에서 수정 제안·수정본 등록으로 이어진다)
  if (['REPORT', 'REVISION', 'REUPLOAD'].includes(currentStep))
    return '/reviews/' + reviewId + '/report';
  return null;
}

/** 같은 상품을 여러 번 검수해도 구분되게: "검수 #12 · V2 · 12월 2일 18:05" */
export function reviewMeta({ reviewId, latestVersion, updatedAt }) {
  const parts = [`검수 #${reviewId}`];
  if (latestVersion > 1) parts.push(`V${latestVersion}`);
  else if (latestVersion === 1) parts.push('V1');
  // 서버 시각은 한국 시간으로 보여 준다 (시간대가 없으면 적힌 그대로)
  const time = kstParts(updatedAt);
  if (time) parts.push(`${Number(time.month)}월 ${Number(time.day)}일 ${time.hour}:${time.minute}`);
  return parts.join(' · ');
}
