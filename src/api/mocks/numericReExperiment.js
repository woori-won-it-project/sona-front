import { getNumericReview, retryNumericRun, settleNumericRun } from './numericReview';

function assertScope({ experimentId, documentVersion }) {
  if (experimentId !== '2' || documentVersion !== '2') throw { code: 'RERUN_HANDOFF_REQUIRED' };
}

export const numericReExperiment = {
  getExperiment(scope) {
    assertScope(scope);
    const run = settleNumericRun(scope.reviewId, 2);
    if (!run) throw { code: 'RERUN_HANDOFF_REQUIRED' };
    return {
      status: run.status,
      resultsSaved: run.status === 'COMPLETED',
      retryable: run.status === 'FAILED',
      reportSource: true,
      parentExperimentId: '1',
      totalResponses: run.personaIds.length * run.questions.length,
      completedResponses: run.result?.scored,
    };
  },
  registerAndStart(scope) {
    assertScope(scope);
    if (!getNumericReview(scope.reviewId).runs[2]) throw { code: 'RERUN_HANDOFF_REQUIRED' };
    return this.getExperiment(scope);
  },
  retryExperiment(scope) {
    assertScope(scope);
    if (!retryNumericRun(scope.reviewId, 2)) throw { code: 'EXPERIMENT_RETRY_UNAVAILABLE' };
    return this.getExperiment(scope);
  },
};
