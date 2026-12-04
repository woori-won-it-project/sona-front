// 개발용 예시 프로필 이미지. 실제 서버는 S3 presigned URL(1시간 유효)을 준다
import mockProfileImage from '@/assets/persona-portraits/korean-3d/kr-1-11.png';

const sessionKey = 'sona:dev-auth-session';

export const hasMockSession = () => globalThis.sessionStorage.getItem(sessionKey) === 'active';

export function getMockMember() {
  return hasMockSession()
    ? { name: '홍길동', employeeNumber: '32403332', profileImageUrl: mockProfileImage }
    : null;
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
