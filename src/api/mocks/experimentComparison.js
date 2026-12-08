import { readComparison } from '../experimentComparison';
import { getNumericReview } from './numericReview';
import { sameNumericConditions, numericStats } from '@/utils/numericExperiment';
import { createMockAnalysisReportApi } from './analysisReport';

const experiments = {
  1301: {
    1: { roundNumber: 1, correctCount: 8, incorrectCount: 4, undeterminedCount: 2 },
    2: { roundNumber: 2, correctCount: 12, incorrectCount: 2, undeterminedCount: 0 },
    3: { roundNumber: 3, correctCount: 10, incorrectCount: 4, undeterminedCount: 0 },
    4: { roundNumber: 4, status: 'RUNNING' },
    5: { roundNumber: 5, conditions: 'different' },
  },
  1302: {
    11: { roundNumber: 1, correctCount: 5, incorrectCount: 1, undeterminedCount: 0 },
    12: { roundNumber: 2, correctCount: 6, incorrectCount: 0, undeterminedCount: 0 },
  },
};

const excerpts = {
  1: '보장 개시일 이후 진단받은 경우 지급 기준을 확인합니다.',
  2: '보장 개시일 이후 진단이 확정되고 약관에서 정한 치료를 받은 경우에 지급합니다.',
  3: '진단확정과 치료 시행이 모두 필요합니다. 지급 횟수와 면책은 약관의 해당 조항을 확인해 주세요.',
};

function compareNumericRuns(scope) {
  const { reviewId, baselineExperimentId, targetExperimentId } = scope;
  const { runs } = getNumericReview(reviewId);
  const before = runs[baselineExperimentId];
  const after = runs[targetExperimentId];
  if (before?.status !== 'COMPLETED' || after?.status !== 'COMPLETED')
    throw { code: 'EXPERIMENT_NOT_COMPLETED' };
  if (!sameNumericConditions(before, after)) throw { code: 'INVALID_REQUEST' };
  function version(run) {
    const { counts, rates } = numericStats(run.result.records);
    return {
      experimentId: run.version,
      roundNumber: run.version,
      correctCount: counts.CORRECT,
      incorrectCount: counts.INCORRECT,
      criticalCount: counts.CRITICAL_INCORRECT,
      rates: {
        correctCount: rates.CORRECT,
        incorrectCount: rates.INCORRECT,
        criticalCount: rates.CRITICAL_INCORRECT,
      },
    };
  }
  const comparison = readComparison(
    { reviewId, baseline: version(before), target: version(after) },
    scope,
  );
  const rate = (run, id) =>
    numericStats(run.result.records.filter((row) => row.questionId === id)).rates
      .CRITICAL_INCORRECT;
  const rows = before.questions.map((item) => ({
    questionId: item.questionId,
    clauseId: item.clause,
    page: item.page,
    clause: item.clause,
    before: item.original,
    after: after.affected.includes(item.questionId) ? item.suggestion : item.original,
    revised: after.affected.includes(item.questionId),
    result: {
      before: Number(rate(before, item.questionId).toFixed(1)),
      after: Number(rate(after, item.questionId).toFixed(1)),
      metric: '치명적 오답률',
    },
  }));
  return { ...comparison, rows };
}

export function createMockExperimentComparison(scenario, options) {
  let failed = false;
  const reports = createMockAnalysisReportApi({ scenario, ...options });
  const fixtureReports = ['versions', 'version-filter', 'retest-risk', 'question-ids'].includes(
    scenario,
  );
  return async (scope, signal) => {
    await new Promise((resolve) => setTimeout(resolve, 380));
    signal?.throwIfAborted();
    if (scenario === 'numeric') return compareNumericRuns(scope);
    if (scenario === 'error' && !failed) {
      failed = true;
      throw { code: 'ERR_NETWORK' };
    }
    const { reviewId, baselineExperimentId, targetExperimentId } = scope;
    const baselineScope = { reviewId, experimentId: baselineExperimentId };
    const targetScope = { reviewId, experimentId: targetExperimentId };
    if (reports.getRerun(baselineScope) || reports.getRerun(targetScope)) {
      const [baseline, target, baselineRows, targetRows] = await Promise.all([
        reports.getReport(baselineScope, signal),
        reports.getReport(targetScope, signal),
        reports.getResponses(baselineScope, signal),
        reports.getResponses(targetScope, signal),
      ]);
      const questions = (report) =>
        JSON.stringify(
          report.questionSummaries.map(({ questionId, questionText, referenceAnswer }) => [
            questionId,
            questionText,
            referenceAnswer,
          ]),
        );
      const personas = (rows) =>
        JSON.stringify(
          rows.map(({ reviewPersonaId, personaName, characteristics }) => [
            reviewPersonaId,
            personaName,
            characteristics,
          ]),
        );
      if (
        baseline.productId !== target.productId ||
        baseline.documentFamilyId !== target.documentFamilyId ||
        questions(baseline) !== questions(target) ||
        personas(baselineRows) !== personas(targetRows)
      ) {
        throw { code: 'INVALID_REQUEST' };
      }
      const comparisonResult = ({ experimentId, roundNumber, summary }) => ({
        experimentId,
        roundNumber,
        correctCount: summary.correctCount,
        incorrectCount: summary.incorrectCount,
        undeterminedCount: summary.undeterminedCount,
      });
      return readComparison(
        {
          reviewId,
          baseline: comparisonResult(baseline),
          target: comparisonResult(target),
        },
        scope,
      );
    }
    const reportApi = fixtureReports ? reports : null;
    const review = reportApi
      ? Object.fromEntries(
          await Promise.all(
            [...new Set([baselineExperimentId, targetExperimentId])].map(async (experimentId) => {
              const { roundNumber, summary } = await reportApi.getReport(
                { reviewId, experimentId },
                signal,
              );
              const { correctCount, incorrectCount, undeterminedCount } = summary;
              return [
                experimentId,
                { roundNumber, correctCount, incorrectCount, undeterminedCount },
              ];
            }),
          ),
        )
      : experiments[reviewId];
    if (!review) throw { code: 'REVIEW_NOT_FOUND' };
    const baseline = review[baselineExperimentId];
    const target = review[targetExperimentId];
    if (!baseline || !target) throw { code: 'EXPERIMENT_NOT_FOUND' };
    if (baseline.status === 'RUNNING' || target.status === 'RUNNING') {
      throw { code: 'EXPERIMENT_NOT_COMPLETED' };
    }
    if (baseline.conditions !== target.conditions) throw { code: 'INVALID_REQUEST' };
    if (scenario === 'empty') return null;

    const comparison = readComparison(
      {
        reviewId,
        baseline: { ...baseline, experimentId: baselineExperimentId },
        target: { ...target, experimentId: targetExperimentId },
      },
      scope,
    );
    if (
      reportApi &&
      (scenario !== 'versions' || !excerpts[baseline.roundNumber] || !excerpts[target.roundNumber])
    ) {
      return comparison;
    }
    if (scenario === 'partial') delete comparison.target.undeterminedCount;
    const rowCount = scenario === 'long-content' ? 16 : 2;
    const rows = Array.from({ length: rowCount }, (_, index) => {
      const text = (version) => {
        const excerpt = excerpts[version];
        return scenario === 'long-content' ? Array(5).fill(excerpt).join(' ') : excerpt;
      };
      const before = index % 2 === 0 ? 58 : 45;
      const after = index % 2 === 0 ? 0 : 21;
      const partial = scenario === 'partial' && index === 1;
      return {
        questionId: index + 1,
        clauseId: `mock-clause-${index + 1}`,
        page: index + 4,
        clause: `제${index + 2}조`,
        before: text(baseline.roundNumber),
        after: partial ? null : text(target.roundNumber),
        revised: !partial,
        result: partial ? null : { before, after, label: after === 0 ? '오해 해소' : '일부 남음' },
      };
    });
    return { ...comparison, rows };
  };
}
