import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { useAnalysisReport } from './useAnalysisReport';
import { analysisReportApi } from '@/api/analysisReport';
import { createMockAnalysisReportApi } from '@/api/mocks/analysisReport';

const capture = vi.hoisted(() => ({ options: [], results: [], value: null }));
vi.mock('@tanstack/react-query', async (original) => ({
  ...(await original()),
  useQuery: (options) => {
    const index = capture.options.push(options) - 1;
    return capture.results[index] ?? { isSuccess: false, isFetching: false };
  },
}));
vi.mock('@/api/analysisReport', async (original) => ({
  ...(await original()),
  analysisReportApi: { getReport: vi.fn(), getResponses: vi.fn(), getQuestion: vi.fn() },
}));

const scope = { reviewId: '201', experimentId: '2' };
function Harness({ scope, onCapture }) {
  const value = useAnalysisReport({ ...scope, mock: false });
  onCapture(value);
  return null;
}
function configure(scope, results = []) {
  capture.options = [];
  capture.results = results;
  renderToStaticMarkup(
    <Harness
      scope={scope}
      onCapture={(value) => {
        capture.value = value;
      }}
    />,
  );
  return capture.options;
}

describe('analysis report query orchestration', () => {
  let client;
  const subscriptions = [];
  beforeEach(() => {
    vi.clearAllMocks();
    client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  });
  afterEach(() => {
    subscriptions.splice(0).forEach((unsubscribe) => unsubscribe());
    client.clear();
  });
  it('does not request responses or question analysis before a valid report is loaded', () => {
    const options = configure(scope);
    expect(options.map((q) => q.enabled)).toEqual([true, false, false]);
    expect(analysisReportApi.getReport).not.toHaveBeenCalled();
    expect(analysisReportApi.getResponses).not.toHaveBeenCalled();
    expect(analysisReportApi.getQuestion).not.toHaveBeenCalled();
    expect(configure({ ...scope, experimentId: 'invalid' })[0].enabled).toBe(false);
  });
  it('keeps late V1 data in its own cache after switching the observer to V2', async () => {
    const oldRequest = Promise.withResolvers();
    analysisReportApi.getReport.mockImplementation(({ experimentId }) =>
      experimentId === '1' ? oldRequest.promise : Promise.resolve({ ...scope, roundNumber: 2 }),
    );
    const oldOptions = configure({ ...scope, experimentId: '1' })[0];
    const newOptions = configure(scope)[0];
    const observer = new QueryObserver(client, oldOptions);
    subscriptions.push(observer.subscribe(() => {}));
    await vi.waitFor(() => expect(analysisReportApi.getReport).toHaveBeenCalledTimes(1));
    observer.setOptions(newOptions);
    await vi.waitFor(() => expect(observer.getCurrentResult().data?.roundNumber).toBe(2));
    oldRequest.resolve({ reviewId: '201', experimentId: '1', roundNumber: 1 });
    await Promise.resolve();
    expect(observer.getCurrentResult().data.experimentId).toBe('2');
    expect(client.getQueryData(newOptions.queryKey).roundNumber).toBe(2);
    expect(
      analysisReportApi.getReport.mock.calls.every(([, signal]) => signal instanceof AbortSignal),
    ).toBe(true);
    expect(client.getMutationCache().getAll()).toHaveLength(0);
  });
  it('rejects a report belonging to another review before requesting any responses', async () => {
    analysisReportApi.getReport.mockResolvedValue({ ...scope, reviewId: '999', roundNumber: 2 });
    await expect(client.fetchQuery(configure(scope)[0])).rejects.toMatchObject({
      code: 'REPORT_CONTEXT_MISMATCH',
    });
    expect(analysisReportApi.getResponses).not.toHaveBeenCalled();
  });
  it('shares a manual retry and uses only report reads after a network failure', async () => {
    analysisReportApi.getReport
      .mockRejectedValueOnce({ code: 'ERR_NETWORK' })
      .mockResolvedValue({ ...scope, roundNumber: 2 });
    const options = configure(scope)[0];
    const observer = new QueryObserver(client, options);
    subscriptions.push(observer.subscribe(() => {}));
    await vi.waitFor(() => expect(observer.getCurrentResult().isError).toBe(true));
    await Promise.all([
      observer.refetch({ cancelRefetch: false }),
      observer.refetch({ cancelRefetch: false }),
    ]);
    expect(observer.getCurrentResult().isSuccess).toBe(true);
    expect(analysisReportApi.getReport).toHaveBeenCalledTimes(2);
    expect(client.getMutationCache().getAll()).toHaveLength(0);
  });
  it('blocks mismatched question details and does not request an unknown question', async () => {
    const fixture = createMockAnalysisReportApi({ scenario: 'question-ids' });
    const report = await fixture.getReport(scope);
    const rows = await fixture.getResponses(scope);
    const options = configure({ ...scope, questionId: '309' }, [
      { isSuccess: true, data: report },
      { isSuccess: true, data: rows },
    ]);
    expect(options[2].enabled).toBe(true);
    analysisReportApi.getQuestion.mockResolvedValue({ questionId: 205 });
    await expect(client.fetchQuery(options[2])).rejects.toMatchObject({
      code: 'REPORT_DATA_MISMATCH',
    });
    expect(analysisReportApi.getQuestion).toHaveBeenCalledWith(
      { ...scope, questionId: '309' },
      expect.any(AbortSignal),
    );
    expect(
      configure({ ...scope, questionId: '999' }, [
        { isSuccess: true, data: report },
        { isSuccess: true, data: rows },
      ])[2].enabled,
    ).toBe(false);
  });
  it('reuses cached reads without triggering experiments or grading mutations', async () => {
    analysisReportApi.getReport.mockResolvedValue({ ...scope, roundNumber: 2 });
    const options = configure(scope)[0];
    await client.fetchQuery(options);
    await client.fetchQuery(options);
    expect(analysisReportApi.getReport).toHaveBeenCalledTimes(1);
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(configure({ ...scope, reviewId: '202' })[0].queryKey).not.toEqual(options.queryKey);
  });
  it('blocks duplicate hook retry actions and refetches responses only after report success', async () => {
    const request = Promise.withResolvers();
    const reportRefetch = vi.fn(() => request.promise);
    const responsesRefetch = vi.fn().mockResolvedValue({ isSuccess: true });
    configure(scope, [
      { isSuccess: false, isFetching: false, refetch: reportRefetch },
      { isSuccess: false, isFetching: false, refetch: responsesRefetch },
    ]);
    const first = capture.value.retry();
    await capture.value.retry();
    expect(reportRefetch).toHaveBeenCalledTimes(1);
    expect(responsesRefetch).not.toHaveBeenCalled();
    request.resolve({ isSuccess: true });
    await first;
    expect(responsesRefetch).toHaveBeenCalledTimes(1);
    reportRefetch.mockResolvedValueOnce({ isSuccess: false });
    await capture.value.retry();
    expect(reportRefetch).toHaveBeenCalledTimes(2);
    expect(responsesRefetch).toHaveBeenCalledTimes(1);
  });
});
