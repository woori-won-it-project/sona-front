import { createMockPersonaExperimentApi } from './personaExperiment';

const fixtureQuestions = [
  {
    questionId: 1,
    questionText: '암 진단만으로 암주요치료비를 받을 수 있나요?',
    referenceAnswer: 'NO',
    revisionRequired: false,
  },
  {
    questionId: 2,
    questionText: '면역력 강화 치료는 암 주요치료에서 제외되나요?',
    referenceAnswer: 'YES',
    revisionRequired: false,
  },
  {
    questionId: 3,
    questionText: '전액본인부담 항암방사선치료도 비급여 암 주요치료에 포함되나요?',
    referenceAnswer: 'YES',
    revisionRequired: true,
  },
];
const fixturePersonas = [
  { reviewPersonaId: 1, personaName: '30대 여성', characteristics: '금융 이해도 · 중간' },
  { reviewPersonaId: 2, personaName: '30대 남성', characteristics: '금융 이해도 · 낮음' },
  { reviewPersonaId: 3, personaName: '60대 이상 여성', characteristics: '금융 이해도 · 낮음' },
];
const countGrades = (responses) => ({
  correctCount: responses.filter((r) => r.gradingResult === 'CORRECT').length,
  incorrectCount: responses.filter((r) => r.gradingResult === 'INCORRECT').length,
  undeterminedCount: responses.filter((r) => r.gradingResult === 'UNDETERMINED').length,
});

function makeFixture(scope, questions, personas, roundNumber) {
  const rows = personas.map((p, pi) => ({
    ...p,
    responses: questions.map((q, qi) => {
      const result =
        roundNumber > 1
          ? 'CORRECT'
          : qi % 3 === 0 && pi === 0
            ? 'INCORRECT'
            : qi % 3 === 2 && pi < 2
              ? 'UNDETERMINED'
              : 'CORRECT';
      const selectedAnswer =
        result === 'UNDETERMINED'
          ? '응답 유보'
          : result === 'INCORRECT'
            ? q.referenceAnswer === 'YES'
              ? 'NO'
              : 'YES'
            : q.referenceAnswer;
      return {
        questionId: q.questionId,
        selectedAnswer,
        gradingResult: result,
        responseReason: `테스트 페르소나 ${p.reviewPersonaId}의 문항 ${q.questionId} 응답 설명`,
        gradingReason:
          result === 'CORRECT'
            ? '실험 당시 최종 승인 기준답안에 부합하는 응답이에요.'
            : result === 'INCORRECT'
              ? '암 진단과 주요치료 시행에 따른 지급 조건을 구분하지 못했어요.'
              : '실제 응답을 유보하여 기준답안과의 일치 여부를 판단할 수 없어요.',
      };
    }),
  }));
  const questionSummaries = questions.map((q) => ({
    ...q,
    ...countGrades(rows.flatMap((p) => p.responses.filter((r) => r.questionId === q.questionId))),
    revisionRequired: roundNumber === 1 ? q.revisionRequired : false,
  }));
  const summary = {
    questionCount: questions.length,
    personaCount: personas.length,
    totalResponses: questions.length * personas.length,
    ...countGrades(rows.flatMap((p) => p.responses)),
  };
  return {
    report: {
      ...scope,
      roundNumber,
      productName: '엔젤New독특한암치료보험',
      documentVersion: roundNumber,
      summary,
      questionSummaries,
      experimentConditions: {
        misunderstandingThreshold: 50,
        decisionRule: '문항별 오해 기준선 이상 여부는 저장된 서버 판정을 표시',
        gradingPolicy: '실험 당시 최종 승인 기준답안으로 채점',
      },
    },
    rows,
  };
}

export function createMockAnalysisReportApi({ scenario, personaSource, personaScenario } = {}) {
  let errorShown = false;
  let questionErrorShown = false;
  async function read(scope, signal) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (scenario === 'slow' || scenario === 'versions')
      await new Promise((resolve) =>
        setTimeout(resolve, String(scope.experimentId) === '1' ? 650 : 80),
      );
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (scenario === 'load-error' && !errorShown) {
      errorShown = true;
      throw { code: 'MOCK_NETWORK_ERROR' };
    }
    if (scenario === 'incomplete') throw { code: 'EXPERIMENT_NOT_COMPLETED', status: 409 };
    let questions = fixtureQuestions;
    let personas = fixturePersonas;
    let savedConditions;
    if (personaSource) {
      const status = await createMockPersonaExperimentApi(personaScenario).getExperiment({
        reviewId: scope.reviewId,
        experimentId: Number(scope.experimentId),
      });
      if (status.status !== 'COMPLETED' || status.resultsSaved !== true)
        throw { code: 'EXPERIMENT_NOT_COMPLETED' };
      savedConditions = status.conditions;
      if (!savedConditions) throw { code: 'REPORT_SNAPSHOT_UNAVAILABLE' };
      questions = savedConditions.questions;
      const { age, gender, literacy } = savedConditions.selection;
      personas = age
        .flatMap((a) =>
          gender.flatMap((g) =>
            literacy.map((l) => ({
              personaName: `${a} · ${g}`,
              characteristics: `금융 이해도 · ${l}`,
            })),
          ),
        )
        .map((p, i) => ({ ...p, reviewPersonaId: i + 1 }));
    } else if (
      !['1', ...(scenario === 'versions' ? ['2'] : [])].includes(String(scope.experimentId))
    )
      throw { code: 'EXPERIMENT_NOT_FOUND' };
    if (scenario === 'many') {
      questions = Array.from({ length: 12 }, (_, i) => ({
        ...fixtureQuestions[i % 3],
        questionId: i + 1,
        revisionRequired: null,
        questionText: `긴 질문 ${i + 1} · ${fixtureQuestions[i % 3].questionText.repeat(3)}`,
      }));
      personas = Array.from({ length: 18 }, (_, i) => ({
        ...fixturePersonas[i % 3],
        reviewPersonaId: i + 1,
        personaName: `테스트 참여자 ${i + 1}`,
        characteristics: '연령·성별·금융 이해도는 실험 당시 조건',
      }));
    }
    if (scenario === 'empty') {
      questions = [];
      personas = [];
    }
    const fixture = makeFixture(
      scope,
      questions,
      personas,
      personaSource ? 1 : Number(scope.experimentId),
    );
    if (savedConditions) {
      fixture.report.savedConditions = savedConditions;
      fixture.report.experimentConditions = null;
      fixture.report.productName = null;
      fixture.report.documentVersion = null;
    }
    if (scenario === 'mismatch') fixture.report.summary.correctCount += 1;
    if (scenario === 'duplicate')
      fixture.rows[0].responses.push({ ...fixture.rows[0].responses[0] });
    if (scenario === 'generation-failed')
      fixture.rows[0].responses[0] = {
        questionId: questions[0].questionId,
        generationStatus: 'FAILED',
      };
    return fixture;
  }
  return {
    getVersions(scope) {
      return personaSource
        ? []
        : (scenario === 'versions' ? [1, 2] : [1]).map((n) => ({
            reviewId: scope.reviewId,
            experimentId: String(n),
            roundNumber: n,
          }));
    },
    async getReport(scope, signal) {
      return (await read(scope, signal)).report;
    },
    async getResponses(scope, signal) {
      return (await read(scope, signal)).rows;
    },
    async getQuestion(scope, signal) {
      if (scenario === 'question-error' && !questionErrorShown) {
        questionErrorShown = true;
        throw { code: 'MOCK_NETWORK_ERROR' };
      }
      const { report, rows } = await read(scope, signal);
      const question = report.questionSummaries.find(
        (q) => String(q.questionId) === String(scope.questionId),
      );
      if (!question) throw { code: 'QUESTION_NOT_FOUND' };
      return {
        ...question,
        statistics: {
          totalCount: report.summary.personaCount,
          ...countGrades(
            rows.flatMap((p) =>
              p.responses.filter((r) => String(r.questionId) === String(scope.questionId)),
            ),
          ),
        },
        personaResponses: rows.map((p) => ({
          personaName: p.personaName,
          ...p.responses.find((r) => String(r.questionId) === String(scope.questionId)),
        })),
      };
    },
  };
}
