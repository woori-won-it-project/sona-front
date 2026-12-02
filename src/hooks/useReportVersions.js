import { useQuery } from '@tanstack/react-query';
import { listCompletedExperiments } from '@/api/experimentComparison';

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
    queryFn: async ({ signal }) => {
      if (!mock) {
        // 실서버: 이 검수의 완료된 실험 목록(GET /reviews/{id}/experiments, 회차 오름차순)
        return { supported: true, versions: await listCompletedExperiments({ reviewId, signal }) };
      }
      if (!import.meta.env.DEV) return { supported: false, versions: [] };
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
