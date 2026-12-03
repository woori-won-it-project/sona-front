import { describe, expect, it } from 'vitest';
import { readReportModel, validateQuestionAnalysis } from '@/pages/analysisReportState';
import { createMockAnalysisReportApi } from './analysisReport';
import { createMockExperimentComparison } from './experimentComparison';
import { createMockPersonaExperimentApi } from './personaExperiment';
import { createMockReExperimentApi } from './reExperiment';
import { startMockRevisedDocument } from './revisedDocument';

function fixture(scenario, context = {}) {
  const entries = new Map();
  let time = 0;
  const storage = {
    get length() {
      return entries.size;
    },
    key: (index) => [...entries.keys()][index],
    getItem: (key) => entries.get(key),
    setItem: (key, value) => entries.set(key, value),
  };
  const options = { scenario, storage, now: () => time, ...context };
  const source = { reviewId: '458', experimentId: '1' };
  const file = new File(['%PDF-1.7\n%%EOF'], '상품설명서_updated.pdf', { type: 'application/pdf' });
  return {
    source,
    start: (parent = source) => startMockRevisedDocument({ ...parent, ...options, file }),
    reports: () => createMockAnalysisReportApi(options),
    reruns: () => createMockReExperimentApi(scenario, options),
    compare: createMockExperimentComparison(scenario, options),
    options,
    advance: (ms) => {
      time += ms;
    },
  };
}

describe('uploaded mock rerun report', () => {
  it('restores the stored snapshot and lists it only after result save', async () => {
    const test = fixture();
    const run = await test.start();
    const scope = { reviewId: run.reviewId, experimentId: run.experimentId };
    const comparison = {
      reviewId: run.reviewId,
      baselineExperimentId: '1',
      targetExperimentId: run.experimentId,
    };
    expect(run).toMatchObject({ parentExperimentId: '1', documentVersion: '2' });
    expect(run.experimentId).not.toBe(test.source.experimentId);
    expect((await test.start()).experimentId).toBe(run.experimentId);
    test.advance(6800);
    expect(test.reruns().getExperiment(run)).toMatchObject({
      status: 'COMPLETED',
      resultsSaved: false,
    });
    expect(
      test
        .reports()
        .getVersions(test.source)
        .map((v) => v.experimentId),
    ).toEqual(['1']);
    await expect(test.reports().getReport(scope)).rejects.toMatchObject({
      code: 'EXPERIMENT_NOT_COMPLETED',
    });
    await expect(test.compare(comparison)).rejects.toMatchObject({
      code: 'EXPERIMENT_NOT_COMPLETED',
    });

    test.advance(1000);
    const api = test.reports();
    const before = await api.getReport(test.source);
    const after = await api.getReport(scope);
    const rows = await api.getResponses(scope);
    const model = readReportModel(after, rows);
    const question = model.questions[0];
    expect(model.valid).toBe(true);
    expect(after).toMatchObject({
      ...scope,
      documentVersion: 2,
      roundNumber: 2,
      parentExperimentId: '1',
      documentFamilyId: before.documentFamilyId,
      productId: before.productId,
      summary: { correctCount: 9, incorrectCount: 0, undeterminedCount: 0 },
    });
    expect(
      validateQuestionAnalysis(
        await api.getQuestion({ ...scope, questionId: question.questionId }),
        question,
        model.byQuestion.get(String(question.questionId)),
      ),
    ).toBe(true);
    expect(
      test
        .reports()
        .getVersions(scope)
        .map((v) => v.experimentId),
    ).toEqual(['1', run.experimentId]);
    expect(await test.compare(comparison)).toMatchObject({
      baseline: { experimentId: '1', correctCount: before.summary.correctCount },
      target: { experimentId: run.experimentId, correctCount: after.summary.correctCount },
    });
    await expect(api.getReport({ ...scope, reviewId: '459' })).rejects.toMatchObject({
      code: 'EXPERIMENT_NOT_FOUND',
    });
    expect(api.getVersions({ ...scope, reviewId: '459' }).map((v) => v.experimentId)).toEqual([
      '1',
    ]);
    await expect(test.compare({ ...comparison, reviewId: '459' })).rejects.toMatchObject({
      code: 'REVIEW_NOT_FOUND',
    });
  });

  it('keeps a failed run hidden and preserves its snapshot through retry', async () => {
    const test = fixture('failed');
    const run = await test.start();
    test.advance(8000);
    expect(test.reports().getVersions(test.source)).toHaveLength(1);
    await expect(test.reports().getResponses(run)).rejects.toMatchObject({
      code: 'EXPERIMENT_NOT_COMPLETED',
    });
    await test.reruns().retryExperiment(run);
    test.advance(7800);
    expect(await test.reports().getReport(run)).toMatchObject({
      experimentId: run.experimentId,
      documentVersion: 2,
    });
    const next = await test.start(run);
    expect(next).toMatchObject({ parentExperimentId: run.experimentId, documentVersion: '3' });
    expect(next.experimentId).not.toBe(run.experimentId);
  });

  it('keeps user-authored source questions in memory and out of the fixture report family', async () => {
    const test = fixture(undefined, { personaSource: true, personaScenario: 'rerun-report-unit' });
    const { now, storage, personaScenario } = test.options;
    const reviewId = '862';
    const question = {
      questionId: 502,
      questionText: '작성자가 승인한 검증 질문',
      referenceAnswer: 'NO',
    };
    await createMockPersonaExperimentApi(personaScenario, { storage, now }).startExperiment({
      reviewId,
      conditions: {
        selection: { age: ['30대'], gender: ['여'], literacy: ['중간'] },
        questions: [question],
        originalDocuments: [{ documentId: 51, documentType: 'PRODUCT_GUIDE', version: 1 }],
        revisedDocuments: [],
      },
    });
    test.advance(7800);
    const run = await test.start({ reviewId, experimentId: '701' });
    test.advance(7800);
    expect((await test.reports().getReport(run)).questionSummaries).toMatchObject([question]);
    expect(
      test
        .reports()
        .getVersions(run)
        .map((version) => version.experimentId),
    ).toEqual(['701', run.experimentId]);
    const persistedRun = storage.getItem(
      'sona:mock-rerun:' + JSON.stringify([null, reviewId, run.experimentId, run.documentVersion]),
    );
    expect(persistedRun).not.toContain(question.questionText);
    expect(persistedRun).not.toContain('referenceAnswer');
    expect(JSON.parse(persistedRun).snapshot).toBeUndefined();
    const fixtureReports = createMockAnalysisReportApi({ storage, now });
    expect(fixtureReports.getVersions(run).map((version) => version.experimentId)).toEqual(['1']);
    await expect(fixtureReports.getReport(run)).rejects.toMatchObject({
      code: 'EXPERIMENT_NOT_FOUND',
    });
  });
});
