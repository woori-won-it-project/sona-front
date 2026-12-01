import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { analysisReportApi, isReportId } from '@/api/analysisReport';

/**
 * 08 개편 리포트 조회 (이슈 #43). 저장된 결과를 읽기만 하고 실험을 다시 돌리지 않는다.
 * mock 은 개발 환경에서만 쓴다 (?mock=1&scenario=notReady|error|legacy).
 */
export function useExperimentReport({ reviewId, experimentId, mock, scenario }) {
  const api = useMemo(() => {
    if (import.meta.env.DEV && mock && scenario === 'numeric') {
      return import('@/api/mocks/numericExperimentReport').then(
        ({ getNumericExperimentReport }) => ({
          getExperimentReport: getNumericExperimentReport,
        }),
      );
    }
    if (import.meta.env.DEV && mock)
      return import('@/api/mocks/experimentReport').then(({ createMockExperimentReportApi }) =>
        createMockExperimentReportApi({ scenario }),
      );
    return Promise.resolve(analysisReportApi);
  }, [mock, scenario]);
  return useQuery({
    queryKey: ['experiment-report', reviewId, experimentId, mock ? ['mock', scenario] : 'server'],
    enabled: isReportId(reviewId) && isReportId(experimentId),
    queryFn: async ({ signal }) =>
      (await api).getExperimentReport({ reviewId, experimentId }, signal),
    retry: false,
    staleTime: mock && scenario === 'numeric' ? 0 : 30000,
    refetchOnWindowFocus: false,
  });
}
