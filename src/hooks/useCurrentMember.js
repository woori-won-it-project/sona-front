import { useQuery } from '@tanstack/react-query';
import { getCurrentMember } from '@/api/auth';

const memberKey = ['current-member'];

function currentMemberKey(mock) {
  return [...memberKey, mock ? 'mock' : 'server'];
}

export async function clearCurrentMember(queryClient, mock) {
  const filters = { queryKey: currentMemberKey(mock), exact: true };
  await queryClient.cancelQueries(filters);
  queryClient.removeQueries(filters);
}

export function currentMemberQueryOptions(mockEnabled) {
  return {
    queryKey: currentMemberKey(mockEnabled),
    async queryFn({ signal }) {
      if (mockEnabled) return (await import('@/api/mocks/auth')).getMockMember();
      return getCurrentMember(signal);
    },
    staleTime: 30_000,
    refetchOnWindowFocus: 'always',
    retry: false,
  };
}

export function useCurrentMember(mock, enabled) {
  return useQuery({
    ...currentMemberQueryOptions(import.meta.env.DEV && mock),
    enabled,
  });
}
