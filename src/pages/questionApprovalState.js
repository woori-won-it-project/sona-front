export const answerOptions = [
  { value: 'YES', label: '예' },
  { value: 'NO', label: '아니요' },
];

export const isReferenceAnswer = (answer) => answer === 'YES' || answer === 'NO';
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
