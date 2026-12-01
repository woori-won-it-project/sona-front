import { analysisReportApi, isReportId } from './analysisReport';

export const documentRevisionApi = {
  async getContext(scope) {
    const report = await analysisReportApi.getReport(scope, scope.signal);
    if (
      !Array.isArray(report.questionSummaries) ||
      report.questionSummaries.some(
        (question) =>
          !isReportId(question?.questionId) || typeof question.questionText !== 'string',
      ) ||
      new Set(report.questionSummaries.map(({ questionId }) => String(questionId))).size !==
        report.questionSummaries.length
    ) {
      throw { code: 'REVISION_QUESTIONS_UNAVAILABLE' };
    }
    return {
      available: true,
      questions: report.questionSummaries.map(({ questionId, questionText }, index) => ({
        questionId: String(questionId),
        questionText,
        number: index + 1,
      })),
    };
  },
};
