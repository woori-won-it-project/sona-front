import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getCurrentMember } from '@/api/auth';
import { clearCurrentMember, currentMemberQueryOptions } from './useCurrentMember';

vi.mock('@/api/auth', () => ({ getCurrentMember: vi.fn() }));
vi.mock('@/api/mocks/auth', () => ({
  getMockMember: () => ({ name: '목업', employeeNumber: 'MOCK' }),
}));

let queryClient;

beforeEach(() => {
  queryClient = new QueryClient();
  vi.resetAllMocks();
});

afterEach(() => queryClient.clear());

it('shares a current member lookup and keeps server and mock account caches separate', async () => {
  const server = currentMemberQueryOptions(false);
  const mock = currentMemberQueryOptions(true);
  const member = { name: '사용자', employeeNumber: 'EMP001' };
  vi.mocked(getCurrentMember).mockResolvedValue(member);

  const results = await Promise.all([
    queryClient.fetchQuery(server),
    queryClient.fetchQuery(server),
    queryClient.fetchQuery(mock),
  ]);
  expect(results).toEqual([member, member, { name: '목업', employeeNumber: 'MOCK' }]);
  expect(getCurrentMember).toHaveBeenCalledTimes(1);

  await clearCurrentMember(queryClient, true);
  expect(queryClient.getQueryData(mock.queryKey)).toBeUndefined();
  expect(queryClient.getQueryData(server.queryKey)).toEqual(member);
});

it('cancels pending lookup and ignores the old response after switching accounts', async () => {
  const options = currentMemberQueryOptions(false);
  let finishPreviousRequest;
  vi.mocked(getCurrentMember).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishPreviousRequest = resolve;
      }),
  );
  const stale = queryClient.fetchQuery(options).catch((error) => error);
  const signal = vi.mocked(getCurrentMember).mock.calls[0][0];

  await clearCurrentMember(queryClient, false);
  expect(signal.aborted).toBe(true);
  expect(await stale).toBeInstanceOf(Error);

  const current = { name: '새 사용자', employeeNumber: 'EMP002' };
  vi.mocked(getCurrentMember).mockResolvedValueOnce(current);
  await queryClient.fetchQuery(options);
  finishPreviousRequest({ name: '이전 사용자', employeeNumber: 'EMP001' });

  expect(queryClient.getQueryData(options.queryKey)).toEqual(current);
});
