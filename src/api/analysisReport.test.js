import { beforeEach, describe, expect, it, vi } from 'vitest';
import { analysisReportApi, assertReportScope } from './analysisReport';
import client from './client';
vi.mock('./client', () => ({ default: { get: vi.fn() } }));

describe('analysis report read API', () => {
  const scope = { reviewId: '201', experimentId: '701' };
  beforeEach(() => vi.clearAllMocks());
  it('uses the common client, contract paths and abort signal for all three reads', async () => {
    const signal = new AbortController().signal;
    client.get.mockResolvedValueOnce({ data: { data: { ...scope } } });
    await analysisReportApi.getReport(scope, signal);
    expect(client.get).toHaveBeenLastCalledWith('/experiments/701/report', { signal });
    client.get.mockResolvedValueOnce({ data: { data: [] } });
    await analysisReportApi.getResponses(scope, signal);
    expect(client.get).toHaveBeenLastCalledWith('/experiments/701/responses', { signal });
    client.get.mockResolvedValueOnce({ data: { data: { questionId: 3 } } });
    await analysisReportApi.getQuestion({ ...scope, questionId: '3' }, signal);
    expect(client.get).toHaveBeenLastCalledWith('/experiments/701/questions/3/analysis', {
      signal,
    });
  });
  it('rejects results belonging to another review, experiment or question', async () => {
    expect(() => assertReportScope({ ...scope, reviewId: '202' }, scope)).toThrow();
    expect(() => assertReportScope({ ...scope, experimentId: '702' }, scope)).toThrow();
    client.get.mockResolvedValue({ data: { data: { questionId: 2 } } });
    await expect(
      analysisReportApi.getQuestion({ ...scope, questionId: '3' }),
    ).rejects.toMatchObject({ code: 'REPORT_CONTEXT_MISMATCH' });
  });
  it('reads the redesigned report from the same path and rejects a different shape (#43)', async () => {
    const signal = new AbortController().signal;
    const body = { ...scope, summary: {}, questions: [], personas: [] };
    client.get.mockResolvedValueOnce({ data: { data: body } });
    await expect(analysisReportApi.getExperimentReport(scope, signal)).resolves.toEqual(body);
    expect(client.get).toHaveBeenLastCalledWith('/experiments/701/report', { signal });
    client.get.mockResolvedValueOnce({ data: { data: { ...scope, questionSummaries: [] } } });
    await expect(analysisReportApi.getExperimentReport(scope)).rejects.toMatchObject({
      code: 'REPORT_DATA_MISMATCH',
    });
    client.get.mockResolvedValueOnce({ data: { data: { ...body, reviewId: '999' } } });
    await expect(analysisReportApi.getExperimentReport(scope)).rejects.toMatchObject({
      code: 'REPORT_CONTEXT_MISMATCH',
    });
  });
  it('retains errors including incomplete experiments and authentication failures', async () => {
    client.get.mockRejectedValue({ code: 'EXPERIMENT_NOT_COMPLETED', status: 409 });
    await expect(analysisReportApi.getReport(scope)).rejects.toMatchObject({
      code: 'EXPERIMENT_NOT_COMPLETED',
    });
  });
});
