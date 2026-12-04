import { describe, expect, it, vi } from 'vitest';
import { resolveManualJob } from './manualQuestionJobs';

describe('resolveManualJob status updates', () => {
  it('reports each waiting status before the job finishes', async () => {
    vi.useFakeTimers();
    try {
      const statuses = ['QUEUED', 'RUNNING', 'SUCCEEDED'];
      const api = {
        getJob: vi.fn(async () => ({ jobId: 'j1', status: statuses.shift(), questionId: 5 })),
        evidence: vi.fn(async () => ({ questionId: 5, questionText: '질문' })),
      };
      const onStatus = vi.fn();
      const result = resolveManualJob({
        api,
        jobId: 'j1',
        questionId: null,
        signal: new AbortController().signal,
        onStatus,
      });
      await vi.runAllTimersAsync();
      await expect(result).resolves.toEqual({ question: { questionId: 5, questionText: '질문' } });
      expect(onStatus.mock.calls).toEqual([['QUEUED'], ['RUNNING']]);
    } finally {
      vi.useRealTimers();
    }
  });
});
