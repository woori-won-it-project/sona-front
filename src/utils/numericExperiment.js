import { normalizeNumericChoice, validateNumericChoices } from './numericChoices';

export const grades = ['CORRECT', 'INCORRECT', 'CRITICAL_INCORRECT'];
export const gradeLabels = {
  CORRECT: '정답',
  INCORRECT: '일반 오답',
  CRITICAL_INCORRECT: '치명적 오답',
};

export function classifyNumericOption(value, answer, direction) {
  if (value === answer) return 'CORRECT';
  if (direction === 'HIGHER_IS_BETTER') return value > answer ? 'CRITICAL_INCORRECT' : 'INCORRECT';
  if (direction === 'LOWER_IS_BETTER') return value < answer ? 'CRITICAL_INCORRECT' : 'INCORRECT';
  return null;
}

export function validateNumericItem(item) {
  if (!item?.answerType || !item.unit) return 'questionUnit';
  if (
    !Array.isArray(item.options) ||
    item.options.length !== 3 ||
    Array.from(item.options).some(
      (option) => !option || typeof option.id !== 'string' || !option.id,
    )
  )
    return 'options';
  if (new Set(item.options.map(({ id }) => id)).size !== 3) return 'optionIds';
  const answer = item.options.find(({ id }) => id === item.correctOptionId);
  const valid = validateNumericChoices(
    item.options.map(({ label }) => label),
    answer?.label,
    { type: item.answerType, unit: item.unit, ...item.numericRange },
  );
  if (valid.status !== 'PASS') return valid.reason;
  if (item.options.some((option) => !grades.includes(option.grade))) return 'grades';
  if (item.options.filter(({ grade }) => grade === 'CORRECT').length !== 1) return 'correctCount';
  if (!['HIGHER_IS_BETTER', 'LOWER_IS_BETTER', 'MANUAL'].includes(item.benefitDirection)) {
    return 'direction';
  }
  return item.options.some((option) => {
    if ((option.id === item.correctOptionId) !== (option.grade === 'CORRECT')) return true;
    if (item.benefitDirection === 'MANUAL') return !option.reason?.trim();
    if (item.confirmedOverride) return false;
    return (
      classifyNumericOption(
        normalizeNumericChoice(option.label).value,
        normalizeNumericChoice(answer.label).value,
        item.benefitDirection,
      ) !== option.grade
    );
  })
    ? 'grades'
    : null;
}

export function classifyNumericChoices(item) {
  const answer = normalizeNumericChoice(
    item.options.find(({ id }) => id === item.correctOptionId)?.label,
  );
  const hasDirection = ['HIGHER_IS_BETTER', 'LOWER_IS_BETTER'].includes(item.benefitDirection);
  return item.options.map((option) => {
    const value = normalizeNumericChoice(option.label);
    const grade =
      hasDirection && answer && value && value.unit === answer.unit
        ? classifyNumericOption(value.value, answer.value, item.benefitDirection)
        : null;
    if (grade === option.grade) return option;
    return {
      ...option,
      grade,
      reason:
        grade === 'CORRECT'
          ? '기준 정답으로 선택한 값이에요.'
          : grade === 'CRITICAL_INCORRECT'
            ? '승인한 기준답안보다 더 유리한 조건을 기대한 응답이에요.'
            : grade === 'INCORRECT'
              ? '승인한 기준답안보다 덜 유리한 조건을 예상한 응답이에요.'
              : null,
    };
  });
}

export function numericApprovalIssue(item) {
  if (!item.evidence?.trim()) return 'evidence';
  if (!['HIGHER_IS_BETTER', 'LOWER_IS_BETTER'].includes(item.benefitDirection)) {
    return 'direction';
  }
  return validateNumericItem({ ...item, confirmedOverride: false });
}

export function personaQuestion(item) {
  return {
    questionId: item.questionId,
    questionText: item.questionText,
    options: item.options.map(({ id, label }) => ({ id, label })),
  };
}

export function gradeNumericResponses(questions, personaIds, responses) {
  const byPair = new Map();
  const systems = [];
  const knownQuestions = new Set(questions.map(({ questionId }) => questionId));
  const knownPersonas = new Set(personaIds);
  for (const response of responses) {
    if (
      !response ||
      !knownQuestions.has(response.questionId) ||
      !knownPersonas.has(response.personaId)
    ) {
      systems.push({ status: 'UNEXPECTED_RESPONSE' });
      continue;
    }
    const key = JSON.stringify([response.personaId, response.questionId]);
    if (byPair.has(key)) byPair.set(key, { status: 'DUPLICATE_RESPONSE' });
    else byPair.set(key, response);
  }
  const invalidQuestions = new Set(
    questions
      .filter((item) => !item.approved || validateNumericItem(item))
      .map(({ questionId }) => questionId),
  );
  const records = personaIds.flatMap((personaId) =>
    questions.map((item) => {
      const key = JSON.stringify([personaId, item.questionId]);
      const response = byPair.get(key);
      const option = item.options?.find(({ id }) => id === response?.optionId);
      const row = { personaId, questionId: item.questionId, questionVersion: item.questionVersion };
      const status = invalidQuestions.has(item.questionId)
        ? 'UNAPPROVED_QUESTION'
        : !response
          ? 'MISSING_RESPONSE'
          : (response.status ?? (option ? null : 'INVALID_OPTION'));
      if (status) return { ...row, status };
      return {
        ...row,
        status: 'SCORED',
        optionId: option.id,
        selectedOptionLabel: option.label,
        grade: option.grade,
        reasoning: response.reasoning,
      };
    }),
  );
  const { counts, scored, incomplete } = numericStats(records);
  return { counts, records, scored, incomplete, systems };
}

export function numericStats(rows) {
  const counts = Object.fromEntries(grades.map((grade) => [grade, 0]));
  const criticalPersonas = new Set();
  for (const row of rows) {
    if (row.status !== 'SCORED' || !Object.hasOwn(counts, row.grade)) continue;
    counts[row.grade]++;
    if (row.grade === 'CRITICAL_INCORRECT') criticalPersonas.add(row.personaId);
  }
  const scored = Object.values(counts).reduce((total, count) => total + count, 0);
  const rates = Object.fromEntries(
    grades.map((grade) => [grade, scored ? (100 * counts[grade]) / scored : 0]),
  );
  return {
    counts,
    rates,
    scored,
    incomplete: rows.length - scored,
    criticalPeople: criticalPersonas.size,
    completion: rows.length ? (100 * scored) / rows.length : 0,
  };
}

export function sameNumericConditions(baseline, rerun) {
  const snapshot = (run) => ({
    personas: [...run.personaIds].sort((a, b) => a - b),
    questions: run.questions
      .map((q) => ({
        id: q.questionId,
        version: q.questionVersion,
        text: q.questionText,
        answer: q.correctOptionId,
        direction: q.benefitDirection,
        unit: q.unit,
        type: q.answerType,
        options: q.options
          .map(({ id, label, grade }) => [id, label, grade])
          .sort((a, b) => a[0].localeCompare(b[0])),
      }))
      .sort((a, b) => a.id - b.id),
  });
  return JSON.stringify(snapshot(baseline)) === JSON.stringify(snapshot(rerun));
}
