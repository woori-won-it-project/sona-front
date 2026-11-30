import { describe, expect, it } from 'vitest';
import { availableReportVersions, comparableReportVersions } from './reportVersions';
import { createMockAnalysisReportApi } from '../../api/mocks/analysisReport';
import { readReportModel } from '../../pages/analysisReportState';

describe('retest versions', () => {
  const current = { reviewId: '201', experimentId: '4', roundNumber: 4 };
  const version = (n, extra = {}) => ({
    reviewId: '201',
    experimentId: String(n),
    roundNumber: n,
    status: 'COMPLETED',
    ...extra,
  });
  it('filters by review, completion and numeric order and removes duplicates', () => {
    expect(
      comparableReportVersions(
        [
          version(3),
          version(1),
          version(2, { status: 'RUNNING' }),
          version(2, { reviewId: 'other' }),
          version(4),
          version(10),
          version(1),
        ],
        current,
      ).map((v) => v.roundNumber),
    ).toEqual([1, 3]);
    expect(comparableReportVersions([version(1)], version(1))).toEqual([]);
    expect(
      comparableReportVersions([version(1), version(2)], version(2)).map((v) => v.roundNumber),
    ).toEqual([1]);
  });
  it('uses independent V2 results consistently across all question analyses', async () => {
    const api = createMockAnalysisReportApi({ scenario: 'versions' });
    const scope = { reviewId: '201', experimentId: '2' };
    const report = await api.getReport(scope);
    const model = readReportModel(report, await api.getResponses(scope));
    expect(model.valid).toBe(true);
    expect(model.riskRate).toBe(0);
    expect(model.revisionRequired).toBe(false);
    expect(model.summary).toMatchObject({
      correctCount: 9,
      incorrectCount: 0,
      undeterminedCount: 0,
    });
    for (const question of model.questions) {
      const detail = await api.getQuestion({ ...scope, questionId: question.questionId });
      expect(detail.statistics).toMatchObject({
        totalCount: 3,
        correctCount: 3,
        incorrectCount: 0,
        undeterminedCount: 0,
      });
    }
    expect((await api.getReport({ ...scope, experimentId: '1' })).summary.correctCount).toBe(6);
  });
  it.each([1, 2, 3, 4])('offers only previous completed versions for V%s', async (n) => {
    const api = createMockAnalysisReportApi({ scenario: 'versions' });
    const scope = { reviewId: '201', experimentId: String(n) };
    const report = await api.getReport(scope);
    expect(
      comparableReportVersions(api.getVersions(scope), report).map((v) => v.roundNumber),
    ).toEqual(Array.from({ length: n - 1 }, (_, i) => i + 1));
  });
  it('excludes incomplete, different product/family/review and duplicate fixtures', async () => {
    const api = createMockAnalysisReportApi({ scenario: 'version-filter' });
    const scope = { reviewId: '201', experimentId: '4' };
    const report = await api.getReport(scope);
    const versions = api.getVersions(scope);
    expect(availableReportVersions(versions, report).map((v) => v.roundNumber)).toEqual([1, 3, 4]);
    expect(comparableReportVersions(versions, report).map((v) => v.roundNumber)).toEqual([1, 3]);
    await expect(api.getReport({ ...scope, experimentId: '2' })).rejects.toMatchObject({
      code: 'EXPERIMENT_NOT_COMPLETED',
    });
  });
  it('distinguishes empty previous versions at V2 from a listing failure', async () => {
    const scope = { reviewId: '201', experimentId: '2' };
    const empty = createMockAnalysisReportApi({ scenario: 'no-prior' });
    expect(
      comparableReportVersions(empty.getVersions(scope), await empty.getReport(scope)),
    ).toEqual([]);
    const failed = createMockAnalysisReportApi({ scenario: 'comparison-error' });
    expect((await failed.getReport(scope)).summary.correctCount).toBe(9);
    expect(() => failed.getVersions(scope)).toThrow();
  });
  it('sorts V2 before V10 by numeric version rather than text', () => {
    expect(
      comparableReportVersions([version(10), version(2), null], {
        ...current,
        roundNumber: 11,
      }).map((v) => v.roundNumber),
    ).toEqual([2, 10]);
  });
});
