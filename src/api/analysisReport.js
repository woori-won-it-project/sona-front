import client from './client';

export const isReportId = (value) => /^[1-9]\d*$/.test(String(value ?? ''));

export function assertReportScope(report, { reviewId, experimentId }) {
  if (
    String(report?.reviewId) !== String(reviewId) ||
    String(report?.experimentId) !== String(experimentId)
  ) {
    throw { code: 'REPORT_CONTEXT_MISMATCH' };
  }
  return report;
}

export const analysisReportApi = {
  // 08 개편 리포트 (이슈 #43, 서버 #51): 요약·문항별·페르소나가 한 응답에 온다. 같은 경로의 예전 계약(getReport)과 별개
  async getExperimentReport(scope, signal) {
    const { data } = await client.get(
      `/experiments/${encodeURIComponent(scope.experimentId)}/report`,
      { signal },
    );
    const report = assertReportScope(data?.data, scope);
    if (!Array.isArray(report.questions) || !Array.isArray(report.personas) || !report.summary)
      throw { code: 'REPORT_DATA_MISMATCH' };
    return report;
  },
  async getReport(scope, signal) {
    const { data } = await client.get(
      `/experiments/${encodeURIComponent(scope.experimentId)}/report`,
      { signal },
    );
    return assertReportScope(data?.data, scope);
  },
  async getResponses({ experimentId }, signal) {
    const { data } = await client.get(
      `/experiments/${encodeURIComponent(experimentId)}/responses`,
      { signal },
    );
    return data?.data;
  },
  async getQuestion({ experimentId, questionId }, signal) {
    const { data } = await client.get(
      `/experiments/${encodeURIComponent(experimentId)}/questions/${encodeURIComponent(questionId)}/analysis`,
      { signal },
    );
    if (String(data?.data?.questionId) !== String(questionId))
      throw { code: 'REPORT_CONTEXT_MISMATCH' };
    return data.data;
  },
};
