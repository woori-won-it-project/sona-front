import { beforeEach, describe, expect, it, vi } from 'vitest';
import client from './client';
import {
  getExperimentComparison,
  isComparisonSelectionValid,
  isComparisonUnavailable,
  readComparison,
} from './experimentComparison';
import { createMockExperimentComparison } from './mocks/experimentComparison';
import { createMockAnalysisReportApi } from './mocks/analysisReport';

vi.mock('./client', () => ({ default: { get: vi.fn() } }));

const scope = { reviewId: '1301', baselineExperimentId: '1', targetExperimentId: '2' };

it('reuses the selected report versions for the linked mock comparison totals', async () => {
  const reviewId = '201';
  const reportApi = createMockAnalysisReportApi({ scenario: 'versions' });
  const [comparison, baseline, target] = await Promise.all([
    createMockExperimentComparison('versions')({ ...scope, reviewId }),
    reportApi.getReport({ reviewId, experimentId: scope.baselineExperimentId }),
    reportApi.getReport({ reviewId, experimentId: scope.targetExperimentId }),
  ]);
  for (const field of ['correctCount', 'incorrectCount', 'undeterminedCount']) {
    expect(comparison.baseline[field]).toBe(baseline.summary[field]);
    expect(comparison.target[field]).toBe(target.summary[field]);
  }
});
const payload = {
  reviewId: 1301,
  baseline: { experimentId: 1, roundNumber: 1, incorrectCount: 3 },
  target: { experimentId: 2, roundNumber: 3, incorrectCount: 0 },
};

describe('experiment comparison selection and verified server response', () => {
  beforeEach(() => client.get.mockReset());

  it('requires three numeric IDs and distinct experiment IDs', () => {
    expect(isComparisonSelectionValid(scope)).toBe(true);
    expect(isComparisonSelectionValid({ ...scope, targetExperimentId: '1' })).toBe(false);
    expect(isComparisonSelectionValid({ ...scope, baselineExperimentId: null })).toBe(false);
  });

  it('requests the configured pair and relies on server rounds and counts without synthesizing rows', async () => {
    client.get.mockResolvedValueOnce({ data: { data: payload } });
    const signal = new AbortController().signal;
    const comparison = await getExperimentComparison(scope, signal);
    expect(client.get).toHaveBeenCalledWith('/reviews/1301/experiments/compare', {
      params: { baselineExperimentId: '1', targetExperimentId: '2' },
      signal,
    });
    expect(comparison).toEqual({ baseline: payload.baseline, target: payload.target, rows: [] });
    expect(comparison.target.undeterminedCount).toBeUndefined();
  });

  it('passes the server clause rows through to the 13 clause table', async () => {
    const rows = [
      {
        questionId: 7,
        page: 3,
        clause: 'Q1',
        before: '원문',
        after: '수정문',
        result: { before: 60, after: 10, metric: '오답률', label: '오해 해소' },
      },
    ];
    client.get.mockResolvedValueOnce({ data: { data: { ...payload, rows } } });
    await expect(getExperimentComparison(scope)).resolves.toMatchObject({ rows });
  });

  it('rejects cross-review, mismatched experiment and reversed rounds', () => {
    for (const data of [
      { ...payload, reviewId: 1302 },
      { ...payload, target: { ...payload.target, experimentId: 4 } },
      { ...payload, baseline: { ...payload.baseline, roundNumber: 4 } },
    ]) {
      expect(() => readComparison(data, scope)).toThrow(
        expect.objectContaining({ code: 'COMPARISON_CONTEXT_MISMATCH' }),
      );
    }
    expect(readComparison(null, scope)).toBeNull();
    expect(readComparison({ ...payload, target: undefined }, scope)).toBeNull();
    expect(isComparisonUnavailable({ code: 'EXPERIMENT_NOT_COMPLETED' })).toBe(true);
    for (const code of [
      'INVALID_INPUT',
      'NOT_FOUND',
      'REPORT_NOT_READY',
      'COMPARISON_NOT_AVAILABLE',
    ])
      expect(isComparisonUnavailable({ code })).toBe(true);
    expect(isComparisonUnavailable({ code: 'ERR_NETWORK' })).toBe(false);
    expect(isComparisonUnavailable({ code: 'INTERNAL_ERROR' })).toBe(false);
  });
});

describe('development comparison scenarios', () => {
  it('shows decreases, increases, equal counts and zero without mixing reviews', async () => {
    const mock = createMockExperimentComparison();
    const results = await Promise.all([
      mock(scope),
      mock({ ...scope, baselineExperimentId: '2', targetExperimentId: '3' }),
      mock({ ...scope, targetExperimentId: '3' }),
      mock({ reviewId: '1302', baselineExperimentId: '11', targetExperimentId: '12' }),
    ]);
    expect(
      results.map(({ baseline, target }) => target.incorrectCount - baseline.incorrectCount),
    ).toEqual([-2, 2, 0, -1]);
    expect(results[3].target.incorrectCount).toBe(0);
    expect(results[1].target.roundNumber).toBe(3);
  });

  it('rejects unfinished, foreign and incompatible experiments independently', async () => {
    const mock = createMockExperimentComparison();
    const invalid = await Promise.allSettled(
      ['4', '12', '5'].map((targetExperimentId) => mock({ ...scope, targetExperimentId })),
    );
    expect(invalid.map(({ reason }) => reason.code)).toEqual([
      'EXPERIMENT_NOT_COMPLETED',
      'EXPERIMENT_NOT_FOUND',
      'INVALID_REQUEST',
    ]);
  });

  it('recovers a failed request without filling missing results with zero', async () => {
    const mock = createMockExperimentComparison('error');
    await expect(mock(scope)).rejects.toMatchObject({ code: 'ERR_NETWORK' });
    const [normal, partial, long] = await Promise.all([
      mock(scope),
      createMockExperimentComparison('partial')(scope),
      createMockExperimentComparison('long-content')(scope),
    ]);
    expect(normal.target.undeterminedCount).toBe(0);
    expect(partial.target.undeterminedCount).toBeUndefined();
    expect(partial.rows[1]).toMatchObject({ after: null, result: null });
    expect(long.rows).toHaveLength(16);
    expect(
      new Set(long.rows.map((row) => JSON.stringify([row.questionId, row.clauseId]))).size,
    ).toBe(16);
  });
});
