import { buildMockExperimentReport } from '@/api/mocks/experimentReport';
import { ageLabel, literacyLabel, householdLabel } from '@/pages/experimentReportState';
import { aggregateRows, createExperiment } from '../showcaseModel';

// Read the same immutable 81-person development panel as the wireframe report.
export function panelExample(item) {
  const source = buildMockExperimentReport({ reviewId: '201', experimentId: '1' });
  const questions = source.questions.map((q) => ({
    id: q.questionId,
    title: q.questionText,
    topic: q.title,
    answer: q.correctAnswer,
    evidence: q.evidence.text,
    source: '개발용 가상 패널',
  }));
  const people = source.personas.map((p) => ({
    id: String(p.reviewPersonaId),
    name: p.name,
    age: ageLabel(p.ageGroup),
    gender: p.sex === '남자' ? '남' : '여',
    literacy: literacyLabel(p.financialLiteracy),
    household: householdLabel(p.household),
    occupation: p.occupation,
    memo: p.memo.text,
  }));
  const rows = source.personas.flatMap((p) =>
    p.answers.map((a) => ({
      id: `${a.questionId}-${p.reviewPersonaId}`,
      questionId: a.questionId,
      personaId: String(p.reviewPersonaId),
      personaName: p.name,
      ...Object.fromEntries(
        ['age', 'gender', 'literacy'].map((key) => [
          key,
          people.find((person) => person.id === String(p.reviewPersonaId))[key],
        ]),
      ),
      grade: a.gradingResult === 'CORRECT' ? 'correct' : 'incorrect',
      critical: a.critical,
      answer: a.selectedOptionText,
      reason: a.reason,
      gradingReason:
        a.gradingResult === 'CORRECT'
          ? '승인한 기준답안과 일치합니다.'
          : a.critical
            ? '보장을 실제보다 크게 이해한 치명적 오답입니다.'
            : '승인한 기준답안과 다릅니다.',
    })),
  );
  const approved = Object.fromEntries(questions.map((q) => [q.id, q.answer]));
  const result = { ...aggregateRows(rows), rows, questions, people, threshold: 50, revised: false };
  return {
    ...item,
    name: 'WON 암보험 · 81명 예시 패널',
    questions,
    selected: questions.map((q) => q.id),
    approved,
    people,
    personas: people.map((p) => p.id),
    result,
    retest: createExperiment(questions, people, approved, true),
    version: 2,
    step: 'retest',
    progress: 100,
  };
}
