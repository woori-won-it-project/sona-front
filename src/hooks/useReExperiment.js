import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getReExperiment } from '@/api/reExperiment';
import { hasSavedExperimentResults } from '@/pages/personaConfigurationState';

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
    refetchInterval: ({ state }) =>
      state.status === 'success' &&
      (state.data?.status === 'RUNNING' ||
        (state.data?.status === 'COMPLETED' && !hasSavedExperimentResults(state.data)))
        ? mock
          ? 450
          : 2000
        : false,
  });

  const action = useMutation({
    mutationFn: async (start) => {
      if (import.meta.env.DEV && mock) {
        const api = await getMockApi();
        return start ? api.registerAndStart(scope) : api.retryExperiment(scope);
      }
      throw { code: 'RERUN_WRITE_BLOCKED' };
    },
    onSuccess: (result) => queryClient.setQueryData(queryKey, result),
    retry: false,
    networkMode: 'always',
  });

  async function submit(start) {
    if (submitting.current) return false;
    submitting.current = true;
    try {
      await action.mutateAsync(start);
      return true;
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
