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
  const canGenerate = import.meta.env.DEV && mock;
  const scope = { reviewId, experimentId };
  const cacheKey = [
    'document-revision',
    canGenerate ? ['mock', scenario, reportSource, personaSource, personaScenario] : 'server',
    reviewId,
    experimentId,
  ];

  async function getApi() {
    if (!canGenerate) return documentRevisionApi;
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
  return { scope, context, cacheKey, getApi, canGenerate };
}

export function useRevisionQuestion({ scope, cacheKey, getApi, canGenerate }, questionId) {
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
  const uncertain = generation.isError && generation.error?.code !== 'AI_GENERATION_FAILED';
  const generating = inFlight || generation.isPending || detail.data?.state === 'processing';
  const ready =
    canGenerate &&
    detail.isSuccess &&
    !detail.isFetching &&
    Boolean(detail.data?.original) &&
    !detail.data?.suggestion &&
    !generating &&
    !uncertain;

  async function generate() {
    if (!ready || dispatching.current || queryClient.isMutating(mutationFilter)) return;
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
    generate,
    check,
    failed: !uncertain && (generation.isError || detail.data?.state === 'failed'),
  };
}
