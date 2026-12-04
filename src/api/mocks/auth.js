const sessionKey = 'sona:dev-auth-session';

export const hasMockSession = () => globalThis.sessionStorage.getItem(sessionKey) === 'active';

export function getMockMember() {
  return hasMockSession() ? { name: '홍길동', employeeNumber: '32403332' } : null;
}

export async function loginMock({ employeeNumber, password }) {
  if (employeeNumber !== '32403332' || password !== 'Example9!') {
    throw { code: 'LOGIN_FAILED' };
  }
  globalThis.sessionStorage.setItem(sessionKey, 'active');
}

export function logoutMock() {
  const active = hasMockSession();
  globalThis.sessionStorage.removeItem(sessionKey);
  return active;
}
