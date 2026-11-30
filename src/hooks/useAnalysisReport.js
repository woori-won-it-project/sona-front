import { useEffect, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { analysisReportApi, assertReportScope, isReportId } from '@/api/analysisReport';
import { readReportModel, validateQuestionAnalysis } from '@/pages/analysisReportState';
import { availableReportVersions } from '@/components/reports/reportVersions';

export function useAnalysisReport({
  reviewId,
  experimentId,
  questionId,
  mock,
  scenario,
  personaSource,
  personaScenario,
}) {
  const retryInFlight = useRef(false);
  const scopeEpoch = useRef(0);
  useEffect(() => {
    scopeEpoch.current += 1;
    return () => {
      scopeEpoch.current += 1;
    };
  }, [reviewId, experimentId, mock, scenario, personaSource, personaScenario]);
  const api = useMemo(() => {
    if (import.meta.env.DEV && mock)
      return import('@/api/mocks/analysisReport').then(({ createMockAnalysisReportApi }) =>
        createMockAnalysisReportApi({ scenario, personaSource, personaScenario }),
      );
    return Promise.resolve(analysisReportApi);
  }, [mock, scenario, personaSource, personaScenario]);
  const scope = { reviewId, experimentId };
  const key = [
    'analysis-report',
    reviewId,
    experimentId,
    mock ? ['mock', scenario, personaSource, personaScenario] : 'server',
  ];
  const options = { retry: false, staleTime: 30000, refetchOnWindowFocus: false };
  const report = useQuery({
    ...options,
    ...(mock ? { refetchOnMount: 'always' } : {}),
    queryKey: [...key, 'report'],
    enabled: isReportId(reviewId) && isReportId(experimentId),
    queryFn: async ({ signal }) => {
      const source = await api;
      const value = assertReportScope(await source.getReport(scope, signal), scope);
      // The published contract has no version-list endpoint. Only the queried round is known.
      let versions = [];
      try {
        versions = source.getVersions
          ? availableReportVersions(await source.getVersions(scope), value)
          : [];
      } catch {
        /* Modal query exposes version-list errors separately. */
      }
      return {
        ...value,
        versions: versions.length
          ? versions
          : [{ reviewId, experimentId, roundNumber: value.roundNumber }],
      };
    },
  });
  const responses = useQuery({
    ...options,
    queryKey: [...key, 'responses'],
    enabled: report.isSuccess,
    queryFn: async ({ signal }) => (await api).getResponses(scope, signal),
  });
  const model = useMemo(
    () =>
      report.isSuccess && responses.isSuccess ? readReportModel(report.data, responses.data) : null,
    [report.isSuccess, report.data, responses.isSuccess, responses.data],
  );
  const selected = model?.questions?.find((q) => String(q.questionId) === String(questionId));
  const analysis = useQuery({
    ...options,
    queryKey: [...key, 'question', questionId],
    enabled: model?.valid === true && Boolean(selected),
    queryFn: async ({ signal }) => {
      const detail = await (await api).getQuestion({ ...scope, questionId }, signal);
      if (!validateQuestionAnalysis(detail, selected, model.byQuestion.get(String(questionId))))
        throw { code: 'REPORT_DATA_MISMATCH' };
      return detail;
    },
  });
  async function retry() {
    if (retryInFlight.current || report.isFetching || responses.isFetching) return;
    retryInFlight.current = true;
    const startedInScope = scopeEpoch.current;
    try {
      const next = await report.refetch({ cancelRefetch: false });
      if (next.isSuccess && startedInScope === scopeEpoch.current)
        await responses.refetch({ cancelRefetch: false });
    } finally {
      retryInFlight.current = false;
    }
  }
  return { report, responses, analysis, model, selected, retry };
}
