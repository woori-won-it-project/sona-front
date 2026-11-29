import { useQuery } from '@tanstack/react-query';
import { getRevisedDocumentContext } from '@/api/revisedDocument';

export function useRevisedDocument(scope) {
  return useQuery({
    queryKey: [
      'revised-document',
      scope.mock ? 'mock' : 'server',
      scope.reviewId,
      scope.experimentId,
      scope.scenario,
    ],
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      if (scope.mock && import.meta.env.DEV) {
        const { getMockRevisedContext } = await import('@/api/mocks/revisedDocument');
        return getMockRevisedContext(scope);
      }
      return getRevisedDocumentContext({ ...scope, signal });
    },
  });
}
