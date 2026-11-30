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
