import { analysisPhaseCopy } from '@/pages/analysisProgressState';
import { createMockDocumentRegistrationApi } from './documentRegistration';
import { createMockQuestionSelectionApi } from './questionSelection';

const stageEnds = [800, 1600, 2400, 3200, 6200];
const serverPhases = Object.keys(analysisPhaseCopy);
const runs = new Map();
const storageKey = (id) => 'sona:mock-analysis:' + id;
const getStage = (scenario, prefix) => {
  const match = new RegExp('^' + prefix + '-([1-5])$').exec(scenario ?? '');
  return match ? Number(match[1]) - 1 : null;
};

function readRun(id) {
  if (runs.has(id)) return runs.get(id);
  try {
    const run = JSON.parse(globalThis.sessionStorage?.getItem(storageKey(id)) ?? 'null');
    return Number.isFinite(run?.startedAt) && Number.isInteger(run?.attempt) ? run : null;
  } catch {
    return null;
  }
}

export function removeMockAnalysis(reviewId) {
  const id = String(reviewId);
  runs.delete(id);
  try {
    globalThis.sessionStorage?.removeItem(storageKey(id));
  } catch {
    // Storage may be disabled.
  }
}

export function getMockAnalysis(reviewId, scenario, now = Date.now()) {
  const id = String(reviewId);
  const review = { reviewId: Number(id), status: 'IN_PROGRESS' };
  const run = readRun(id);
  if (run) {
    const elapsed = now - run.startedAt;
    const stage = stageEnds.findIndex((end) => elapsed < end);
    if (run.failAt != null && elapsed >= stageEnds[run.failAt]) {
      return { ...review, currentStep: 'DOC_UPLOAD', failedStage: run.failAt };
    }
    return stage === -1
      ? { ...review, currentStep: 'QUESTION_SELECT' }
      : {
          ...review,
          currentStep: 'ANALYZING',
          displayStage: stage,
          progress: Math.min(99, (stage + 1) * 20),
          displayStartedAt: run.startedAt,
          displayFinishingAt: run.startedAt + stageEnds.at(-2),
        };
  }
  const phaseIndex = getStage(scenario, 'phase');
  if (phaseIndex != null) {
    return { ...review, currentStep: 'ANALYZING', analysisPhase: serverPhases[phaseIndex] };
  }
  const displayStage = getStage(scenario, 'stage');
  const failedStage = getStage(scenario, 'failed');
  if (displayStage != null) {
    return {
      ...review,
      currentStep: 'ANALYZING',
      displayStage,
      progress: Math.min(99, (displayStage + 1) * 20),
    };
  }
  if (failedStage != null || scenario === 'retry-error') {
    return { ...review, currentStep: 'DOC_UPLOAD', failedStage: failedStage ?? 0 };
  }
  if (scenario === 'completed') return { ...review, currentStep: 'QUESTION_SELECT' };
  if (
    ['workflow', 'response-lost', 'status-error'].includes(scenario) ||
    getStage(scenario, 'fail') != null
  ) {
    return { ...review, currentStep: 'DOC_UPLOAD' };
  }
  return null;
}

export function createMockAnalysisApi(scenario) {
  const documents = createMockDocumentRegistrationApi();
  const questions = createMockQuestionSelectionApi(null);
  let statusFailed = false;
  return {
    async getReview({ reviewId, signal }) {
      if (scenario === 'status-error' && !statusFailed) {
        await new Promise((resolve) => setTimeout(resolve, 120));
        signal?.throwIfAborted();
        if (!statusFailed) {
          statusFailed = true;
          throw { code: 'ERR_NETWORK' };
        }
      }
      signal?.throwIfAborted();
      const snapshot = getMockAnalysis(reviewId, scenario);
      if (snapshot) return snapshot;
      return documents.getReview({ reviewId, signal });
    },
    listQuestions: questions.list,
    async start({ reviewId }) {
      const id = String(reviewId);
      const previous = readRun(id);
      if (previous && getMockAnalysis(id)?.currentStep !== 'DOC_UPLOAD') {
        throw { status: 409, code: 'REVIEW_PROCESSING' };
      }
      const attempt = (previous?.attempt ?? 0) + 1;
      const failAt =
        scenario === 'retry-error' ? 0 : attempt === 1 ? getStage(scenario, 'fail') : null;
      const run = { startedAt: Date.now(), attempt, failAt };
      runs.set(id, run);
      try {
        globalThis.sessionStorage?.setItem(storageKey(id), JSON.stringify(run));
      } catch {
        // The in-memory state still works during navigation.
      }
      await new Promise((resolve) => setTimeout(resolve, stageEnds[failAt ?? 4]));
      if (failAt != null) throw { status: 502, code: 'AI_CALL_FAILED' };
      if (scenario === 'response-lost') throw { code: 'ERR_NETWORK' };
      return getMockAnalysis(id);
    },
  };
}
