import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getReExperiment, restartRerun } from '@/api/reExperiment';
import { hasSavedExperimentResults } from '@/pages/personaConfigurationState';
import { reconnectInterval } from './statusPolling';
import { useResumeRefetch } from './useResumeRefetch';

export function useReExperiment({ scope, handoff, mock, scenario, mode }) {
  const queryClient = useQueryClient();
  const submitting = useRef(false);
  const mockApi = useRef(null);
  const queryKey = [
    'rerun',
    scope.reviewId,
    scope.experimentId,
    scope.documentVersion,
    mock ? ['mock', scenario] : 'server',
  ];

  async function getMockApi() {
    if (!import.meta.env.DEV || !mock) throw { code: 'RERUN_WRITE_BLOCKED' };
    if (scenario === 'numeric') {
      mockApi.current ??= import('@/api/mocks/numericReExperiment').then(
        ({ numericReExperiment }) => numericReExperiment,
      );
      return mockApi.current;
    }
    mockApi.current ??= import('@/api/mocks/reExperiment').then(({ createMockReExperimentApi }) =>
      createMockReExperimentApi(scenario),
    );
    return mockApi.current;
  }

  const experiment = useQuery({
    queryKey,
    queryFn: async ({ signal }) =>
      import.meta.env.DEV && mock
        ? (await getMockApi()).getExperiment(scope)
        : getReExperiment({ ...scope, participantCount: handoff.participantCount, signal }),
    enabled: (mock || Boolean(handoff)) && mode !== 'home',
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnMount: 'always',
    // 일시 오류는 끊지 않고 3초 → 6초 → 10초로 다시 읽는다. 확정 오류나 2분을 넘기면 멈춘다 (statusPolling)
    refetchInterval: (query) => {
      const { state } = query;
      if (state.status === 'error') return reconnectInterval(query);
      return state.data?.status === 'RUNNING' ||
        (state.data?.status === 'COMPLETED' && !hasSavedExperimentResults(state.data))
        ? mock
          ? 450
          : 2000
        : false;
    },
  });

  // 잠금·절전에서 돌아오면 폴링 간격을 기다리지 않고 바로 다시 읽는다
  useResumeRefetch(
    experiment.isError ||
      experiment.data?.status === 'RUNNING' ||
      (experiment.data?.status === 'COMPLETED' && !hasSavedExperimentResults(experiment.data)),
    experiment.refetch,
  );
  const action = useMutation({
    mutationFn: async (start) => {
      if (import.meta.env.DEV && mock) {
        const api = await getMockApi();
        return start ? api.registerAndStart(scope) : api.retryExperiment(scope);
      }
      // 실서버: 실패한 재실험은 같은 수정본·같은 기준 실험으로 재실험을 새로 시작한다 (새 실험 ID)
      if (!start && handoff?.parentExperimentId != null) {
        return restartRerun({
          reviewId: scope.reviewId,
          parentExperimentId: handoff.parentExperimentId,
        });
      }
      throw { code: 'RERUN_WRITE_BLOCKED' };
    },
    onSuccess: (result) => {
      // 목업은 같은 화면 상태를 바꾸고, 실서버는 새 실험 화면으로 옮긴다(호출한 쪽)
      if (mock) queryClient.setQueryData(queryKey, result);
    },
    retry: false,
    networkMode: 'always',
  });

  async function submit(start) {
    if (submitting.current) return false;
    submitting.current = true;
    try {
      // 시작 결과(실서버는 새 실험 ID)를 돌려준다. 실패면 false
      return (await action.mutateAsync(start)) ?? true;
    } catch {
      return false;
    } finally {
      submitting.current = false;
    }
  }

  async function check() {
    const result = await experiment.refetch({ cancelRefetch: false });
    if (result.isSuccess) action.reset();
  }

  return {
    experiment,
    submit,
    check,
    pending: action.isPending,
    actionError: action.error?.code,
    uncertain: mode == null && action.error?.code === 'ERR_NETWORK',
  };
}
