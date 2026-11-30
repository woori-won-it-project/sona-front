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

export function resumePath({ status, currentStep, reviewId }) {
  if (status !== 'IN_PROGRESS' || !Number.isSafeInteger(reviewId) || reviewId < 1) return null;
  if (currentStep === 'DOC_UPLOAD') return '/documents/' + reviewId;
  if (currentStep === 'ANALYZING') return '/analysis/' + reviewId;
  if (currentStep === 'QUESTION_SELECT') return '/questions/' + reviewId;
  if (currentStep === 'ANSWER_APPROVE') return '/approval/' + reviewId;
  if (currentStep === 'PERSONA_SELECT') return '/personas/' + reviewId;
  return null;
}
