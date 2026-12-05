import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  hasApprovedSelection,
  personaExperimentApi,
  readApprovedQuestions,
} from '@/api/personaExperiment';
import { useResumeRefetch } from './useResumeRefetch';

export function usePersonaExperiment({
  reviewId,
  mock,
  scenario,
  answersRequested,
  experimentId,
  uncertain,
  approvalMock,
}) {
  const mockApi = useRef(null);
  const queryClient = useQueryClient();
  // 실서버는 페르소나 저장·실험 시작 API 로 실행한다 (이슈 #59 후속). 목업 실행은 개발 환경에서만
  const canExecute = mock ? import.meta.env.DEV : true;
  const scope = [
    'persona-experiment',
    reviewId,
    mock ? ['mock', scenario, approvalMock] : 'server',
  ];
  const queryOptions = { retry: false, refetchOnWindowFocus: false };

  async function getMockApi() {
    if (!canExecute) throw { code: 'PERSONA_EXPERIMENT_WRITE_BLOCKED' };
    mockApi.current ??= import('@/api/mocks/personaExperiment').then(
      async ({ createMockPersonaExperimentApi }) => {
        const base = createMockPersonaExperimentApi(scenario);
        if (!approvalMock) return base;
        const { createMockQuestionApprovalApi } = await import('@/api/mocks/questionApproval');
        const approval = createMockQuestionApprovalApi(approvalMock);
        return {
          ...base,
          async getReview(input) {
            const [document, review] = await Promise.all([
              base.getReview(input),
              approval.getReview(input),
            ]);
            return { ...document, ...review };
          },
          listQuestions: approval.list,
          getQuestion: approval.detail,
        };
      },
    );
    return mockApi.current;
  }

  async function getApi() {
    return mock ? getMockApi() : personaExperimentApi;
  }

  const recovery = useQuery({
    ...queryOptions,
    queryKey: [...scope, 'mock-recovery'],
    // 실서버에는 진행 중 실험을 찾는 API 가 없어 목업에서만 복구한다 (목업 저장소를 실서버 화면이 읽지 않게)
    queryFn: async () => (mock ? (await getMockApi()).findExperiment({ reviewId }) : null),
    enabled: mock && Boolean(reviewId),
  });
  // 실서버: 검수 상세의 진행 중 첫 실험(activeExperiment)으로 진행 화면을 복원한다. 설정 화면의 review 조회와 캐시를 함께 쓴다
  const serverRecovery = useQuery({
    ...queryOptions,
    queryKey: [...scope, 'review'],
    queryFn: async ({ signal }) => (await getApi()).getReview({ reviewId, signal }),
    enabled: !mock && Boolean(reviewId) && experimentId == null && !uncertain,
  });
  const serverActive =
    !mock && serverRecovery.isSuccess && !serverRecovery.isFetching
      ? serverRecovery.data?.activeExperiment
      : null;
  const restoredId = mock
    ? !uncertain && recovery.isSuccess && !recovery.isFetching
      ? recovery.data?.experimentId
      : null
    : !uncertain &&
        serverActive?.experimentType === 'INITIAL' &&
        Number.isSafeInteger(serverActive.experimentId)
      ? serverActive.experimentId
      : null;
  const currentExperimentId = uncertain ? null : (experimentId ?? restoredId ?? null);
  const configuring = currentExperimentId == null && !uncertain;

  const review = useQuery({
    ...queryOptions,
    queryKey: [...scope, 'review'],
    queryFn: async ({ signal }) => (await getApi()).getReview({ reviewId, signal }),
    enabled: Boolean(reviewId) && configuring,
  });
  const canConfigure = review.isSuccess && review.data?.currentStep === 'PERSONA_SELECT';
  const questions = useQuery({
    ...queryOptions,
    queryKey: [...scope, 'questions'],
    queryFn: async ({ signal }) => (await getApi()).listQuestions({ reviewId, signal }),
    enabled: configuring && canConfigure,
  });
  const approved = questions.isSuccess && hasApprovedSelection(questions.data);
  const catalog = useQuery({
    ...queryOptions,
    queryKey: [...scope, 'catalog'],
    queryFn: async ({ signal }) => (await getApi()).listPersonas({ signal }),
    enabled: configuring && canConfigure && approved,
  });
  const answers = useQuery({
    ...queryOptions,
    queryKey: [
      ...scope,
      'answers',
      questions.data?.map(({ questionId, status }) => [questionId, status]),
    ],
    queryFn: async ({ signal }) =>
      readApprovedQuestions(await getApi(), { reviewId, questions: questions.data, signal }),
    enabled: configuring && canConfigure && approved && !questions.isFetching && answersRequested,
  });
  const experiment = useQuery({
    ...queryOptions,
    queryKey: [...scope, 'status', currentExperimentId],
    queryFn: async ({ signal }) => {
      const api = await getApi();
      const read = mock ? api.getExperiment : api.getInitialExperiment;
      return read({ reviewId, experimentId: currentExperimentId, signal });
    },
    enabled: currentExperimentId != null,
    refetchInterval: ({ state }) => {
      const errorStatus = state.error?.status;
      const transientError =
        state.status === 'error' &&
        state.error?.code !== 'EXPERIMENT_CONTEXT_MISMATCH' &&
        (errorStatus == null || errorStatus === 408 || errorStatus === 429 || errorStatus >= 500);
      const awaitingResults =
        state.data?.status === 'COMPLETED' && state.data.resultsSaved !== true;
      const shouldPoll =
        state.status === 'error'
          ? transientError
          : state.data?.status === 'RUNNING' || awaitingResults;
      return shouldPoll ? (mock ? 450 : 2000) : false;
    },
  });
  // 잠금·절전에서 돌아오면 폴링 간격을 기다리지 않고 바로 다시 읽는다
  useResumeRefetch(
    currentExperimentId != null &&
      (experiment.isError ||
        experiment.data?.status === 'RUNNING' ||
        (experiment.data?.status === 'COMPLETED' && experiment.data.resultsSaved !== true)),
    experiment.refetch,
  );
  const execution = useMutation({
    mutationFn: async ({ conditions, retryId }) => {
      const api = await getApi();
      return retryId == null
        ? api.startExperiment({ reviewId, conditions })
        : api.retryExperiment({ reviewId, experimentId: retryId });
    },
    retry: false,
    networkMode: 'always',
  });

  /** 검수 상세를 캐시와 상관없이 다시 읽는다. 진행 화면 복원(serverRecovery)과 같은 캐시를 갱신한다 (이슈 #210) */
  async function reloadReview() {
    return queryClient.fetchQuery({
      queryKey: [...scope, 'review'],
      queryFn: async ({ signal }) => (await getApi()).getReview({ reviewId, signal }),
      staleTime: 0,
      retry: false,
    });
  }

  return {
    review,
    reloadReview,
    questions,
    approved,
    catalog,
    answers,
    experiment,
    currentExperimentId,
    recovery,
    serverRecovery,
    canExecute,
    executing: execution.isPending,
    execute: execution.mutateAsync,
  };
}
