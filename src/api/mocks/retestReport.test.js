import { describe, expect, it, vi } from 'vitest';
import { createMockAnalysisReportApi } from './analysisReport';
import {
  readReportModel,
  validateQuestionAnalysis,
  reportRoute,
  answerLabel,
} from '../../pages/analysisReportState';

const scope = { reviewId: '201', experimentId: '2' };
describe('12 retest report specification regression', () => {
  it('allows a V2 report to require revision based on its own saved results', async () => {
    const api = createMockAnalysisReportApi({ scenario: 'retest-risk' });
    const report = await api.getReport(scope);
    const model = readReportModel(report, await api.getResponses(scope));
    expect(report.roundNumber).toBe(2);
    expect(model).toMatchObject({ valid: true, riskRate: 33, revisionRequired: true });
    expect(model.summary).toMatchObject({
      correctCount: 6,
      incorrectCount: 1,
      undeterminedCount: 2,
    });
    for (const question of model.questions) {
      expect(
        validateQuestionAnalysis(
          await api.getQuestion({ ...scope, questionId: question.questionId }),
          question,
          model.byQuestion.get(String(question.questionId)),
        ),
      ).toBe(true);
    }
  });
  it('uses question IDs rather than question numbers and keeps actual undetermined answers', async () => {
    const api = createMockAnalysisReportApi({ scenario: 'question-ids' });
    const report = await api.getReport(scope);
    const model = readReportModel(report, await api.getResponses(scope));
    expect(model.valid).toBe(true);
    expect(model.questions.map((q) => q.questionId)).toEqual([101, 205, 309]);
    const question = model.questions[2];
    const stats = model.byQuestion.get('309');
    expect(answerLabel(stats.responses[0].selectedAnswer)).toBe(
      '조건에 따라 달라 확답하기 어렵습니다.',
    );
    expect(stats.responses[0].gradingResult).toBe('UNDETERMINED');
    expect(
      validateQuestionAnalysis(
        await api.getQuestion({ ...scope, questionId: 309 }),
        question,
        stats,
      ),
    ).toBe(true);
    expect(
      reportRoute({ ...scope, questionId: 309, search: '?mock=1&scenario=question-ids' }),
    ).toBe('/reviews/201/experiments/2/report/questions/309?mock=1&scenario=question-ids');
    await expect(api.getQuestion({ ...scope, questionId: 3 })).rejects.toMatchObject({
      code: 'QUESTION_NOT_FOUND',
    });
  });
  it('returns fresh snapshots on re-read without altering prior reports', async () => {
    const api = createMockAnalysisReportApi({ scenario: 'retest-risk' });
    const first = await api.getReport(scope);
    const rows = await api.getResponses(scope);
    first.experimentConditions.appliedTerms = 'modified';
    rows[0].responses[0].gradingResult = 'CORRECT';
    const next = await api.getReport(scope);
    expect(next.experimentConditions.appliedTerms).not.toBe('modified');
    expect(readReportModel(next, await api.getResponses(scope))).toMatchObject({
      valid: true,
      riskRate: 33,
    });
  });
  it('rejects an aborted older request while a newer version remains independent', async () => {
    vi.useFakeTimers();
    try {
      const api = createMockAnalysisReportApi({ scenario: 'versions' });
      const controller = new AbortController();
      const old = api.getReport({ ...scope, experimentId: '1' }, controller.signal);
      const rejected = expect(old).rejects.toMatchObject({ name: 'AbortError' });
      controller.abort();
      const current = api.getReport(scope);
      await vi.runAllTimersAsync();
      await rejected;
      expect((await current).summary.correctCount).toBe(9);
    } finally {
      vi.useRealTimers();
    }
  });
  it('distinguishes a retriable report error from a missing experiment', async () => {
    const api = createMockAnalysisReportApi({ scenario: 'load-error' });
    await expect(api.getReport({ ...scope, experimentId: '1' })).rejects.toMatchObject({
      code: 'MOCK_NETWORK_ERROR',
    });
    expect((await api.getReport({ ...scope, experimentId: '1' })).summary.correctCount).toBe(6);
    await expect(api.getReport({ ...scope, experimentId: '999' })).rejects.toMatchObject({
      code: 'EXPERIMENT_NOT_FOUND',
    });
  });
});
