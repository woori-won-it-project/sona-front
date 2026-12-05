import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  RECONNECT_LIMIT_MS,
  isTransientError,
  reconnectDelay,
  reconnectInterval,
  useReconnecting,
} from './statusPolling';

/** react-query Query 의 state 만 흉내 낸다 */
function fakeQuery() {
  const query = {
    state: { status: 'success', error: null, errorUpdatedAt: 0, errorUpdateCount: 0 },
  };
  return {
    query,
    fail(error, at) {
      query.state = {
        status: 'error',
        error,
        errorUpdatedAt: at,
        errorUpdateCount: query.state.errorUpdateCount + 1,
      };
    },
    succeed() {
      query.state = { ...query.state, status: 'success', error: null };
    },
  };
}

describe('상태 폴링 일시 오류 기준 (이슈 #210)', () => {
  it.each([
    [{ status: null, code: 'ERR_NETWORK' }, true],
    [{ status: null, code: 'ECONNABORTED' }, true],
    [{ code: 'ERR_NETWORK' }, true],
    [{ status: 408 }, true],
    [{ status: 429 }, true],
    [{ status: 500 }, true],
    [{ status: 502 }, true],
    [{ status: 503 }, true],
    [{ status: 504 }, true],
    [{ status: 401 }, false],
    [{ status: 403 }, false],
    [{ status: 404 }, false],
    [{ status: 409, code: 'EXPERIMENT_CONTEXT_MISMATCH' }, false],
    [{ code: 'EXPERIMENT_CONTEXT_MISMATCH' }, false],
    [new Error('응답 형식'), false],
    [null, false],
  ])('%j → transient %s', (error, transient) => {
    expect(isTransientError(error)).toBe(transient);
  });

  it('backs off 3s → 6s → 10s', () => {
    expect([1, 2, 3, 4, 9].map(reconnectDelay)).toEqual([3000, 6000, 10000, 10000, 10000]);
  });

  it('keeps polling through transient errors, stops after two minutes and resets on success', () => {
    vi.useFakeTimers();
    try {
      const start = Date.now();
      const { query, fail, succeed } = fakeQuery();
      expect(reconnectInterval(query)).toBeUndefined();
      fail({ status: 503 }, start);
      expect(reconnectInterval(query)).toBe(3000);
      vi.setSystemTime(start + 3000);
      fail({ status: null, code: 'ERR_NETWORK' }, start + 3000);
      expect(reconnectInterval(query)).toBe(6000);
      vi.setSystemTime(start + 9000);
      fail({ status: 504 }, start + 9000);
      expect(reconnectInterval(query)).toBe(10000);
      vi.setSystemTime(start + RECONNECT_LIMIT_MS);
      fail({ status: 503 }, start + RECONNECT_LIMIT_MS);
      expect(reconnectInterval(query)).toBe(false);

      succeed();
      expect(reconnectInterval(query)).toBeUndefined();
      fail({ status: 503 }, start + RECONNECT_LIMIT_MS + 5000);
      expect(reconnectInterval(query)).toBe(3000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops right away on a definite error', () => {
    const { query, fail } = fakeQuery();
    fail({ status: 403 }, Date.now());
    expect(reconnectInterval(query)).toBe(false);
  });

  it('marks a transient error as reconnecting and a definite one as lost', () => {
    function Probe({ result }) {
      const { reconnecting, lost } = useReconnecting(result);
      return `${reconnecting}/${lost}`;
    }
    const at = Date.now();
    const render = (result) => renderToStaticMarkup(<Probe result={result} />);
    expect(render({ isError: false, error: null })).toBe('false/false');
    expect(render({ isError: true, error: { status: 503 }, errorUpdatedAt: at })).toBe(
      'true/false',
    );
    expect(render({ isError: true, error: { status: 404 }, errorUpdatedAt: at })).toBe(
      'false/true',
    );
  });
});
