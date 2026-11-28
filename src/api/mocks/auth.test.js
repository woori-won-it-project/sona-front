import { afterEach, expect, it, vi } from 'vitest';
import { hasMockSession, loginMock, logoutMock } from './auth';

afterEach(() => vi.unstubAllGlobals());

it('stores only a session marker for the example account and removes it at logout', async () => {
  const storage = new Map();
  vi.stubGlobal('sessionStorage', {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  });

  expect(hasMockSession()).toBe(false);
  await expect(loginMock({ employeeNumber: '32403332', password: 'Wrong9!' })).rejects.toEqual({
    code: 'LOGIN_FAILED',
  });
  expect(storage.size).toBe(0);

  await loginMock({ employeeNumber: '32403332', password: 'Example9!' });
  expect(hasMockSession()).toBe(true);
  expect([...storage.values()]).toEqual(['active']);
  expect(logoutMock()).toBe(true);
  expect(hasMockSession()).toBe(false);
  expect(logoutMock()).toBe(false);
});
