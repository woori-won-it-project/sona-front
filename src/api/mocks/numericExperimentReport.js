import { mockPersonaById } from './personaCatalog';
import { getNumericReview } from './numericReview';

const optionKeys = ['A', 'B', 'C'];
const percent = (count, total) => (total ? Math.round((1000 * count) / total) / 10 : 0);

export function numericReportVersions(reviewId) {
  return Object.values(getNumericReview(reviewId).runs)
    .filter((run) => run.status === 'COMPLETED')
    .map((run) => ({
      reviewId,
      experimentId: run.version,
      roundNumber: run.version,
      status: run.status,
    }));
}

export function getNumericExperimentReport({ reviewId, experimentId }) {
  const run = getNumericReview(reviewId).runs[experimentId];
  if (!run || run.status !== 'COMPLETED') throw { code: 'REPORT_NOT_READY' };

  const byPersona = Map.groupBy(run.result.records, (row) => row.personaId);
  const byQuestion = Map.groupBy(run.result.records, (row) => row.questionId);
  const snapshots = new Map(run.questions.map((question) => [question.questionId, question]));
  const personas = run.personaIds.map((personaId) => {
    const profile = mockPersonaById.get(personaId);
    const rows = (byPersona.get(personaId) ?? []).filter((row) => row.status === 'SCORED');
    const correctCount = rows.filter((row) => row.grade === 'CORRECT').length;
    return {
      ...profile,
      reviewPersonaId: personaId,
      sex: profile.gender,
      ageGroup: profile.age < 40 ? 'TWENTIES' : profile.age < 60 ? 'FORTIES' : 'SIXTIES',
      score: percent(correctCount, rows.length),
      correctCount,
      criticalCount: rows.filter((row) => row.grade === 'CRITICAL_INCORRECT').length,
      answers: rows.map((row) => ({
        questionId: row.questionId,
        selectedOption:
          optionKeys[snapshots.get(row.questionId).options.findIndex((o) => o.id === row.optionId)],
        selectedOptionText: row.selectedOptionLabel,
        gradingResult: row.grade === 'CORRECT' ? 'CORRECT' : 'INCORRECT',
        critical: row.grade === 'CRITICAL_INCORRECT',
        reason: row.reasoning,
        cause: 'UNKNOWN',
      })),
    };
  });
  const questions = run.questions.map((item, index) => {
    const rows = (byQuestion.get(item.questionId) ?? []).filter((row) => row.status === 'SCORED');
    const correctCount = rows.filter((row) => row.grade === 'CORRECT').length;
    const criticalCount = rows.filter((row) => row.grade === 'CRITICAL_INCORRECT').length;
    const wrongCount = rows.length - correctCount - criticalCount;
    const accuracy = percent(correctCount, rows.length);
    const accuracyByLiteracy = Object.fromEntries(
      [...Map.groupBy(rows, (row) => mockPersonaById.get(row.personaId).financialLiteracy)].map(
        ([key, group]) => [
          key,
          percent(group.filter((row) => row.grade === 'CORRECT').length, group.length),
        ],
      ),
    );
    return {
      questionId: item.questionId,
      number: index + 1,
      questionText: item.questionText,
      correctAnswer: item.options.find((option) => option.id === item.correctOptionId).label,
      referenceReason: item.evidence,
      level: accuracy < 50 ? 'RISK' : accuracy < 80 ? 'CAUTION' : 'GOOD',
      accuracy,
      correctCount,
      wrongCount,
      criticalCount,
      undeterminedCount: 0,
      options: item.options.map((option, i) => ({
        key: optionKeys[i],
        text: option.label,
        correct: option.grade === 'CORRECT',
        critical: option.grade === 'CRITICAL_INCORRECT',
        count: rows.filter((row) => row.optionId === option.id).length,
      })),
      accuracyByLiteracy,
      causes: { unknown: wrongCount + criticalCount },
      evidence: { text: item.evidence, readCount: null },
    };
  });
  return {
    reviewId,
    experimentId,
    roundNumber: run.version,
    hasReadingTrace: false,
    summary: {
      personaCount: personas.length,
      questionCount: questions.length,
      averageScore: percent(run.result.counts.CORRECT, run.result.scored),
      riskyQuestionCount: questions.filter((question) => question.level === 'RISK').length,
      overconfidentPersonaCount: personas.filter((persona) => persona.criticalCount > 0).length,
    },
    questions,
    personas,
  };
}
