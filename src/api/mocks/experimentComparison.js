import { readComparison } from '../experimentComparison';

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

export function createMockExperimentComparison(scenario) {
  let failed = false;
  return async (scope, signal) => {
    await new Promise((resolve) => setTimeout(resolve, 380));
    signal?.throwIfAborted();
    if (scenario === 'error' && !failed) {
      failed = true;
      throw { code: 'ERR_NETWORK' };
    }
    const { reviewId, baselineExperimentId, targetExperimentId } = scope;
    const review = experiments[reviewId];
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
        result: partial ? null : { before, after, label: after === 0 ? '오해 해소' : '일부 남음' },
      };
    });
    return { ...comparison, rows };
  };
}
