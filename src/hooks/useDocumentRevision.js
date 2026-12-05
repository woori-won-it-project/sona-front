import { useEffect, useRef } from 'react';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { reconnectInterval } from './statusPolling';
import { useResumeRefetch } from './useResumeRefetch';
import { REVISION_POLL_MS, documentRevisionApi } from '@/api/documentRevision';
import { canSelectRevisionQuestion } from '@/pages/documentRevisionState';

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
    // 목록의 "만드는 중" 표시 (sona-server #114 generationStatus) 가 끝날 때까지 다시 읽는다.
    // 그동안(또는 아직 못 읽음) 난 일시 오류는 3초 → 6초 → 10초로 다시 읽고, 확정 오류나 2분을 넘기면 멈춘다 (statusPolling)
    refetchInterval: (query) => {
      const { state } = query;
      const generating = state.data?.questions?.some(({ generating }) => generating);
      if (state.status === 'error')
        return state.data == null || generating ? reconnectInterval(query) : false;
      return generating ? (useMock ? 600 : REVISION_POLL_MS) : false;
    },
  });
  const queryClient = useQueryClient();
  const bulkRef = useRef(false);
  const bulkKey = [...cacheKey, 'bulk'];
  const bulkInFlight = useIsMutating({ mutationKey: bulkKey, exact: true }) > 0;
  const individualFilter = {
    mutationKey: [...cacheKey, 'question'],
    predicate: ({ options }) => options.mutationKey?.at(-1) === 'generate',
  };
  const individualInFlight = useIsMutating(individualFilter) > 0;
  const bulk = useMutation({
    mutationKey: bulkKey,
    retry: false,
    networkMode: 'always',
    mutationFn: async (questions) => {
      const api = await getApi();
      const latest = await api.getContext(scope);
      const selectedIds = new Set(questions.map(({ questionId }) => questionId));
      const targets = latest.questions.filter(
        (question) => selectedIds.has(question.questionId) && canSelectRevisionQuestion(question),
      );
      const items = [];
      const excluded = [];
      for (const { questionId, generationStatus } of targets) {
        if (generationStatus !== 'FAILED') {
          items.push({ questionId: Number(questionId) });
          continue;
        }
        const current = await api.getDetail({ ...scope, questionId }).catch(() => null);
        if (
          current?.state === 'failed' &&
          current.jobId &&
          current.original &&
          !current.suggestion
        ) {
          items.push({ questionId: Number(questionId), failedJobId: current.jobId });
        } else {
          excluded.push({ questionId, outcome: 'RECHECK' });
        }
      }
      const results = items.length ? await api.generateBulk({ ...scope, items }) : [];
      return [...results, ...excluded];
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: cacheKey }),
  });

  async function generateBulk(questions) {
    if (
      !questions.length ||
      bulkRef.current ||
      queryClient.isMutating({ mutationKey: bulkKey, exact: true }) ||
      queryClient.isMutating(individualFilter) ||
      bulk.isError
    )
      return;
    bulkRef.current = true;
    try {
      await bulk.mutateAsync(questions);
    } catch {
      // The list is re-read on settlement. Wait for explicit confirmation before another POST.
    } finally {
      bulkRef.current = false;
    }
  }

  async function checkBulk() {
    const result = await context.refetch({ cancelRefetch: false });
    if (result.isSuccess) bulk.reset();
  }

  // 잠금·절전에서 돌아오면 폴링 간격을 기다리지 않고 바로 다시 읽는다 (refetchInterval 과 같은 조건, 목업 포함)
  useResumeRefetch(
    context.isError || Boolean(context.data?.questions?.some(({ generating }) => generating)),
    context.refetch,
  );
  const bulkTargets = bulkInFlight ? (bulk.variables ?? []) : [];
  return {
    scope,
    context,
    cacheKey,
    getApi,
    canGenerate,
    useMock,
    bulk,
    bulkInFlight,
    bulkTargets,
    individualInFlight,
    generateBulk,
    checkBulk,
  };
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

export function useRevisionQuestion(revision, questionId) {
  const { scope, cacheKey, getApi, canGenerate, useMock, bulkInFlight, bulkTargets } = revision;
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
    // 서버는 만들기를 202 로 접수하고 뒤에서 만든다 (sona-server #114). 만드는 중이면 2초마다 상세를 다시 읽는다.
    // 만드는 중(또는 아직 못 읽음)에 난 일시 오류는 3초 → 6초 → 10초로 다시 읽는다 (statusPolling)
    refetchInterval: (query) => {
      const { state } = query;
      const processing = state.data?.state === 'processing';
      if (state.status === 'error')
        return state.data == null || processing ? reconnectInterval(query) : false;
      return processing ? (useMock ? 600 : REVISION_POLL_MS) : false;
    },
  });
  useResumeRefetch(detail.isError || detail.data?.state === 'processing', detail.refetch);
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
    onSuccess: (result) => {
      queryClient.setQueryData(queryKey, result);
      void queryClient.invalidateQueries({ queryKey: [...cacheKey, 'context'], exact: true });
    },
  });
  // 작업이 끝나면(만드는 중 → 저장·실패) 목록의 제안 표시도 새로 읽는다
  const currentState = detail.data?.state ?? null;
  const contextKey = JSON.stringify(cacheKey);
  const previousState = useRef(null);
  useEffect(() => {
    if (previousState.current === 'processing' && currentState !== 'processing') {
      void queryClient.invalidateQueries({
        queryKey: [...JSON.parse(contextKey), 'context'],
        exact: true,
      });
    }
    previousState.current = currentState;
  }, [contextKey, currentState, queryClient]);
  const uncertain = generation.isError && !DEFINITE_FAILURES.includes(generation.error?.code);
  const generating =
    inFlight ||
    generation.isPending ||
    detail.data?.state === 'processing' ||
    bulkTargets.some((question) => question.questionId === questionId);
  const canRun =
    canGenerate &&
    detail.isSuccess &&
    !detail.isFetching &&
    Boolean(detail.data?.original) &&
    !generating &&
    !bulkInFlight &&
    !uncertain;
  const ready = canRun && !detail.data?.suggestion;

  async function generate() {
    if (
      !ready ||
      dispatching.current ||
      queryClient.isMutating(mutationFilter) ||
      queryClient.isMutating({ mutationKey: [...cacheKey, 'bulk'], exact: true })
    )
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
    generate,
    check,
    // 서버 작업 실패(generation.failureCode)가 요청 오류보다 뒤에 알게 된 결과라 먼저 본다
    errorCode:
      (detail.data?.state === 'failed' ? detail.data.failureCode : null) ??
      (generation.isError ? (generation.error?.code ?? null) : null),
    failed: !uncertain && (generation.isError || detail.data?.state === 'failed'),
  };
}
