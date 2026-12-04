import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  analysisRequestTimedOut,
  analysisWriteMarkers,
  canOpenQuestions,
  consumeAnalysisIntent,
  getVisibleAnalysisPhase,
  createAnalysisIntent,
  isDefiniteAnalysisFailure,
  readAnalysisReview,
  submitAnalysis,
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

describe('analysis submission recovery', () => {
  const reviewId = '42';
  const uploaded = { reviewId: 42, currentStep: 'DOC_UPLOAD', status: 'IN_PROGRESS' };
  const failed = { ...uploaded, analysisStatus: 'FAILED' };
  const accepted = { ...uploaded, currentStep: 'ANALYZING' };
  const finished = { ...uploaded, currentStep: 'QUESTION_SELECT' };
  const markers = () => analysisWriteMarkers(reviewId, false);

  afterEach(() => {
    for (const marker of Object.values(markers())) marker.clear();
  });

  it.each(['ERR_NETWORK', 'ECONNABORTED'])(
    'checks stale or unavailable detail after %s without a second POST',
    async (code) => {
      const api = {
        getReview: vi.fn().mockResolvedValue(uploaded),
        start: vi.fn().mockRejectedValueOnce({ code }).mockResolvedValue(accepted),
      };
      expect(await submitAnalysis(api, reviewId, markers())).toEqual({ kind: 'unconfirmed', code });
      api.getReview.mockRejectedValueOnce({ code: 'ERR_NETWORK' });
      await expect(readAnalysisReview(api, { reviewId }, markers())).rejects.toEqual({
        code: 'ERR_NETWORK',
      });

      for (let check = 0; check < 3; check += 1) {
        await readAnalysisReview(api, { reviewId }, markers());
        await submitAnalysis(api, reviewId, markers());
      }
      expect(markers().pending.isPending()).toBe(true);
      expect(analysisWriteMarkers('43', false).pending.isPending()).toBe(false);
      expect(api.start).toHaveBeenCalledTimes(1);

      api.getReview.mockResolvedValue(failed);
      await submitAnalysis(api, reviewId, markers());
      expect(markers().pending.isPending()).toBe(false);
      expect(api.start).toHaveBeenCalledTimes(1);
      expect(await submitAnalysis(api, reviewId, markers())).toEqual({
        kind: 'state',
        review: accepted,
      });
      expect(api.start).toHaveBeenCalledTimes(2);
      expect(api.start).toHaveBeenLastCalledWith({ reviewId });
    },
  );

  it('keeps the guard when the same tab reloads after a lost response', async () => {
    const storage = new Map();
    vi.stubGlobal('sessionStorage', {
      getItem: (key) => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    });
    const api = {
      getReview: vi.fn().mockResolvedValue(uploaded),
      start: vi.fn().mockRejectedValue({ code: 'ERR_NETWORK' }),
    };
    try {
      await submitAnalysis(api, reviewId, markers());
      vi.resetModules();
      const reloaded = await import('./analysisProgressState');
      const restoredMarkers = reloaded.analysisWriteMarkers(reviewId, false);
      expect(restoredMarkers.pending.isPending()).toBe(true);
      await reloaded.submitAnalysis(api, reviewId, restoredMarkers);
      expect(api.start).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps a lost retry uncertain while detail still shows the pre-existing failure', async () => {
    const api = {
      getReview: vi.fn().mockResolvedValue(failed),
      start: vi.fn().mockRejectedValue({ code: 'ERR_NETWORK' }),
    };
    await submitAnalysis(api, reviewId, markers());
    await readAnalysisReview(api, { reviewId }, markers());
    await submitAnalysis(api, reviewId, markers());
    expect(api.start).toHaveBeenCalledTimes(1);
    expect(markers().pending.isPending()).toBe(true);

    api.getReview.mockResolvedValue(accepted);
    await readAnalysisReview(api, { reviewId }, markers());
    expect(markers().pending.isPending()).toBe(false);
    expect(markers().accepted.isPending()).toBe(true);
    api.getReview.mockResolvedValue(failed);
    await submitAnalysis(api, reviewId, markers());
    expect(api.start).toHaveBeenCalledTimes(2);
  });

  it('restores an already finished request without replaying it', async () => {
    const api = {
      getReview: vi.fn().mockResolvedValue(uploaded),
      start: vi.fn().mockRejectedValue({ code: 'ERR_NETWORK' }),
    };
    await submitAnalysis(api, reviewId, markers());
    api.getReview.mockResolvedValue(finished);
    expect(await readAnalysisReview(api, { reviewId }, markers())).toEqual(finished);
    expect(markers().pending.isPending()).toBe(false);
    await submitAnalysis(api, reviewId, markers());
    expect(api.start).toHaveBeenCalledTimes(1);
  });

  it('allows a normal initial submit and an explicit retry after definitive rejection', async () => {
    const api = {
      getReview: vi.fn().mockResolvedValue(uploaded),
      start: vi
        .fn()
        .mockRejectedValueOnce({ code: 'REQUIRED_DOCUMENT_MISSING' })
        .mockResolvedValue(accepted),
    };
    expect(await submitAnalysis(api, reviewId, markers())).toEqual({
      kind: 'failed',
      code: 'REQUIRED_DOCUMENT_MISSING',
    });
    expect(markers().pending.isPending()).toBe(false);
    expect(await submitAnalysis(api, reviewId, markers())).toEqual({
      kind: 'state',
      review: accepted,
    });
    expect(api.start).toHaveBeenCalledTimes(2);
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
