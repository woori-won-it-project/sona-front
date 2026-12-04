import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockAnalysisApi, getMockAnalysis, removeMockAnalysis } from './analysisProgress';

describe('development document analysis API', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it.each(['workflow', 'fail-3', 'response-lost'])(
    'opens %s with a synthetic saved review before starting analysis',
    async (scenario) => {
      const api = createMockAnalysisApi(scenario);
      await expect(api.getReview({ reviewId: 16001 })).resolves.toEqual({
        reviewId: 16001,
        status: 'IN_PROGRESS',
        currentStep: 'DOC_UPLOAD',
      });
    },
  );

  it.each([
    [1, 'READING_DOCUMENTS'],
    [2, 'SELECTING_TARGETS'],
    [3, 'GENERATING_QUESTIONS'],
    [4, 'REVIEWING_QUESTIONS'],
    [5, 'FINALIZING'],
  ])('exposes a fixed server phase for scenario %i', async (index, analysisPhase) => {
    const api = createMockAnalysisApi('phase-' + index);
    const expected = {
      reviewId: 16001,
      status: 'IN_PROGRESS',
      currentStep: 'ANALYZING',
      analysisPhase,
    };
    await expect(api.getReview({ reviewId: 16001 })).resolves.toEqual(expected);
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(api.getReview({ reviewId: 16001 })).resolves.toEqual(expected);
  });

  it.each([1, 2, 3, 4, 5])(
    'stops at failed stage %i and retries only the selected review',
    async (stage) => {
      const reviewId = 14000 + stage;
      const api = createMockAnalysisApi('fail-' + stage);
      const failure = expect(api.start({ reviewId })).rejects.toMatchObject({
        code: 'AI_CALL_FAILED',
      });
      await vi.advanceTimersByTimeAsync((stage - 1) * 800);
      expect(getMockAnalysis(reviewId)).toMatchObject({
        currentStep: 'ANALYZING',
        displayStage: stage - 1,
      });
      expect(getMockAnalysis(19999)).toBeNull();
      await vi.runAllTimersAsync();
      await failure;
      expect(await createMockAnalysisApi().getReview({ reviewId })).toMatchObject({
        currentStep: 'DOC_UPLOAD',
        failedStage: stage - 1,
      });
      const result = api.start({ reviewId });
      expect(getMockAnalysis(reviewId)).toMatchObject({
        currentStep: 'ANALYZING',
        displayStage: 0,
      });
      await vi.runAllTimersAsync();
      await expect(result).resolves.toMatchObject({ reviewId, currentStep: 'QUESTION_SELECT' });
      removeMockAnalysis(reviewId);
    },
  );

  it('recovers a successful analysis after response loss and rejects a duplicate start', async () => {
    const reviewId = 15000;
    const api = createMockAnalysisApi('response-lost');
    const failure = expect(api.start({ reviewId })).rejects.toMatchObject({ code: 'ERR_NETWORK' });
    await expect(api.start({ reviewId })).rejects.toMatchObject({ code: 'REVIEW_PROCESSING' });
    await vi.runAllTimersAsync();
    await failure;
    await expect(api.getReview({ reviewId })).resolves.toMatchObject({
      reviewId,
      currentStep: 'QUESTION_SELECT',
    });
    removeMockAnalysis(reviewId);
  });
});
