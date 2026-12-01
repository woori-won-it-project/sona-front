import { useQuery } from '@tanstack/react-query';

export function useReportVersions({
  reviewId,
  experimentId,
  mock,
  scenario,
  personaSource,
  personaScenario,
}) {
  return useQuery({
    queryKey: [
      'report-versions',
      reviewId,
      experimentId,
      mock ? [scenario, personaSource, personaScenario] : 'server',
    ],
    queryFn: async () => {
      // No completed-version listing endpoint is defined in the published contract.
      if (!import.meta.env.DEV || !mock) return { supported: false, versions: [] };
      if (scenario === 'numeric') {
        const { numericReportVersions } = await import('@/api/mocks/numericExperimentReport');
        return { supported: true, versions: numericReportVersions(reviewId) };
      }
      const { createMockAnalysisReportApi } = await import('@/api/mocks/analysisReport');
      return {
        supported: true,
        versions: await createMockAnalysisReportApi({
          scenario,
          personaSource,
          personaScenario,
        }).getVersions({
          reviewId,
          experimentId,
        }),
      };
    },
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnMount: 'always',
  });
}
