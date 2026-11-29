import { describe, expect, it } from 'vitest';
import { canDeleteReview, resumePath } from './reviewHomeState';

const review = { reviewId: 19, status: 'IN_PROGRESS', currentStep: 'DOC_UPLOAD' };

describe('review home actions', () => {
  it('uses the selected review ID when resuming a supported step', () => {
    expect(resumePath(review)).toBe('/documents/19');
    expect(resumePath({ ...review, reviewId: 29, currentStep: 'QUESTION_SELECT' })).toBe(
      '/questions/29',
    );
    expect(resumePath({ ...review, reviewId: 37, currentStep: 'PERSONA_SELECT' })).toBe(
      '/personas/37',
    );
    expect(resumePath({ ...review, reviewId: 41, currentStep: 'ANSWER_APPROVE' })).toBe(
      '/approval/41',
    );
  });

  it('does not send completed or unsupported steps into an earlier screen', () => {
    expect(resumePath({ ...review, status: 'COMPLETED' })).toBeNull();
    expect(resumePath({ ...review, currentStep: 'REVISION' })).toBeNull();
    expect(resumePath({ ...review, reviewId: 0 })).toBeNull();
  });

  it('blocks deletion of completed, processing, and unknown reviews', () => {
    expect(canDeleteReview(review)).toBe(true);
    expect(canDeleteReview({ ...review, status: 'COMPLETED' })).toBe(false);
    for (const currentStep of ['ANALYZING', 'EXPERIMENT', 'unknown']) {
      expect(canDeleteReview({ ...review, currentStep })).toBe(false);
    }
  });
});
