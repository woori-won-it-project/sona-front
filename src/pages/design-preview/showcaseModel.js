import {
  validationErrors,
  validateQuestion as validateNumericQuestion,
} from '@/utils/questionValidation';
import { duplicateQuestionIssue } from '@/utils/questionText';

export const personaOptions = {
  ages: ['20대', '30대', '40대', '50대', '60대 이상'],
  genders: ['남', '여'],
  literacy: ['낮음', '중간', '높음'],
};
export const defaultConditions = {
  ages: ['20대', '40대', '60대 이상'],
  genders: ['여'],
  literacy: ['낮음'],
};
export function makePersonas(conditions) {
  return conditions.ages.flatMap((age) =>
    conditions.genders.flatMap((gender) =>
      conditions.literacy.map((literacy) => ({
        id: `${age}-${gender}-${literacy}`,
        name: `${age} ${gender} · 이해도 ${literacy}`,
        age,
        gender,
        literacy,
      })),
    ),
  );
}
export function aggregateRows(rows) {
  const total = rows.length;
  const count = (type) => rows.filter((row) => row.grade === type).length;
  const incorrect = count('incorrect'),
    uncertain = count('uncertain');
  return {
    total,
    correct: count('correct'),
    incorrect,
    uncertain,
    rate: total ? Math.round(((incorrect + uncertain) / total) * 100) : 0,
  };
}
export function createExperiment(questions, people, approved, revised = false, threshold = 50) {
  const snapshot = questions.map((question) => ({
    ...question,
    answer: approved[question.id] || question.answer || 'NO',
  }));
  const rows = snapshot.flatMap((question, qi) =>
    people.map((person, pi) => {
      const grade = revised
        ? 'correct'
        : qi % 3 === 2 && pi % 3 !== 0
          ? 'uncertain'
          : qi % 3 === 0 && pi % 3 === 1
            ? 'incorrect'
            : 'correct';
      return {
        id: `${question.id}-${person.id}`,
        questionId: question.id,
        personaId: person.id,
        personaName: person.name,
        age: person.age,
        gender: person.gender || '여',
        literacy: person.literacy,
        grade,
        answer:
          grade === 'uncertain'
            ? '판단 불가'
            : grade === 'correct'
              ? question.answer
              : question.answer === 'YES'
                ? 'NO'
                : 'YES',
        reason:
          grade === 'uncertain'
            ? '예시: 설명만으로는 적용 조건을 확신하기 어렵습니다.'
            : grade === 'incorrect'
              ? '예시: 보장 조건의 예외를 놓쳐 기준답안과 다르게 이해했습니다.'
              : '예시: 문서의 보장 조건을 기준답안과 동일하게 이해했습니다.',
        gradingReason:
          grade === 'correct'
            ? '승인한 기준답안과 일치합니다.'
            : grade === 'incorrect'
              ? '승인한 기준답안과 다릅니다.'
              : '판단을 유보한 응답입니다.',
      };
    }),
  );
  return {
    ...aggregateRows(rows),
    rows,
    questions: snapshot,
    people: structuredClone(people),
    threshold,
    revised,
  };
}
// The isolated showcase still uses YES/NO answers; production keeps numeric validation.
function validateShowcaseQuestion(value, questions, questionId) {
  const result = validateNumericQuestion(value, questions, questionId);
  if (result.status !== 'BLOCK') return { status: 'BLOCK', reason: 'format' };
  if (result.reason === 'binary') return { status: 'PASS' };
  if (
    result.reason === 'format' &&
    /(?:입니까|인가요|나요|니까|죠|돼요)[?？.!\s]*$/u.test(value) &&
    !/(?:어떻게|무엇|왜|언제|어디|어느|누구|얼마|며칠|몇)/u.test(value)
  )
    return { status: 'PASS' };
  return result;
}

export function validateQuestion(text, questions, editingId) {
  const value = text.trim();
  const rows = questions.map((q) => ({ id: q.id, text: q.title }));
  const duplicate = duplicateQuestionIssue(rows, value, editingId);
  if (duplicate?.reason === 'duplicate') return validationErrors.duplicate;
  const result = validateShowcaseQuestion(value, rows, editingId);
  return result.status === 'BLOCK' ? validationErrors[result.reason] || validationErrors.input : '';
}
export function validatePdf(files, existing) {
  if (!files.length) return '';
  if (files.length !== 1) return '파일은 한 개씩 선택해 주세요.';
  const file = files[0];
  if (!file.name.toLowerCase().endsWith('.pdf')) return 'PDF 파일만 등록할 수 있습니다.';
  if (file.size > 20 * 1024 * 1024) return '20MB 이하의 파일을 선택해 주세요.';
  if (existing?.name === file.name && existing?.size === file.size)
    return '같은 파일을 중복 등록할 수 없습니다.';
  return '';
}
