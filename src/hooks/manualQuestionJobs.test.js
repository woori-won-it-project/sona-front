import { describe, expect, it, vi } from 'vitest';
import { RECONNECTING_JOB_STATUS, resolveManualJob } from './manualQuestionJobs';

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

describe('resolveManualJob without a time limit', () => {
  const finished = { jobId: 'j1', status: 'SUCCEEDED', questionId: 5 };
  const question = { questionId: 5, questionText: '질문' };

  it('keeps checking past five minutes while the server says the job is waiting', async () => {
    vi.useFakeTimers();
    try {
      let calls = 0;
      // 2초 간격으로 10분(300번) 동안 대기 상태를 돌려준 뒤 끝난다
      const api = {
        getJob: vi.fn(async () =>
          ++calls <= 300 ? { jobId: 'j1', status: calls % 2 ? 'QUEUED' : 'RUNNING' } : finished,
        ),
        evidence: vi.fn(async () => question),
      };
      const result = resolveManualJob({
        api,
        jobId: 'j1',
        questionId: null,
        signal: new AbortController().signal,
      });
      await vi.runAllTimersAsync();
      await expect(result).resolves.toEqual({ question });
      expect(api.getJob).toHaveBeenCalledTimes(301);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps checking through connection loss and server errors', async () => {
    vi.useFakeTimers();
    try {
      const api = {
        getJob: vi
          .fn()
          .mockRejectedValueOnce({ code: 'ERR_NETWORK' })
          .mockRejectedValueOnce({ status: 502 })
          .mockResolvedValueOnce(finished),
        evidence: vi.fn(async () => question),
      };
      const result = resolveManualJob({
        api,
        jobId: 'j1',
        questionId: null,
        signal: new AbortController().signal,
      });
      await vi.runAllTimersAsync();
      await expect(result).resolves.toEqual({ question });
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops when the job no longer exists (404) or on other client errors', async () => {
    const signal = new AbortController().signal;
    const missing = { getJob: vi.fn().mockRejectedValue({ status: 404 }), evidence: vi.fn() };
    await expect(
      resolveManualJob({ api: missing, jobId: 'j1', questionId: null, signal }),
    ).resolves.toEqual({ missing: true });
    const forbidden = { getJob: vi.fn().mockRejectedValue({ status: 403 }), evidence: vi.fn() };
    await expect(
      resolveManualJob({ api: forbidden, jobId: 'j1', questionId: null, signal }),
    ).rejects.toEqual({ status: 403 });
  });

  it('stops immediately when the page aborts', async () => {
    const controller = new AbortController();
    const api = {
      getJob: vi.fn(async () => {
        controller.abort();
        return { jobId: 'j1', status: 'RUNNING' };
      }),
      evidence: vi.fn(),
    };
    await expect(
      resolveManualJob({ api, jobId: 'j1', questionId: null, signal: controller.signal }),
    ).rejects.toBeTruthy();
    expect(api.getJob).toHaveBeenCalledTimes(1);
  });
});

describe('resolveManualJob reconnect (이슈 #210, 07·11 과 같은 기준)', () => {
  const finished = { jobId: 'j1', status: 'SUCCEEDED', questionId: 5 };
  const question = { questionId: 5, questionText: '질문' };

  it('announces reconnecting, backs off 3s → 6s and returns to the job status', async () => {
    vi.useFakeTimers();
    try {
      const calls = [];
      const api = {
        getJob: vi
          .fn()
          .mockImplementationOnce(async () => {
            calls.push(Date.now());
            return { jobId: 'j1', status: 'RUNNING' };
          })
          .mockImplementationOnce(async () => {
            calls.push(Date.now());
            throw { status: 503 };
          })
          .mockImplementationOnce(async () => {
            calls.push(Date.now());
            throw { status: null, code: 'ERR_NETWORK' };
          })
          .mockImplementationOnce(async () => {
            calls.push(Date.now());
            return { jobId: 'j1', status: 'RUNNING' };
          })
          .mockResolvedValueOnce(finished),
        evidence: vi.fn(async () => question),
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
      await expect(result).resolves.toEqual({ question });
      expect(onStatus.mock.calls.flat()).toEqual([
        'RUNNING',
        RECONNECTING_JOB_STATUS,
        RECONNECTING_JOB_STATUS,
        'RUNNING',
      ]);
      expect(calls[2] - calls[1]).toBe(3000);
      expect(calls[3] - calls[2]).toBe(6000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('gives up only after two minutes of consecutive failures', async () => {
    vi.useFakeTimers();
    try {
      const start = Date.now();
      const api = { getJob: vi.fn().mockRejectedValue({ status: 502 }), evidence: vi.fn() };
      const result = resolveManualJob({
        api,
        jobId: 'j1',
        questionId: null,
        signal: new AbortController().signal,
      });
      const settled = expect(result).rejects.toEqual({ status: 502 });
      await vi.runAllTimersAsync();
      await settled;
      expect(Date.now() - start).toBeGreaterThanOrEqual(120_000);
      expect(Date.now() - start).toBeLessThan(135_000);
    } finally {
      vi.useRealTimers();
    }
  });
});
