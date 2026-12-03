/**
 * 배포 뒤 열려 있던 탭이 옛 화면 조각(JS)을 못 불러오면(vite:preloadError) 페이지를 한 번만 새로 고친다 (sona-front #113).
 * 새로 고친 직후 또 실패하면 무한 반복하지 않게 sessionStorage 표시를 보고 멈춘다. 표시는 1분이 지나면 다시 새로 고칠 수 있다
 * (같은 탭에서 다음 배포를 만나는 경우).
 */
export const PRELOAD_RELOAD_KEY = 'sona:preload-reload-at';
export const PRELOAD_RELOAD_WINDOW_MS = 60_000;

export function reloadOnceAfterPreloadError(event, { storage, reload, now = Date.now() }) {
  let last;
  try {
    last = Number(storage?.getItem(PRELOAD_RELOAD_KEY));
  } catch {
    // 저장소를 못 쓰면 반복을 막을 수 없으므로 새로 고치지 않는다
    return false;
  }
  if (last && now - last < PRELOAD_RELOAD_WINDOW_MS) return false;
  try {
    storage.setItem(PRELOAD_RELOAD_KEY, String(now));
  } catch {
    return false;
  }
  // 오류를 화면으로 넘기지 않고 새로 고친다
  event?.preventDefault?.();
  reload();
  return true;
}

export function installPreloadRecovery(target = globalThis.window) {
  target?.addEventListener?.('vite:preloadError', (event) =>
    reloadOnceAfterPreloadError(event, {
      storage: globalThis.sessionStorage,
      reload: () => globalThis.location.reload(),
    }),
  );
}
