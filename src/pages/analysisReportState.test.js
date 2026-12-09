import { describe, expect, it } from 'vitest';
import { createMockAnalysisReportApi } from '../api/mocks/analysisReport';
import { createMockPersonaExperimentApi } from '../api/mocks/personaExperiment';
import {
  comparisonNextSteps,
  comparisonReportVersions,
  formatReportPercentage,
  percentage,
  readReportModel,
  reportComparisonRoute,
  reportListRoute,
  reportRoute,
  revisedDocumentRoute,
  validateQuestionAnalysis,
} from './analysisReportState';

const scope = { reviewId: '201', experimentId: '1' };

it('offers other versions from the same review and keeps the report context', () => {
  const versions = [
    { ...scope, roundNumber: 1 },
    { ...scope, experimentId: '2', roundNumber: 2 },
    { ...scope, experimentId: '3', roundNumber: 3 },
    { reviewId: '202', experimentId: '4', roundNumber: 1 },
  ];
  expect(comparisonReportVersions({ ...scope, roundNumber: 1, versions })).toEqual([
    versions[2],
    versions[1],
  ]);
  expect(
    comparisonReportVersions({ ...scope, experimentId: '2', roundNumber: 2, versions }),
  ).toEqual([versions[2], versions[0]]);
  const route = reportComparisonRoute({
    ...scope,
    experimentId: '2',
    baselineExperimentId: '1',
    search: 'mock=1&scenario=versions&homeScenario=recheck&view=report&targetExperimentId=999',
  });
  expect(route).toBe(
    '/reviews/201/experiments/compare?mock=1&scenario=versions&homeScenario=recheck&from=12&baselineExperimentId=1&targetExperimentId=2',
  );
});
it('keeps the selected experiment and read-only context on the upload round trip', () => {
  const input = {
    reviewId: '201',
    experimentId: '2',
    search:
      'mock=1&scenario=versions&personaSource=1&homeScenario=recheck&from=12&documentVersion=99',
  };
  const upload = revisedDocumentRoute(input);
  const context = 'mock=1&scenario=versions&personaSource=1&homeScenario=recheck&from=12';
  expect(upload).toBe('/reviews/201/experiments/2/upload?' + context);
  expect(reportRoute({ ...input, search: upload.split('?')[1] })).toBe(
    '/reviews/201/experiments/2/report?' + context,
  );
});

async function fixture(scenario) {
  const api = createMockAnalysisReportApi({ scenario });
  const report = await api.getReport(scope);
  const rows = await api.getResponses(scope);
  return { api, report, rows, model: readReportModel(report, rows) };
}

describe('08 historical report aggregation', () => {
  it('matches the supplied 9-response example and all three question distributions', async () => {
    const { api, model } = await fixture();
    expect(model.valid).toBe(true);
    expect(model.summary).toMatchObject({
      questionCount: 3,
      personaCount: 3,
      totalResponses: 9,
      correctCount: 6,
      incorrectCount: 1,
      undeterminedCount: 2,
    });
    expect(model.riskRate).toBe(33);
    expect(
      model.questions
        .filter((question) => question.revisionRequired)
        .map((question) => question.questionId),
    ).toEqual([3]);
    expect([6, 1, 2].map((count) => percentage(count, 9))).toEqual([67, 11, 22]);
    const expected = [
      [2, 1, 0],
      [3, 0, 0],
      [1, 0, 2],
    ];
    for (const [index, question] of model.questions.entries()) {
      const stats = model.byQuestion.get(String(question.questionId));
      expect([stats.correctCount, stats.incorrectCount, stats.undeterminedCount]).toEqual(
        expected[index],
      );
      expect(
        validateQuestionAnalysis(
          await api.getQuestion({ ...scope, questionId: question.questionId }),
          question,
          stats,
        ),
      ).toBe(true);
    }
    expect([...model.byQuestion.values()].reduce((n, stats) => n + stats.totalCount, 0)).toBe(9);
  });
  it('uses a zero-safe integer percentage without changing response counts', async () => {
    expect(formatReportPercentage(1, 243)).toBe('0.4');
    expect(formatReportPercentage(0, 0)).toBe('0.0');
    expect(percentage(0, 0)).toBe(0);
    expect(percentage(1, 3)).toBe(33);
    expect((await fixture('empty')).model).toMatchObject({ valid: true, empty: true, riskRate: 0 });
  });
  it.each(['mismatch', 'duplicate', 'generation-failed'])(
    'blocks a final report for %s data',
    async (scenario) => {
      expect((await fixture(scenario)).model.valid).toBe(false);
    },
  );
  it('does not coerce an unknown grade or missing answer into undetermined', async () => {
    const { report, rows } = await fixture();
    rows[0].responses[0].gradingResult = 'ERROR';
    expect(readReportModel(report, rows).valid).toBe(false);
    rows[0].responses[0].gradingResult = 'UNDETERMINED';
    rows[0].responses[0].selectedAnswer = null;
    expect(readReportModel(report, rows).valid).toBe(false);
  });
  it.each([{}, [], true, 123, '', '   '].map((selectedAnswer) => ({ selectedAnswer })))(
    'blocks an invalid actual response value: $selectedAnswer',
    async ({ selectedAnswer }) => {
      const { report, rows } = await fixture();
      rows[0].responses[0].selectedAnswer = selectedAnswer;
      expect(readReportModel(report, rows).valid).toBe(false);
    },
  );
  it('treats a malformed question-analysis row as inconsistent data', async () => {
    const { api, model } = await fixture();
    const detail = await api.getQuestion({ ...scope, questionId: '1' });
    detail.personaResponses[0] = null;
    expect(validateQuestionAnalysis(detail, model.questions[0], model.byQuestion.get('1'))).toBe(
      false,
    );
  });
  it('preserves a non-empty actual answer graded undetermined', async () => {
    const { report, rows } = await fixture();
    rows[0].responses[2].selectedAnswer = '조건을 알 수 없어 확실하지 않습니다.';
    expect(readReportModel(report, rows).byQuestion.get('3').responses[0].selectedAnswer).toBe(
      '조건을 알 수 없어 확실하지 않습니다.',
    );
  });
  it('does not join persona responses by a potentially duplicated name', async () => {
    const { api, model } = await fixture();
    const detail = await api.getQuestion({ ...scope, questionId: '1' });
    detail.personaResponses[0].selectedAnswer = 'NO';
    expect(validateQuestionAnalysis(detail, model.questions[0], model.byQuestion.get('1'))).toBe(
      false,
    );
  });
  it('handles 12 questions and 18 personas with one consistent matrix', async () => {
    const { model } = await fixture('many');
    expect(model.valid).toBe(true);
    expect(model.expected).toBe(216);
    expect(model.actual.totalResponses).toBe(216);
  });
  it('keeps versions and independent documents immutable', async () => {
    const api = createMockAnalysisReportApi({ scenario: 'versions' });
    const original = await api.getReport(scope);
    const second = await api.getReport({ ...scope, experimentId: '2' });
    expect(second.summary.correctCount).toBe(9);
    expect(original.summary.correctCount).toBe(6);
    original.questionSummaries[0].referenceAnswer = 'YES';
    expect((await api.getReport(scope)).questionSummaries[0].referenceAnswer).toBe('NO');
    expect((await api.getReport({ ...scope, reviewId: '202' })).reviewId).toBe('202');
  });
  it('keeps experiment, question, mock context and origin in read-only routes', () => {
    expect(
      reportRoute({
        ...scope,
        questionId: '3',
        search: '?mock=1&scenario=versions&from=responses&start=1',
      }),
    ).toBe('/reviews/201/experiments/1/report/questions/3?mock=1&scenario=versions&from=responses');
    expect(reportRoute({ ...scope, experimentId: '2', view: 'questions' })).toContain(
      '/experiments/2/report/questions',
    );
  });
  it('reads the actual mock 07 selection and approved answer snapshot without regenerating it', async () => {
    const scenario = 'report-snapshot-unit';
    const api = createMockPersonaExperimentApi(scenario, { now: () => 0 });
    const conditions = {
      selection: { age: ['30대'], gender: ['여'], literacy: ['중간'] },
      questions: [
        {
          questionId: 901,
          questionText: '사용자가 직접 작성하고 승인한 질문',
          referenceAnswer: 'YES',
        },
      ],
      originalDocuments: [{ documentId: 501 }],
      revisedDocuments: [],
    };
    await api.startExperiment({ reviewId: '29001', conditions });
    conditions.questions[0].referenceAnswer = 'NO';
    const reportApi = createMockAnalysisReportApi({
      personaSource: true,
      personaScenario: scenario,
    });
    const result = await reportApi.getReport({ reviewId: '29001', experimentId: '701' });
    expect(result.questionSummaries[0]).toMatchObject({ questionId: 901, referenceAnswer: 'YES' });
    expect(result.summary).toMatchObject({ questionCount: 1, personaCount: 1, totalResponses: 1 });
  });
  it('does not crash on malformed server rows', async () => {
    const { report, rows } = await fixture();
    expect(readReportModel({ ...report, questionSummaries: [null] }, rows).valid).toBe(false);
    expect(readReportModel(report, [null]).valid).toBe(false);
  });
  it.each(['referenceAnswer', 'characteristics', 'gradingReason'])(
    'rejects a non-text display field: %s',
    async (field) => {
      const { report, rows } = await fixture();
      const target =
        field === 'referenceAnswer'
          ? report.questionSummaries[0]
          : field === 'characteristics'
            ? rows[0]
            : rows[0].responses[0];
      target[field] = { invalid: true };
      expect(readReportModel(report, rows).valid).toBe(false);
    },
  );
  it('does not reconstruct lost custom snapshots from current question fixtures', async () => {
    const stored = {
      experimentId: 701,
      customConditions: true,
      startedAt: 0,
      attempt: 1,
      selection: { age: ['30대'], gender: ['여'], literacy: ['중간'] },
      questionIds: [901],
      documentIds: [999],
    };
    const api = createMockPersonaExperimentApi('lost-historical-snapshot-unit', {
      storage: { getItem: () => JSON.stringify(stored) },
      now: () => 7800,
    });
    await expect(
      api.getExperiment({ reviewId: '29099', experimentId: 701 }),
    ).resolves.toMatchObject({ status: 'COMPLETED', totalResponses: 1, conditions: null });
  });
});

describe('reportListRoute', () => {
  it('리포트 상세의 탭·필터·버전 파라미터를 버리고 목록으로 보낸다', () => {
    expect(reportListRoute({ search: 'from=08&seg=age&scenario=numeric' })).toBe('/reports');
    expect(reportListRoute()).toBe('/reports');
  });

  it('mock 확인 중이면 mock과 홈 시나리오만 유지한다', () => {
    expect(
      reportListRoute({ mock: true, search: 'mock=1&homeScenario=replace&scenario=numeric' }),
    ).toBe('/reports?mock=1&homeScenario=replace');
    expect(reportListRoute({ mock: true, search: 'mock=1' })).toBe('/reports?mock=1');
  });
});

describe('comparisonNextSteps (이슈 #285)', () => {
  it('기준 실험의 수정 제안 화면과 그 실험 기준 수정본 등록 화면으로 보낸다', () => {
    expect(
      comparisonNextSteps({
        reviewId: '31',
        baselineExperimentId: '7',
        baselineRound: 1,
        search: 'mock=1&baselineExperimentId=7&targetExperimentId=9',
      }),
    ).toEqual({
      revisionPath: '/reviews/31/experiments/7/revision?mock=1&from=08',
      uploadPath: '/reviews/31/experiments/7/upload?mock=1',
    });
    expect(
      comparisonNextSteps({
        reviewId: '31',
        baselineExperimentId: '9',
        baselineRound: 2,
        search: '',
      }).revisionPath,
    ).toBe('/reviews/31/experiments/9/revision?from=12');
  });
});
