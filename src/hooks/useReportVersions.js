import { useQuery } from '@tanstack/react-query';

export function useReportVersions({ reviewId, experimentId, mock, scenario }) {
  return useQuery({
    queryKey: ['report-versions', reviewId, experimentId, mock ? scenario : 'server'],
    queryFn: async () => {
      // No completed-version listing endpoint is defined in the published contract.
      if (!import.meta.env.DEV || !mock) return { supported: false, versions: [] };
      const { createMockAnalysisReportApi } = await import('@/api/mocks/analysisReport');
      return {
        supported: true,
        versions: await createMockAnalysisReportApi({ scenario }).getVersions({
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
