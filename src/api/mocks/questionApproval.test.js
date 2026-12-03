import { describe, expect, it } from 'vitest';
import { createMockQuestionApprovalApi } from './questionApproval';
import { canCompleteApproval, nextApprovalAction } from '@/pages/questionApprovalState';

describe('mock question approval workflow', () => {
  it.each([null, 'many'])(
    'approves every question in display order through the final question (%s)',
    async (scenario) => {
      const api = createMockQuestionApprovalApi({ source: 'preview', scenario });
      const reviewId = scenario ? 62012 : 62011;
      const questions = await api.list({ reviewId });
      const visited = [];
      let currentId = questions[0].questionId;
      while (currentId != null) {
        visited.push(currentId);
        await expect(
          api.approve({ reviewId, questionId: currentId, referenceAnswer: 'YES' }),
        ).resolves.toMatchObject({ status: 'APPROVED' });
        currentId = nextApprovalAction(questions, currentId);
      }
      expect(visited).toEqual(questions.map(({ questionId }) => questionId));
      expect(canCompleteApproval(await api.list({ reviewId }))).toBe(true);
    },
  );

  it('shows the same saved questions when returning from a direct 07 fixture', async () => {
    const api = createMockQuestionApprovalApi({ source: 'persona', scenario: 'many-questions' });
    const input = { reviewId: 61004, questionId: 18 };
    await expect(api.getReview(input)).resolves.toMatchObject({ currentStep: 'PERSONA_SELECT' });
    await expect(api.list(input)).resolves.toHaveLength(18);
    await expect(api.detail(input)).resolves.toMatchObject({
      questionId: 18,
      status: 'APPROVED',
      referenceAnswer: 'YES',
    });
    await expect(api.approve({ ...input, referenceAnswer: 'NO' })).resolves.toMatchObject({
      status: 'APPROVED',
      referenceAnswer: 'NO',
    });
    await expect(
      createMockQuestionApprovalApi({ source: 'persona', scenario: 'many-questions' }).detail(
        input,
      ),
    ).resolves.toMatchObject({
      referenceAnswer: 'NO',
    });
  });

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

  it('stores the latest reapproved answer while preserving the original AI suggestion', async () => {
    const context = { source: 'preview', scenario: 'test-approved-answer' };
    const api = createMockQuestionApprovalApi(context);
    const input = { reviewId: 61002, questionId: 1, referenceAnswer: 'YES' };
    await expect(api.detail(input)).resolves.toMatchObject({
      status: 'SELECTED',
      referenceAnswer: 'NO',
    });
    await expect(api.approve(input)).resolves.toMatchObject({
      status: 'APPROVED',
      referenceAnswer: 'YES',
      aiReferenceAnswer: 'NO',
    });
    expect(api).not.toHaveProperty('save');
    await expect(api.approve({ ...input, referenceAnswer: 'NO' })).resolves.toMatchObject({
      status: 'APPROVED',
      referenceAnswer: 'NO',
      aiReferenceAnswer: 'NO',
    });
    await expect(createMockQuestionApprovalApi(context).detail(input)).resolves.toMatchObject({
      status: 'APPROVED',
      referenceAnswer: 'NO',
      aiReferenceAnswer: 'NO',
    });
    await expect(api.list(input)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ questionId: 1, status: 'APPROVED', referenceAnswer: 'NO' }),
      ]),
    );
    await expect(api.detail({ ...input, reviewId: 61003 })).resolves.toMatchObject({
      status: 'SELECTED',
      referenceAnswer: 'NO',
    });
  });
});
