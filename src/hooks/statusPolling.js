import { useEffect, useState } from 'react';

/**
 * 진행 상태 폴링의 일시 오류 기준 (07 첫 실험, 11 재실험, 04 분석, 직접 작성 질문 처리, 수정 제안 생성).
 * 배포로 서버가 다시 뜨는 20~40초, DB 장애 조치 같은 동안의 오류는 최종 실패로 보지 않고 간격을 늘려 계속 다시 읽는다.
 * 연속 실패가 이 시간을 넘을 때만 실패 화면(다시 시도)을 보여 준다.
 */
export const RECONNECT_LIMIT_MS = 120_000;
const reconnectDelays = [3_000, 6_000, 10_000];
// 408 시간 초과, 429 요청 과다, 5xx 서버·프록시 오류(502·503·504 는 배포 중 ALB, 500 은 DB 장애 조치 중에도 난다)
const transientStatuses = [408, 429];
const networkCodes = ['ECONNABORTED', 'ETIMEDOUT', 'ERR_NETWORK', 'ECONNREFUSED'];

/** 다시 읽으면 될 수 있는 오류인가. 401(세션 갱신 실패 뒤)·403·404 같은 확정 오류는 false */
export function isTransientError(error) {
  if (error == null || typeof error !== 'object') return false;
  const { status } = error;
  if (typeof status === 'number') return transientStatuses.includes(status) || status >= 500;
  // 응답을 못 받음(연결 끊김·시간 초과): api/client.js 는 status 를 null 로 넘긴다
  return status === null || networkCodes.includes(error.code);
}

/** 연속 실패 n번째(1부터) 뒤 다음 조회까지 기다릴 시간: 3초 → 6초 → 10초 → 10초 … */
export function reconnectDelay(failures) {
  return reconnectDelays[Math.min(Math.max(failures, 1), reconnectDelays.length) - 1];
}

const outages = new WeakMap();

/**
 * react-query 의 refetchInterval 에 넘기는 Query 로 지금 이어지는 일시 실패 구간을 잰다.
 * 정상이거나 확정 오류면 null. 실패 횟수는 누적 오류 수(errorUpdateCount)의 차이로 센다 (fetchFailureCount 는 조회마다 0 으로 돌아간다)
 */
function queryOutage(query) {
  const { state } = query;
  if (state.status !== 'error' || !isTransientError(state.error)) {
    outages.delete(query);
    return null;
  }
  let outage = outages.get(query);
  if (!outage) {
    outage = { since: state.errorUpdatedAt, first: state.errorUpdateCount };
    outages.set(query, outage);
  }
  return { since: outage.since, failures: state.errorUpdateCount - outage.first + 1 };
}

/**
 * 오류 상태인 조회의 다음 폴링 간격. 일시 오류면 3초 → 6초 → 10초, 확정 오류이거나 2분을 넘겼으면 false(멈춤).
 * 오류가 아니면 undefined: 부르는 쪽이 원래 간격을 정한다
 */
export function reconnectInterval(query) {
  if (query.state.status !== 'error') {
    outages.delete(query);
    return undefined;
  }
  const outage = queryOutage(query);
  if (!outage || Date.now() - outage.since >= RECONNECT_LIMIT_MS) return false;
  return reconnectDelay(outage.failures);
}

/**
 * 화면용: 조회 결과(useQuery 반환값)가 일시 오류로 다시 연결 중인지, 연결을 잃었는지(확정 오류 또는 2분 초과).
 * 다시 연결 중이면 실패 화면 대신 마지막으로 읽은 진행 상태와 작은 안내만 보여 준다
 */
export function useReconnecting(query) {
  const transient = query.isError && isTransientError(query.error);
  const [since, setSince] = useState(null);
  const [expiredFor, setExpiredFor] = useState(null);
  // 렌더 중 상태 맞추기 (이전 값에 따라 바꾸는 React 권장 방식): 일시 실패가 시작된 시각을 기억하고, 회복되면 지운다
  if (transient && since == null) setSince(query.errorUpdatedAt);
  if (!transient && since != null) setSince(null);
  useEffect(() => {
    if (since == null) return;
    const timer = setTimeout(
      () => setExpiredFor(since),
      Math.max(0, since + RECONNECT_LIMIT_MS - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [since]);
  const expired = transient && since != null && expiredFor === since;
  return {
    reconnecting: transient && !expired,
    lost: query.isError && (!transient || expired),
  };
}

export const reconnectingMessage = '서버와 다시 연결하고 있어요.';
