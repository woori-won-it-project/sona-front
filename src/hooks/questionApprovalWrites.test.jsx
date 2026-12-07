import {
  client,
  reviewId,
  selected,
  approved,
  review,
  signal,
  readHook,
  queryEnding,
} from '../../test/workflowHookHarness';
import { useQuery } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { questionApprovalApi } from '@/api/questionApproval';
import { useQuestionApproval } from './useQuestionApproval';

vi.mock('@/api/questionApproval', () => ({
  questionApprovalApi: {
    getReview: vi.fn(),
    list: vi.fn(),
    detail: vi.fn(),
    approve: vi.fn(),
    complete: vi.fn(),
    back: vi.fn(),
  },
}));

describe('문항 승인 API와 캐시', () => {
  function approval() {
    useQuery.mockImplementation(({ queryKey }) => {
      switch (queryKey.at(3)) {
        case 'review':
          return { isSuccess: true, data: review };
        case 'list':
          return { isSuccess: true, data: [selected] };
        default:
          return {};
      }
    });
    return readHook(() => useQuestionApproval({ reviewId }));
  }

  it('선택·승인 문항만 불러오고 AI 기준답안을 후속 조회에서 보존한다', async () => {
    approval();
    questionApprovalApi.getReview.mockResolvedValue(review);
    questionApprovalApi.list.mockResolvedValue([
      selected,
      { ...selected, questionId: 17, status: 'CANDIDATE' },
    ]);
    questionApprovalApi.detail.mockResolvedValueOnce(selected).mockResolvedValueOnce(approved);
    const reviewOptions = queryEnding('review');
    const listOptions = queryEnding('list');
    const detailOptions = queryEnding('detail', 16);
    expect(listOptions.enabled).toBe(true);
    expect(detailOptions.enabled).toBe(true);
    await expect(reviewOptions.queryFn({ signal })).resolves.toEqual(review);
    await expect(listOptions.queryFn({ signal })).resolves.toEqual([selected]);
    await client.fetchQuery({ ...detailOptions, retry: false });
    await expect(detailOptions.queryFn({ signal })).resolves.toEqual({
      ...approved,
      aiReferenceAnswer: 'A',
    });
  });

  it('서버 응답 유실 뒤 일치하는 승인 결과를 복구하여 해당 목록과 상세만 갱신한다', async () => {
    const hook = approval();
    const listKey = queryEnding('list').queryKey;
    const detailKey = queryEnding('detail', 16).queryKey;
    const other = { ...selected, questionId: 17 };
    client.setQueryData(listKey, [selected, other]);
    client.setQueryData(detailKey, { ...selected, aiReferenceAnswer: 'A' });
    questionApprovalApi.approve.mockRejectedValue({ code: 'ERR_NETWORK' });
    questionApprovalApi.detail.mockResolvedValue(approved);
    const input = { action: 'approve', targetId: 16, referenceAnswer: 'B' };
    const first = hook.perform(input);
    await expect(hook.perform(input)).resolves.toBeNull();
    await expect(first).resolves.toEqual({ ...approved, aiReferenceAnswer: 'A' });
    expect(questionApprovalApi.approve).toHaveBeenCalledExactlyOnceWith({
      reviewId,
      questionId: 16,
      referenceAnswer: 'B',
    });
    expect(client.getQueryData(listKey)).toEqual([expect.objectContaining(approved), other]);
    expect(client.getQueryData(detailKey)).toMatchObject({ ...approved, aiReferenceAnswer: 'A' });
  });

  it('확정된 서버 거절은 상태 재조회나 캐시 변경 없이 전달한다', async () => {
    const hook = approval();
    const rejection = { code: 'REVIEW_LOCKED', status: 409 };
    questionApprovalApi.approve.mockRejectedValue(rejection);
    await expect(
      hook.perform({ action: 'approve', targetId: 16, referenceAnswer: 'B' }),
    ).rejects.toEqual(rejection);
    expect(questionApprovalApi.detail).not.toHaveBeenCalled();
    expect(client.getQueryData(queryEnding('list').queryKey)).toBeUndefined();
  });

  it('전체 승인 응답이 유실되면 현재 페르소나 단계로 전이했는지 조회한다', async () => {
    const hook = approval();
    const next = { ...review, currentStep: 'PERSONA_SELECT' };
    questionApprovalApi.complete.mockRejectedValue({ code: 'ERR_NETWORK' });
    questionApprovalApi.getReview.mockResolvedValue(next);
    await expect(hook.perform({ action: 'complete' })).resolves.toEqual(next);
    expect(questionApprovalApi.complete).toHaveBeenCalledExactlyOnceWith({ reviewId });
    expect(client.getQueryData(queryEnding('review').queryKey)).toEqual(next);
  });
});
