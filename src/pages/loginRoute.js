import { replace } from 'react-router';

const SESSION_PROBE_TIMEOUT = 3000;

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
  return (await hasSession(client, request.signal)) ? replace('/reviews') : null;
}
