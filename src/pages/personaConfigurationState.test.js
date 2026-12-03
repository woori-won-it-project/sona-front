import { describe, expect, it, vi } from 'vitest';
import { createMockPersonaExperimentApi } from '@/api/mocks/personaExperiment';
import { createMockAnalysisReportApi } from '@/api/mocks/analysisReport';
import {
  createInitialExperimentConditions,
  hasApprovedSelection,
  personaExperimentApi,
  readApprovedQuestions,
} from '@/api/personaExperiment';
import {
  answerLabels,
  experimentActivity,
  experimentProgress,
  filterPersonas,
  getPersonaPanel,
  readPersonaIds,
  savePersonaIds,
  togglePersonaId,
} from './personaConfigurationState';

function mockStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key),
    setItem: (key, value) => values.set(key, value),
    storedValues: () => [...values.values()],
  };
}

async function initialConditions(api, reviewId) {
  const review = await api.getReview({ reviewId });
  const questions = await api.listQuestions({ reviewId });
  return createInitialExperimentConditions({
    personaIds: Array.from({ length: 30 }, (_, index) => index + 1),
    documents: review.documents,
    questions: await readApprovedQuestions(api, { reviewId, questions }),
  });
}

describe('persona configuration', () => {
  const personas = [
    { personaId: 1, age: 26, financialLiteracy: 'LOW', household: 'SINGLE' },
    { personaId: 2, age: 39, financialLiteracy: 'MEDIUM', household: 'WITH_CHILDREN' },
    { personaId: 3, age: 70, financialLiteracy: 'LOW', household: 'FAMILY' },
    { personaId: 4, ageGroup: 'FORTIES', financialLiteracy: 'HIGH', household: null },
  ];

  it('limits oversized catalog results to 81 unique profiles and retains smaller counts', () => {
    const oversized = Array.from({ length: 360 }, (_, index) => ({ personaId: index + 1 }));
    expect(getPersonaPanel([null, oversized[0], ...oversized])).toEqual(oversized.slice(0, 81));
    expect(getPersonaPanel(personas)).toEqual(personas);
  });

  it('filters by all three axes without substituting values for absent profile fields', () => {
    expect(filterPersonas(personas, {})).toEqual(personas);
    expect(filterPersonas(personas, { financialLiteracy: ['LOW'] })).toEqual([
      personas[0],
      personas[2],
    ]);
    expect(
      filterPersonas(personas, {
        ageGroup: ['TWENTIES_THIRTIES', 'SIXTIES_PLUS'],
        financialLiteracy: ['LOW', 'MEDIUM'],
        household: ['WITH_CHILDREN', 'FAMILY'],
      }),
    ).toEqual([personas[1], personas[2]]);
    expect(
      filterPersonas(personas, { ageGroup: ['FORTIES_FIFTIES'], household: ['FAMILY'] }),
    ).toEqual([]);
  });

  it.each([
    ['TWENTIES_THIRTIES', [20, 29, 30, 39], 'TWENTIES'],
    ['FORTIES_FIFTIES', [40, 49, 50, 59], 'FORTIES'],
    ['SIXTIES_PLUS', [60, 69, 70, 89], 'SIXTIES'],
  ])('groups ages and server fallback values for %s', (group, ages, ageGroup) => {
    const matching = [...ages.map((age) => ({ age })), { ageGroup }];
    const candidates = [
      ...matching,
      ...[19, 20, 39, 40, 59, 60]
        .filter((age) => !ages.includes(age))
        .map((age) => ({ age, ageGroup })),
      {},
    ];
    expect(filterPersonas(candidates, { ageGroup: [group] })).toEqual(matching);
    expect(filterPersonas(candidates, { ageGroup: [] })).toEqual(candidates);
  });

  it('toggles one ID without dropping other selections', () => {
    const existing = new Set([9, 1]);
    expect([...togglePersonaId(existing, 2)]).toEqual([9, 1, 2]);
    expect([...togglePersonaId(existing, 1)]).toEqual([9]);
    expect([...existing]).toEqual([9, 1]);
  });

  it('restores unique catalog IDs per review and omits answers from draft storage', () => {
    const storage = mockStorage();
    savePersonaIds('review-42', new Set([1, 3]), storage);
    expect(readPersonaIds('review-42', storage)).toEqual(new Set([1, 3]));
    expect(readPersonaIds('review-43', storage)).toEqual(new Set());
    expect(storage.storedValues()).toEqual(['[1,3]']);
    storage.setItem('review-42', '[1,1,0,"invalid",2]');
    expect(readPersonaIds('review-42', storage)).toEqual(new Set([1, 2]));
  });
});
describe('approved questions and final answers', () => {
  it('requires a nonempty fully approved selection, excluding unselected drafts', () => {
    const questions = (...statuses) => statuses.map((status) => ({ status }));
    expect(hasApprovedSelection(questions('APPROVED', 'DRAFT', 'APPROVED'))).toBe(true);
    expect(hasApprovedSelection(questions('APPROVED', 'SELECTED', 'DRAFT'))).toBe(false);
    expect(hasApprovedSelection(questions('APPROVED', 'UNKNOWN'))).toBe(false);
    expect(hasApprovedSelection(questions('DRAFT'))).toBe(false);
    expect(hasApprovedSelection([])).toBe(false);
  });

  it('fetches details only for approved items and keeps list order', async () => {
    const request = { reviewId: '42', signal: new AbortController().signal };
    const questions = [
      { questionId: 7, questionText: 'first', status: 'APPROVED' },
      { questionId: 2, questionText: 'draft', status: 'DRAFT' },
      { questionId: 5, questionText: 'second', status: 'APPROVED' },
    ];
    const firstDetail = Promise.withResolvers();
    const getQuestion = vi.fn(({ questionId }) =>
      questionId === 7
        ? firstDetail.promise
        : Promise.resolve({ questionId, status: 'APPROVED', referenceAnswer: 'YES' }),
    );
    const reading = readApprovedQuestions({ getQuestion }, { ...request, questions });
    await vi.waitFor(() => expect(getQuestion).toHaveBeenCalledTimes(2));
    firstDetail.resolve({ questionId: 7, status: 'APPROVED', referenceAnswer: 'NO' });
    expect(
      (await reading).map(({ questionText, referenceAnswer }) => [
        questionText,
        answerLabels[referenceAnswer],
      ]),
    ).toEqual([
      ['first', '아니요'],
      ['second', '예'],
    ]);
    expect(getQuestion.mock.calls.map(([{ questionId }]) => questionId)).toEqual([7, 5]);
  });

  it('rejects the confirm data when a final answer cannot be loaded and allows a read retry', async () => {
    const api = createMockPersonaExperimentApi('answer-error');
    const request = { reviewId: '42' };
    const questions = await api.listQuestions(request);
    await expect(readApprovedQuestions(api, { ...request, questions })).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
    });
    await expect(readApprovedQuestions(api, { ...request, questions })).resolves.toHaveLength(3);
    const getQuestion = vi
      .fn()
      .mockResolvedValue({ status: 'APPROVED', questionId: 1, referenceAnswer: null });
    await expect(
      readApprovedQuestions({ getQuestion }, { ...request, questions: [questions[0]] }),
    ).rejects.toMatchObject({ code: 'APPROVED_ANSWER_UNAVAILABLE' });
  });
});

describe('experiment lifecycle', () => {
  it('uses only the selected catalog IDs in the run and the completed report', async () => {
    let time = 0;
    const storage = mockStorage();
    const now = () => time;
    const reviewId = '946';
    const scenario = 'selected-catalog-report';
    const api = createMockPersonaExperimentApi(scenario, { storage, now });
    const basic = await initialConditions(api, reviewId);
    const conditions = createInitialExperimentConditions({
      personaIds: [7, 4, 7],
      questions: basic.questions,
      documents: [...basic.originalDocuments, ...basic.revisedDocuments],
    });
    await expect(
      api.startExperiment({ reviewId, conditions: { ...conditions, personaIds: [9999] } }),
    ).rejects.toMatchObject({ code: 'MOCK_START_REJECTED' });
    const { experimentId } = await api.startExperiment({ reviewId, conditions });
    time = 7799;
    await expect(api.getExperiment({ reviewId, experimentId })).resolves.toMatchObject({
      status: 'RUNNING',
      resultsSaved: false,
    });
    time = 7800;
    expect((await api.getExperiment({ reviewId, experimentId })).participantCount).toBe(2);
    const reports = createMockAnalysisReportApi({
      personaSource: true,
      personaScenario: scenario,
      storage,
      now,
    });
    const scope = { reviewId, experimentId: String(experimentId) };
    const report = await reports.getReport(scope);
    expect(report.summary).toMatchObject({ questionCount: 3, personaCount: 2, totalResponses: 6 });
    expect(report.savedConditions.questions).toEqual(basic.questions);
    expect(
      (await reports.getResponses(scope)).map(({ reviewPersonaId }) => reviewPersonaId),
    ).toEqual([7, 4]);
    expect(storage.storedValues().join()).not.toMatch(/questionText|referenceAnswer|filename/);
  });
  it('preserves all 18 approved fixture questions through start and restore', async () => {
    const options = { storage: mockStorage() };
    const api = createMockPersonaExperimentApi('many-questions', options);
    const reviewId = 'long-list';
    const conditions = await initialConditions(api, reviewId);
    const { experimentId, totalResponses } = await api.startExperiment({ reviewId, conditions });
    expect(totalResponses).toBe(30 * 18);
    const reentered = createMockPersonaExperimentApi('many-questions', options);
    const result = await reentered.getExperiment({ reviewId, experimentId });
    expect(result.conditions.questions.map(({ questionId }) => questionId)).toEqual(
      Array.from({ length: 18 }, (_, index) => index + 1),
    );
  });

  it('simulates delayed answers and leaves time to exit and resume a handoff run', async () => {
    vi.useFakeTimers();
    try {
      const slow = createMockPersonaExperimentApi('slow');
      const received = vi.fn();
      const answer = slow.getQuestion({ questionId: 1 }).then(received);
      await vi.advanceTimersByTimeAsync(1000);
      expect(received).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(100);
      await answer;
      expect(received).toHaveBeenCalledWith(expect.objectContaining({ referenceAnswer: 'NO' }));
    } finally {
      vi.useRealTimers();
    }
    let time = 0;
    const options = { storage: mockStorage(), now: () => time };
    const api = createMockPersonaExperimentApi('handoff', options);
    const reviewId = 'handoff';
    const conditions = await initialConditions(api, reviewId);
    const { experimentId } = await api.startExperiment({ reviewId, conditions });
    time = 8000;
    const reentered = createMockPersonaExperimentApi('handoff', options);
    await expect(reentered.getExperiment({ reviewId, experimentId })).resolves.toMatchObject({
      status: 'RUNNING',
    });
    time = 10000;
    await expect(reentered.getExperiment({ reviewId, experimentId })).resolves.toMatchObject({
      status: 'COMPLETED',
      conditions,
    });
  });

  // 서버 계약(PUT /reviews/{id}/personas, POST /reviews/{id}/experiments)이 생겨 실서버도 실험을 시작한다 (이슈 #59 후속)
  it('exposes the live adapters including experiment start', () => {
    expect(Object.keys(personaExperimentApi).sort()).toEqual([
      'getExperiment',
      'getInitialExperiment',
      'getQuestion',
      'getReview',
      'listPersonas',
      'listQuestions',
      'retryExperiment',
      'startExperiment',
    ]);
  });

  it('only shows full progress on a completed status', () => {
    expect(
      experimentProgress({ status: 'RUNNING', completedResponses: 4, totalResponses: 8 }),
    ).toBe(50);
    expect(
      experimentProgress({ status: 'RUNNING', completedResponses: 8, totalResponses: 8 }),
    ).toBeNull();
    expect(experimentProgress({ status: 'RUNNING', totalResponses: 0 })).toBeNull();
    expect(
      experimentProgress({ status: 'COMPLETED', completedResponses: 8, totalResponses: 8 }),
    ).toBeNull();
    expect(experimentProgress({ status: 'COMPLETED', resultsSaved: true })).toBe(100);
  });

  it('recovers through a new adapter after a lost response and keeps running while unmounted', async () => {
    let time = 0;
    const options = { storage: mockStorage(), now: () => time };
    const api = createMockPersonaExperimentApi('response-lost', options);
    const reviewId = '42';
    const conditions = await initialConditions(api, reviewId);
    const start = { reviewId, conditions };
    const [first, second] = await Promise.allSettled([
      api.startExperiment(start),
      api.startExperiment(start),
    ]);
    expect(first).toMatchObject({ status: 'rejected', reason: { code: 'ERR_NETWORK' } });
    expect(second).toMatchObject({
      status: 'rejected',
      reason: { code: 'EXPERIMENT_ALREADY_RUNNING' },
    });
    const restored = createMockPersonaExperimentApi('response-lost', options);
    const isolated = createMockPersonaExperimentApi('experiment-failed', options);
    await expect(isolated.findExperiment({ reviewId })).resolves.toBeNull();
    await expect(restored.findExperiment({ reviewId: '43' })).resolves.toBeNull();
    const recovered = await restored.findExperiment({ reviewId });
    const request = { reviewId, experimentId: recovered.experimentId };
    await expect(restored.getExperiment(request)).resolves.toMatchObject({
      status: 'RUNNING',
      participantCount: 30,
    });
    time += 7800;
    await expect(restored.getExperiment(request)).resolves.toMatchObject({
      status: 'COMPLETED',
      completedResponses: 90,
      conditions,
    });
    await expect(restored.startExperiment(start)).rejects.toMatchObject({
      code: 'EXPERIMENT_ALREADY_RUNNING',
    });
    expect(options.storage.storedValues().join()).not.toMatch(
      /questionText|referenceAnswer|filename/,
    );
  });

  it('allows one explicit retry only after a definite failure, preserving answers and document versions', async () => {
    let time = 0;
    const api = createMockPersonaExperimentApi('experiment-failed', {
      storage: mockStorage(),
      now: () => time,
    });
    const reviewId = '44';
    const conditions = await initialConditions(api, reviewId);
    expect(conditions.targetDocuments.map(({ version }) => version)).toEqual([1, 1]);
    expect(conditions.revisedDocuments.map(({ version }) => version)).toEqual([2]);
    const { experimentId } = await api.startExperiment({ reviewId, conditions });
    const request = { reviewId, experimentId };
    await expect(api.retryExperiment(request)).rejects.toMatchObject({
      code: 'EXPERIMENT_RETRY_UNAVAILABLE',
    });
    time = 900;
    const failed = await api.getExperiment(request);
    expect(failed).toMatchObject({ status: 'FAILED', retryable: true, conditions });
    time = 10000;
    expect(await api.getExperiment(request)).toEqual(failed);
    const retry = await api.retryExperiment(request);
    expect(retry).toMatchObject({ status: 'RUNNING', conditions });
    expect(retry.experimentId).not.toBe(experimentId);
    await expect(api.retryExperiment(request)).rejects.toMatchObject({
      code: 'EXPERIMENT_RETRY_UNAVAILABLE',
    });
  });

  it('distinguishes a confirmed start rejection from a lost retry response', async () => {
    let time = 0;
    const options = { storage: mockStorage(), now: () => time };
    const reviewId = '45';
    const rejected = createMockPersonaExperimentApi('start-error', options);
    const conditions = await initialConditions(rejected, reviewId);
    const start = { reviewId, conditions };
    await expect(rejected.startExperiment(start)).rejects.toMatchObject({
      code: 'MOCK_START_REJECTED',
    });
    await expect(rejected.findExperiment({ reviewId })).resolves.toBeNull();
    await expect(rejected.startExperiment(start)).resolves.toMatchObject({
      status: 'RUNNING',
      conditions,
    });
    const retryLoss = createMockPersonaExperimentApi('retry-response-lost', options);
    const { experimentId } = await retryLoss.startExperiment(start);
    time += 900;
    const request = { reviewId, experimentId };
    await expect(retryLoss.retryExperiment(request)).rejects.toMatchObject({ code: 'ERR_NETWORK' });
    await expect(retryLoss.retryExperiment(request)).rejects.toMatchObject({
      code: 'EXPERIMENT_RETRY_UNAVAILABLE',
    });
    await expect(retryLoss.findExperiment({ reviewId })).resolves.toEqual({
      experimentId: experimentId + 1,
    });
  });
});

it('only shows finalizing when the experiment reports a stage or finishes execution', () => {
  expect(experimentActivity(undefined, true)).toBe('preparing');
  expect(experimentActivity({ status: 'RUNNING' })).toBe('responding');
  expect(experimentActivity({ status: 'RUNNING', completedResponses: 0 })).toBe('preparing');
  expect(
    experimentActivity({ status: 'RUNNING', completedResponses: 10, totalResponses: 10 }),
  ).toBe('responding');
  expect(experimentActivity({ status: 'RUNNING', stage: 'FINALIZING' })).toBe('finalizing');
  expect(experimentActivity({ status: 'COMPLETED', resultsSaved: false })).toBe('finalizing');
});
