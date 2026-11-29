import { describe, expect, it } from 'vitest';
import { createMockQuestionApprovalApi } from './questionApproval';
import { canCompleteApproval, nextApprovalAction } from '@/pages/questionApprovalState';

describe('mock question approval workflow', () => {
  it('requires approval of every selected question, including a manually authored one', async () => {
    const api = createMockQuestionApprovalApi({ source: 'preview', scenario: 'test-manual' });
    const reviewId = 61001;
    const rows = await api.list({ reviewId });
    expect(nextApprovalAction(rows, 1)).toBe(2);
    expect(canCompleteApproval([])).toBe(false);
    await api.approve({ reviewId, questionId: 1, referenceAnswer: 'YES' });
    await api.approve({ reviewId, questionId: 2, referenceAnswer: 'YES' });
    await expect(api.complete({ reviewId })).rejects.toMatchObject({
      code: 'QUESTION_NOT_APPROVED',
      details: { questionIds: [3] },
    });
    await api.approve({ reviewId, questionId: 3, referenceAnswer: 'NO' });
    await expect(api.complete({ reviewId })).resolves.toMatchObject({
      reviewId,
      currentStep: 'PERSONA_SELECT',
      approvedCount: 3,
    });
  });

  it('preserves the original AI answer and returns an edited approved answer to review', async () => {
    const api = createMockQuestionApprovalApi({ source: 'preview', scenario: 'save-error' });
    const input = { reviewId: 61002, questionId: 1, referenceAnswer: 'YES' };
    await api.approve({ ...input, referenceAnswer: 'NO' });
    await expect(api.save(input)).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
    await expect(api.detail(input)).resolves.toMatchObject({
      status: 'APPROVED',
      referenceAnswer: 'NO',
    });
    await expect(api.save(input)).resolves.toMatchObject({
      status: 'SELECTED',
      referenceAnswer: 'YES',
      aiReferenceAnswer: 'NO',
    });
    await expect(api.detail({ ...input, reviewId: 61003 })).resolves.toMatchObject({
      status: 'SELECTED',
      referenceAnswer: 'NO',
    });
  });
});
