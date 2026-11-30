import { useMutation, useQuery } from '@tanstack/react-query';
import { getRevisedDocumentContext } from '@/api/revisedDocument';

export function useRevisedDocument(scope) {
  const context = useQuery({
    queryKey: [
      'revised-document',
      scope.mock ? 'mock' : 'server',
      scope.reviewId,
      scope.experimentId,
      scope.scenario,
      scope.personaSource,
      scope.personaScenario,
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

  const start = useMutation({
    retry: false,
    networkMode: 'always',
    mutationFn: async (file) => {
      if (!import.meta.env.DEV || !scope.mock) throw { code: 'RERUN_WRITE_BLOCKED' };
      const { startMockRevisedDocument } = await import('@/api/mocks/revisedDocument');
      return startMockRevisedDocument({ ...scope, file });
    },
  });
  return { ...context, start };
}
