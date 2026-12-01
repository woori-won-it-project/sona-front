import { useRef } from 'react';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { documentRevisionApi } from '@/api/documentRevision';

const queryOptions = { retry: false, refetchOnWindowFocus: false };

export function useDocumentRevision({
  reviewId,
  experimentId,
  mock,
  scenario,
  reportSource,
  personaSource,
  personaScenario,
}) {
  const mockApi = useRef(null);
  const useMock = import.meta.env.DEV && Boolean(mock);
  // 서버 수정 제안 API(sona-server #56)가 생겨 목업이 아니어도 만들 수 있다
  const canGenerate = true;
  const scope = { reviewId, experimentId };
  const cacheKey = [
    'document-revision',
    useMock ? ['mock', scenario, reportSource, personaSource, personaScenario] : 'server',
    reviewId,
    experimentId,
  ];

  async function getApi() {
    if (!useMock) return documentRevisionApi;
    mockApi.current ??= import('@/api/mocks/documentRevision').then(
      ({ createMockDocumentRevisionApi }) =>
        createMockDocumentRevisionApi(scenario, { reportSource, personaSource, personaScenario }),
    );
    return mockApi.current;
  }

  const context = useQuery({
    ...queryOptions,
    queryKey: [...cacheKey, 'context'],
    queryFn: async ({ signal }) => (await getApi()).getContext({ ...scope, signal }),
  });
  return { scope, context, cacheKey, getApi, canGenerate, useMock };
}

/** 결과가 확실한 실패. 이 밖의 오류(시간 초과·연결 끊김)는 서버에 저장됐을 수 있어 다시 조회해 확인한다 */
const DEFINITE_FAILURES = [
  'AI_GENERATION_FAILED',
  'AI_CALL_FAILED',
  'REVISION_GENERATION_FAILED',
  'REVISION_SOURCE_UNAVAILABLE',
  'REPORT_NOT_READY',
  'NOT_FOUND',
];

export function useRevisionQuestion({ scope, cacheKey, getApi, canGenerate, useMock }, questionId) {
  const queryClient = useQueryClient();
  const dispatching = useRef(false);
  const questionScope = { ...scope, questionId };
  const queryKey = [...cacheKey, 'question', questionId];
  const detail = useQuery({
    ...queryOptions,
    queryKey,
    queryFn: async ({ signal }) => (await getApi()).getDetail({ ...questionScope, signal }),
    enabled: canGenerate,
    refetchOnMount: 'always',
    refetchInterval: ({ state }) => (state.data?.state === 'processing' ? 600 : false),
  });
  const mutationFilter = { mutationKey: [...queryKey, 'generate'], exact: true };
  const inFlight = useIsMutating(mutationFilter) > 0;
  const generation = useMutation({
    mutationKey: mutationFilter.mutationKey,
    retry: false,
    networkMode: 'always',
    mutationFn: async () => {
      if (!canGenerate) throw { code: 'REVISION_WRITE_BLOCKED' };
      return (await getApi()).generate(questionScope);
    },
    onSuccess: (result) => queryClient.setQueryData(queryKey, result),
  });
  const uncertain = generation.isError && !DEFINITE_FAILURES.includes(generation.error?.code);
  const generating = inFlight || generation.isPending || detail.data?.state === 'processing';
  const canRun =
    canGenerate &&
    detail.isSuccess &&
    !detail.isFetching &&
    Boolean(detail.data?.original) &&
    !generating &&
    !uncertain;
  const ready = canRun && !detail.data?.suggestion;
  // 다시 만들기는 서버만 (서버는 같은 행을 새 제안으로 바꾼다. 개발 목업은 한 번만 만든다)
  const canRegenerate = canRun && Boolean(detail.data?.suggestion) && !useMock;

  async function generate() {
    if (!(ready || canRegenerate) || dispatching.current || queryClient.isMutating(mutationFilter))
      return;
    dispatching.current = true;
    try {
      await generation.mutateAsync();
    } catch {
      // The mutation retains the error and the last successfully queried source.
    } finally {
      dispatching.current = false;
    }
  }

  async function check() {
    const result = await detail.refetch({ cancelRefetch: false });
    if (result.isSuccess && ['processing', 'saved', 'failed'].includes(result.data.state)) {
      generation.reset();
    }
  }

  return {
    detail,
    generating,
    uncertain,
    ready,
    canRegenerate,
    generate,
    check,
    errorCode: generation.isError ? (generation.error?.code ?? null) : null,
    failed: !uncertain && (generation.isError || detail.data?.state === 'failed'),
  };
}
