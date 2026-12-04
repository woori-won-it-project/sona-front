import { useEffect, useEffectEvent } from 'react';

// 같은 복귀에 visibilitychange·focus 가 함께 오면 한 번만 다시 읽는다
const resumeGap = 500;

/**
 * 탭이 다시 보이거나(visibilitychange), 네트워크가 다시 연결되거나(online), 창에 포커스가 돌아오면 callback 을 부른다.
 * 화면 잠금(Win+L)·노트북 덮기에서 돌아왔을 때 폴링 간격을 기다리지 않고 바로 다시 조회하기 위해 쓴다. 해제 함수를 돌려준다.
 */
export function onResume(callback, target = globalThis) {
  const doc = target.document;
  if (!doc || typeof target.addEventListener !== 'function') return () => {};
  let last = -Infinity;
  function handle() {
    if (doc.visibilityState === 'hidden') return;
    const now = Date.now();
    if (now - last < resumeGap) return;
    last = now;
    callback();
  }
  doc.addEventListener('visibilitychange', handle);
  target.addEventListener('online', handle);
  target.addEventListener('focus', handle);
  return () => {
    doc.removeEventListener('visibilitychange', handle);
    target.removeEventListener('online', handle);
    target.removeEventListener('focus', handle);
  };
}

/** 폴링 중(active)인 조회를 복귀 즉시 한 번 다시 읽는다. 진행 중인 조회는 취소하지 않는다 */
export function useResumeRefetch(active, refetch) {
  const run = useEffectEvent(() => void refetch({ cancelRefetch: false }));
  useEffect(() => (active ? onResume(run) : undefined), [active]);
}
