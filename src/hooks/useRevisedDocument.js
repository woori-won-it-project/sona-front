import { useRef } from 'react';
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

  // 등록은 됐는데 재실험 시작만 실패한 문서. 같은 파일로 다시 누르면 다시 올리지 않고 시작만 다시 한다
  const registeredRef = useRef(null);
  const start = useMutation({
    retry: false,
    networkMode: 'always',
    mutationFn: async (file) => {
      if (!scope.mock) {
        // 실서버: 수정본 등록 → 재실험 시작. 11 화면에 넘길 인계 정보를 돌려준다
        const key = [
          scope.reviewId,
          scope.experimentId,
          file?.name,
          file?.size,
          file?.lastModified,
        ].join(':');
        const pending =
          registeredRef.current?.key === key ? registeredRef.current.document : undefined;
        try {
          const handoff = await startRevisedExperiment({
            reviewId: scope.reviewId,
            experimentId: scope.experimentId,
            file,
            participantCount: context.data?.participantCount ?? null,
            registered: pending,
          });
          registeredRef.current = null;
          return handoff;
        } catch (error) {
          if (error?.registered) registeredRef.current = { key, document: error.registered };
          throw error;
        }
      }
      if (!import.meta.env.DEV) throw { code: 'RERUN_WRITE_BLOCKED' };
      const { startMockRevisedDocument } = await import('@/api/mocks/revisedDocument');
      return startMockRevisedDocument({ ...scope, file });
    },
  });
  return { ...context, start };
}
