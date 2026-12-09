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

export function canDeleteReview(review, status = review?.status) {
  return (
    (status === 'IN_PROGRESS' || status === 'COMPLETED') &&
    review?.status === status &&
    (status === 'COMPLETED'
      ? ['REPORT', 'REVISION', 'REUPLOAD'].includes(review.currentStep)
      : Object.hasOwn(stages, review.currentStep)) &&
    !isRunningStep(review.currentStep) &&
    !review.activeExperiment
  );
}

const positiveId = (value) => Number.isSafeInteger(value) && value > 0;

/**
 * 검수 상세의 진행 중 재실험 화면 경로 (sona-server activeExperiment). 재실험이 아니거나 정보가 모자라면 null.
 * 재실험은 수정본(버전 2 이상) 기준이라 문서 버전이 1 이하면 경로를 만들지 않는다.
 */
export function activeRerunPath({ reviewId, activeExperiment: active } = {}) {
  if (
    active?.experimentType !== 'RERUN' ||
    !positiveId(reviewId) ||
    !positiveId(active.experimentId) ||
    !positiveId(active.parentExperimentId) ||
    !(positiveId(active.documentVersion) && active.documentVersion > 1)
  )
    return null;
  return `/reviews/${reviewId}/experiments/${active.experimentId}/rerun/${active.documentVersion}`;
}

/** 재실험 화면이 받는 인계 정보 (10 수정본 등록 화면이 넘기는 것과 같은 모양). 검수 상세로 만든다 */
export function activeRerunHandoff({ reviewId, activeExperiment: active } = {}) {
  if (!activeRerunPath({ reviewId, activeExperiment: active }) || !positiveId(active.documentId))
    return null;
  return {
    experimentType: 'RERUN',
    reviewId: String(reviewId),
    experimentId: String(active.experimentId),
    documentVersion: String(active.documentVersion),
    documentId: active.documentId,
    parentExperimentId: active.parentExperimentId,
  };
}

/**
 * 재실험 중인 완료 검수 (이슈 #283). 첫 실험이 끝나 COMPLETED 가 된 뒤 재실험을 시작하면 단계만 EXPERIMENT 로 바뀐다.
 * 이 검수는 "이전 검수"에 있어 진행 중 목록·이어하기로는 진행 화면을 찾을 수 없다.
 */
export function rerunInProgress(review) {
  return review?.status === 'COMPLETED' && review?.currentStep === 'EXPERIMENT';
}

/** 검수 홈 카드의 "진행 중": 서버가 뒤에서 작업하고 있는 단계 */
export function isRunningStep(step) {
  return step === 'ANALYZING' || step === 'EXPERIMENT';
}

export function resumePath(review) {
  const { status, currentStep, reviewId } = review ?? {};
  if (status !== 'IN_PROGRESS' || !positiveId(reviewId)) return null;
  if (currentStep === 'DOC_UPLOAD') {
    return (hasConfirmedAnalysisFailure(review) ? '/analysis/' : '/documents/') + reviewId;
  }
  if (currentStep === 'ANALYZING') return '/analysis/' + reviewId;
  if (currentStep === 'QUESTION_SELECT') return '/questions/' + reviewId;
  if (currentStep === 'ANSWER_APPROVE') return '/approval/' + reviewId;
  if (currentStep === 'PERSONA_SELECT') return '/personas/' + reviewId;
  // 실험 중: 재실험이면 재실험 진행 화면, 첫 실험이면 07 화면(진행 중 실험을 검수 상세로 복원한다)
  if (currentStep === 'EXPERIMENT') return activeRerunPath(review) ?? '/personas/' + reviewId;
  // 실험 이후 단계는 이 검수의 최신 리포트로 (그 화면에서 수정 제안·수정본 등록으로 이어진다)
  if (['REPORT', 'REVISION', 'REUPLOAD'].includes(currentStep))
    return '/reviews/' + reviewId + '/report';
  return null;
}

/**
 * 07·11 실험 화면에 들어왔을 때 검수의 지금 단계 화면 (이슈 #210). resumePath 규칙에 더해, 실험이 끝나
 * 검수가 완료(COMPLETED)된 경우도 이 검수의 최신 리포트(방금 끝난 실험)로 보낸다. 단계를 판단할 수 없으면 null
 */
export function reviewStepPath(review) {
  if (!review) return null;
  const path = activeRerunPath(review) ?? resumePath(review);
  if (path) return path;
  return hasReport(review) && positiveId(review.reviewId)
    ? '/reviews/' + review.reviewId + '/report'
    : null;
}

/**
 * 실패한 첫 실험의 "다시 실험하기"가 갈 곳 (이슈 #210). 다시 읽은 검수 상세의 지금 단계로 정한다.
 * 페르소나 선택(07) 단계면 null: 07 화면 안에서 설정 화면으로 돌아간다. 다른 단계면 그 화면 경로
 */
export function restartPath(review) {
  const path = reviewStepPath(review);
  return path === '/personas/' + review?.reviewId ? null : path;
}

/**
 * 같은 상품을 여러 번 검수해도 구분되게: "검수 #12 · V2 · 12월 2일 18:05".
 * V 번호는 리포트와 같은 실험 회차(latestRound)다. 문서 버전은 등록만 하고 실험을 못 한 수정본까지 세어
 * 리포트(V5)와 다르게 V7 처럼 보였다. 회차가 없으면(실험 전) 문서 버전을 쓴다.
 */
export function reviewMeta({ reviewId, latestVersion, latestRound, updatedAt }) {
  const parts = [`검수 #${reviewId}`];
  const version = latestRound ?? latestVersion;
  if (version >= 1) parts.push(`V${version}`);
  // 서버 시각은 한국 시간으로 보여 준다 (시간대가 없으면 적힌 그대로)
  const time = kstParts(updatedAt);
  if (time) parts.push(`${Number(time.month)}월 ${Number(time.day)}일 ${time.hour}:${time.minute}`);
  return parts.join(' · ');
}
