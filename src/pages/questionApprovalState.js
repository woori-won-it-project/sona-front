export const answerOptions = [
  { value: 'YES', label: '예' },
  { value: 'NO', label: '아니요' },
];

// 서버 문항은 숫자형 3지선다라 보기 키(A·B·C)가 답이다. 개발 목업은 예/아니요를 쓴다
const optionKeys = ['A', 'B', 'C'];
export const isReferenceAnswer = (answer) =>
  answer === 'YES' || answer === 'NO' || optionKeys.includes(answer);

/** 승인 화면의 답 보기: 서버 문항이면 저장된 보기 3개, 아니면 예/아니요 */
export function approvalAnswerOptions(item) {
  const options = item?.options;
  if (!Array.isArray(options) || options.length === 0) return answerOptions;
  return options.map(({ optionKey, optionText }) => ({
    value: optionKey,
    label: optionKey + '. ' + optionText,
  }));
}

/** 서버 보기 중 정답 표시된 키 (승인 전에는 AI 가 고른 답, 승인 후에는 확정된 답) */
export function correctOptionKey(item) {
  return item?.options?.find(({ correct }) => correct)?.optionKey ?? null;
}
export const approvalTargets = (questions) =>
  questions.filter(({ status }) => status === 'SELECTED' || status === 'APPROVED');
export const canCompleteApproval = (questions) =>
  questions.length > 0 && questions.every(({ status }) => status === 'APPROVED');

export function nextApprovalAction(questions, currentId) {
  const index = questions.findIndex(({ questionId }) => questionId === currentId);
  if (index < 0) return null;
  return questions[index + 1]?.questionId ?? null;
}

export function missingApprovalQuestions(questions, serverIds = []) {
  return questions.filter(
    ({ questionId, status }) => status === 'SELECTED' || serverIds.includes(questionId),
  );
}

export function approvalRoute(reviewId, search = '') {
  const existing = new URLSearchParams(search);
  if (!import.meta.env.DEV || existing.get('mock') !== '1') return '/approval/' + reviewId;
  if (existing.get('scenario') === 'numeric')
    return '/approval/' + reviewId + '?mock=1&scenario=numeric';
  const query = new URLSearchParams({ mock: '1', approvalSource: 'questions' });
  if (existing.get('scenario')) query.set('questionScenario', existing.get('scenario'));
  if (existing.get('homeScenario')) query.set('homeScenario', existing.get('homeScenario'));
  return '/approval/' + reviewId + '?' + query;
}

export function approvalFromPersonaRoute(reviewId, mock, approvalMock, search) {
  const path = '/approval/' + encodeURIComponent(reviewId);
  if (!import.meta.env.DEV || !mock) return path;
  const query = new URLSearchParams({
    mock: '1',
    approvalSource: approvalMock?.source ?? 'persona',
  });
  const approvalScenario = approvalMock?.scenario ?? (approvalMock ? null : search.get('scenario'));
  if (approvalScenario) query.set('approvalScenario', approvalScenario);
  if (approvalMock?.questionScenario) query.set('questionScenario', approvalMock.questionScenario);
  if (search.get('scenario')) query.set('personaScenario', search.get('scenario'));
  if (search.get('homeScenario')) query.set('homeScenario', search.get('homeScenario'));
  return path + '?' + query;
}
