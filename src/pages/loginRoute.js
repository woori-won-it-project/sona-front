import { replace } from 'react-router';

const SESSION_PROBE_TIMEOUT = 3000;
const fallbackOrigin = 'http://localhost';

/**
 * 로그인 뒤 돌아갈 화면 (returnTo). 같은 사이트 안의 경로만 받는다: 다른 사이트(//evil, https://…)·로그인 화면 자체는 null.
 * 경로·검색어·해시만 남겨 돌려준다.
 */
export function safeReturnPath(value, origin = globalThis.location?.origin ?? fallbackOrigin) {
  if (typeof value !== 'string' || !value.startsWith('/') || /^\/[/\\]/.test(value)) return null;
  try {
    const target = new URL(value, origin);
    if (target.origin !== new URL(origin).origin) return null;
    if (target.pathname === '/login' || target.pathname === '/') return null;
    return target.pathname + target.search + target.hash;
  } catch {
    return null;
  }
}

/** 세션이 끝나 로그인 화면으로 보낼 때: 지금 화면을 returnTo 로 붙인다 (로그인 뒤 그 화면으로 돌아온다) */
export function loginPathFor(location = globalThis.location) {
  const current = location
    ? safeReturnPath(
        location.pathname + (location.search ?? '') + (location.hash ?? ''),
        location.origin,
      )
    : null;
  return current ? '/login?' + new URLSearchParams({ returnTo: current }) : '/login';
}

/** 로그인에 성공했거나 이미 로그인한 경우 갈 화면: 안전한 returnTo, 없으면 검수 목록 */
export function loginDestination(search, mock = false) {
  if (mock) return '/reviews?mock=1';
  return safeReturnPath(new URLSearchParams(search).get('returnTo')) ?? '/reviews';
}

/**
 * 로그인 상태인지 인증이 필요한 가벼운 조회로 확인한다 (sona-front #113). 접근 토큰이 만료됐으면 client 가 한 번 갱신해 본다.
 * 401·네트워크 오류·시간 초과는 모두 로그인 안 됨으로 본다 (로그인 화면을 그대로 보여 준다).
 */
export async function hasSession(client, signal) {
  try {
    await client.get('/reviews', { signal, timeout: SESSION_PROBE_TIMEOUT });
    return true;
  } catch {
    return false;
  }
}

/**
 * /login 진입: 이미 로그인했으면 검수 목록(/reviews)으로 보낸다. `/` 는 늘 /login 으로 보내므로 함께 처리된다.
 * mock(개발용 ?mock=1)은 목 세션으로 판단한다.
 */
export async function loginLoader({ request, dev, client, mockSession }) {
  const mock = dev && new URL(request.url).searchParams.get('mock') === '1';
  if (mock) {
    return (await mockSession()) ? replace('/reviews?mock=1') : null;
  }
  return (await hasSession(client, request.signal))
    ? replace(loginDestination(new URL(request.url).search))
    : null;
}
