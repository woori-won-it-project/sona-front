import { describe, expect, it } from 'vitest';
import {
  analysisRequestTimedOut,
  canOpenQuestions,
  consumeAnalysisIntent,
  getVisibleAnalysisPhase,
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

describe('server analysis phase', () => {
  it.each([
    'READING_DOCUMENTS',
    'SELECTING_TARGETS',
    'GENERATING_QUESTIONS',
    'REVIEWING_QUESTIONS',
    'FINALIZING',
  ])('recognizes %s while analysis is active', (analysisPhase) => {
    expect(getVisibleAnalysisPhase({ currentStep: 'ANALYZING', analysisPhase })).toBe(
      analysisPhase,
    );
  });

  it.each([undefined, null, 'UNKNOWN', 'toString', ['FINALIZING']])(
    'falls back for an unsupported phase: %s',
    (analysisPhase) => {
      expect(getVisibleAnalysisPhase({ currentStep: 'ANALYZING', analysisPhase })).toBeNull();
    },
  );

  it.each(['DOC_UPLOAD', 'QUESTION_SELECT'])('ignores stale phases in %s', (currentStep) => {
    expect(getVisibleAnalysisPhase({ currentStep, analysisPhase: 'FINALIZING' })).toBeNull();
  });
});

describe('analysis request timeout (#113)', () => {
  it('does not report a timeout once the server shows the analysis was accepted', () => {
    const timedOut = { kind: 'unconfirmed', code: 'ECONNABORTED' };
    expect(analysisRequestTimedOut(timedOut, { currentStep: 'ANALYZING' })).toBe(false);
    expect(analysisRequestTimedOut(timedOut, { currentStep: 'QUESTION_SELECT' })).toBe(false);
    expect(
      analysisRequestTimedOut({ kind: 'state', review: { currentStep: 'ANALYZING' } }, null),
    ).toBe(false);
  });

  it('reports a real timeout while the review is not accepted yet', () => {
    expect(analysisRequestTimedOut({ code: 'ETIMEDOUT' }, { currentStep: 'DOC_UPLOAD' })).toBe(
      true,
    );
    expect(analysisRequestTimedOut({ kind: 'lookup-error', code: 'ECONNABORTED' }, null)).toBe(
      true,
    );
    expect(
      analysisRequestTimedOut({ code: 'REVIEW_PROCESSING' }, { currentStep: 'DOC_UPLOAD' }),
    ).toBe(false);
  });
});
