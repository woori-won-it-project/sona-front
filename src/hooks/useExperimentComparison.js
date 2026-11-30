import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getExperimentComparison } from '@/api/experimentComparison';

export function useExperimentComparison({
  scope,
  mock,
  scenario,
  personaSource,
  personaScenario,
  enabled,
}) {
  const mockApi = useRef(null);
  return useQuery({
    queryKey: [
      'experiment-comparison',
      scope.reviewId,
      scope.baselineExperimentId,
      scope.targetExperimentId,
      mock ? ['mock', scenario, personaSource, personaScenario] : 'server',
    ],
    queryFn: async ({ signal }) => {
      if (import.meta.env.DEV && mock) {
        mockApi.current ??= import('@/api/mocks/experimentComparison').then(
          ({ createMockExperimentComparison }) =>
            createMockExperimentComparison(scenario, { personaSource, personaScenario }),
        );
        return (await mockApi.current)(scope, signal);
      }
      return getExperimentComparison(scope, signal);
    },
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
