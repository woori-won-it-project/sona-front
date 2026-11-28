import { describe, expect, it } from 'vitest';
import {
  canOpenQuestions,
  consumeAnalysisIntent,
  createAnalysisIntent,
  isDefiniteAnalysisFailure,
} from './analysisProgressState';

describe('analysis access and start intent', () => {
  it('only consumes an explicit intent for the selected review and only once', () => {
    const token = createAnalysisIntent(31);
    expect(consumeAnalysisIntent('32', token)).toBe(false);
    expect(consumeAnalysisIntent('31', null)).toBe(false);
    expect(consumeAnalysisIntent('31', token)).toBe(true);
    expect(consumeAnalysisIntent('31', token)).toBe(false);
  });

  it('keeps the question route closed until the review is past analysis', () => {
    for (const currentStep of ['DOC_UPLOAD', 'ANALYZING', 'UNKNOWN']) {
      expect(canOpenQuestions({ currentStep })).toBe(false);
    }
    expect(canOpenQuestions({ currentStep: 'QUESTION_SELECT' })).toBe(true);
    expect(canOpenQuestions({ currentStep: 'ANSWER_APPROVE' })).toBe(true);
  });

  it('distinguishes analysis failures from a lost or conflicting response', () => {
    expect(isDefiniteAnalysisFailure({ code: 'AI_CALL_FAILED' })).toBe(true);
    for (const code of ['REVIEW_PROCESSING', 'ERR_NETWORK', 'ECONNABORTED']) {
      expect(isDefiniteAnalysisFailure({ code })).toBe(false);
    }
  });
});
