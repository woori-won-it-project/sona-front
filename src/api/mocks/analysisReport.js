import { createMockPersonaExperimentApi } from './personaExperiment';
import { mockPersonaById } from './personaCatalog';
import { createMockReExperimentApi } from './reExperiment';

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

function makeFixture(scope, questions, personas, roundNumber, mixedResults = roundNumber === 1) {
  const rows = personas.map((p, pi) => ({
    ...p,
    responses: questions.map((q, qi) => {
      const result = !mixedResults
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
    revisionRequired: mixedResults ? q.revisionRequired : false,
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
      productId: `product-${scope.reviewId}`,
      documentFamilyId: `family-${scope.reviewId}`,
      productName: '엔젤New독특한암치료보험',
      documentVersion: roundNumber,
      summary,
      questionSummaries,
      experimentConditions: {
        misunderstandingThreshold: 50,
        decisionRule: '문항별 오해 기준선 이상 여부는 저장된 서버 판정을 표시',
        gradingPolicy: '실험 당시 최종 승인 기준답안으로 채점',
        appliedTerms: '테스트 보험약관 V1 · 암 주요치료비 지급 조건',
      },
    },
    rows,
  };
}

export function createMockAnalysisReportApi({
  scenario,
  personaSource,
  personaScenario,
  storage,
  now,
} = {}) {
  let errorShown = false;
  let questionErrorShown = false;
  const reruns = createMockReExperimentApi(scenario, { storage, now });
  const source = JSON.stringify([
    Boolean(personaSource),
    personaSource ? (personaScenario ?? null) : null,
  ]);
  const toVersion = ({ reviewId, experimentId, roundNumber, productId, documentFamilyId }) => ({
    reviewId,
    experimentId,
    roundNumber,
    productId,
    documentFamilyId,
    status: 'COMPLETED',
  });
  const reportRuns = (reviewId) =>
    reruns.listExperiments(reviewId).filter((run) => run.reportSource === source);
  const getRerun = ({ reviewId, experimentId }) =>
    reportRuns(reviewId).find((run) => run.experimentId === experimentId);

  async function read(scope, signal) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const run = getRerun(scope);
    if (run) {
      if (!run.resultsSaved) throw { code: 'EXPERIMENT_NOT_COMPLETED', status: 409 };
      if (!run.snapshot) throw { code: 'REPORT_SNAPSHOT_UNAVAILABLE' };
      return structuredClone(run.snapshot);
    }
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
    if (scenario === 'version-filter' && String(scope.experimentId) === '2')
      throw { code: 'EXPERIMENT_NOT_COMPLETED', status: 409 };
    let questions = fixtureQuestions;
    let personas = fixturePersonas;
    let savedConditions;
    if (personaSource) {
      const status = await createMockPersonaExperimentApi(personaScenario, {
        storage,
        now,
      }).getExperiment({
        reviewId: scope.reviewId,
        experimentId: Number(scope.experimentId),
      });
      if (status.status !== 'COMPLETED' || status.resultsSaved !== true)
        throw { code: 'EXPERIMENT_NOT_COMPLETED' };
      savedConditions = status.conditions;
      if (!savedConditions) throw { code: 'REPORT_SNAPSHOT_UNAVAILABLE' };
      questions = savedConditions.questions;
      if (savedConditions.personaIds) {
        personas = savedConditions.personaIds.map((personaId) => {
          const persona = mockPersonaById.get(personaId);
          if (!persona) throw { code: 'REPORT_SNAPSHOT_UNAVAILABLE' };
          return {
            reviewPersonaId: personaId,
            personaName: persona.name,
            characteristics: `${persona.age}세 · ${{ LOW: '낮음', MEDIUM: '보통', HIGH: '높음' }[persona.financialLiteracy]} · ${{ SINGLE: '1인 가구', WITH_CHILDREN: '자녀 있는 가구', FAMILY: '기타 가구' }[persona.household] ?? ''}`,
          };
        });
      } else {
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
      }
    } else if (
      ![
        '1',
        ...([
          'versions',
          'comparison-error',
          'version-filter',
          'no-prior',
          'retest-risk',
          'question-ids',
        ].includes(scenario)
          ? ['2', '3', '4']
          : []),
      ].includes(String(scope.experimentId))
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
    if (scenario === 'question-ids') {
      questions = fixtureQuestions.map((q, i) => ({ ...q, questionId: [101, 205, 309][i] }));
    }
    const fixture = makeFixture(
      scope,
      questions,
      personas,
      personaSource ? 1 : Number(scope.experimentId),
      Boolean(savedConditions) ||
        scenario === 'retest-risk' ||
        scenario === 'question-ids' ||
        Number(scope.experimentId) === 1,
    );
    if (scenario === 'question-ids') {
      fixture.rows[0].responses[2].selectedAnswer = '조건에 따라 달라 확답하기 어렵습니다.';
      fixture.rows[0].responses[2].gradingReason =
        '테스트 응답은 조건에 따라 달라진다고 답했으며, 기준답안과의 일치 여부를 확정할 수 없어요.';
    }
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
  function listVersions(scope) {
    const versions = personaSource
      ? []
      : (['versions', 'comparison-error', 'version-filter', 'retest-risk', 'question-ids'].includes(
          scenario,
        )
          ? [1, 2, 3, 4]
          : scenario === 'no-prior'
            ? getRerun(scope)
              ? []
              : [Number(scope.experimentId)]
            : [1]
        ).map((n) => ({
          reviewId: scope.reviewId,
          productId: `product-${scope.reviewId}`,
          documentFamilyId: `family-${scope.reviewId}`,
          experimentId: String(n),
          roundNumber: n,
          status: 'COMPLETED',
        }));
    if (scenario === 'version-filter') {
      versions[1].status = 'RUNNING';
      versions.push(
        { ...versions[0], experimentId: '91', productId: 'other-product' },
        { ...versions[0], experimentId: '92', documentFamilyId: 'other-family' },
        { ...versions[0], experimentId: '93', reviewId: '999' },
        { ...versions[0] },
      );
    }
    for (const { resultsSaved, snapshot } of reportRuns(scope.reviewId)) {
      if (!resultsSaved || !snapshot) continue;
      if (
        (personaSource || scenario === 'no-prior') &&
        !versions.some((v) => v.experimentId === snapshot.parentVersion.experimentId)
      ) {
        versions.push(snapshot.parentVersion);
      }
      versions.push(toVersion(snapshot.report));
    }
    return versions;
  }

  return {
    getRerun,
    async prepareRerun(scope, parentExperimentId) {
      const parent = await read({ reviewId: scope.reviewId, experimentId: parentExperimentId });
      const roundNumber =
        Math.max(
          parent.report.roundNumber,
          ...listVersions({ ...scope, experimentId: parentExperimentId })
            .filter(
              (version) =>
                version.reviewId === parent.report.reviewId &&
                version.productId === parent.report.productId &&
                version.documentFamilyId === parent.report.documentFamilyId,
            )
            .map(({ roundNumber }) => roundNumber),
          ...reportRuns(scope.reviewId).map(({ snapshot }) => snapshot?.report.roundNumber ?? 0),
        ) + 1;
      const fixture = makeFixture(
        { reviewId: scope.reviewId, experimentId: scope.experimentId },
        parent.report.questionSummaries,
        parent.rows.map(({ reviewPersonaId, personaName, characteristics }) => ({
          reviewPersonaId,
          personaName,
          characteristics,
        })),
        roundNumber,
        false,
      );
      return {
        ...fixture,
        report: {
          ...parent.report,
          ...fixture.report,
          productName: parent.report.productName,
          productId: parent.report.productId,
          documentFamilyId: parent.report.documentFamilyId,
          experimentConditions: parent.report.experimentConditions,
          documentVersion: Number(scope.documentVersion),
          parentExperimentId,
        },
        source,
        memoryOnly: Boolean(personaSource),
        parentVersion: toVersion(parent.report),
      };
    },
    getVersions(scope) {
      if (scenario === 'comparison-error') throw { code: 'MOCK_NETWORK_ERROR' };
      return listVersions(scope);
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
