import { useMutation, useQuery } from '@tanstack/react-query';
import { getRevisedDocumentContext, startRevisedExperiment } from '@/api/revisedDocument';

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
      if (!scope.mock) {
        // 실서버: 수정본 등록 → 재실험 시작. 11 화면에 넘길 인계 정보를 돌려준다
        return startRevisedExperiment({
          reviewId: scope.reviewId,
          experimentId: scope.experimentId,
          file,
          participantCount: context.data?.participantCount ?? null,
        });
      }
      if (!import.meta.env.DEV) throw { code: 'RERUN_WRITE_BLOCKED' };
      const { startMockRevisedDocument } = await import('@/api/mocks/revisedDocument');
      return startMockRevisedDocument({ ...scope, file });
    },
  });
  return { ...context, start };
}
