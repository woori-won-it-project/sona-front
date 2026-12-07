import { fixture, render, control } from '../../test/workflowInteractionHarness';
import { describe, expect, it, vi } from 'vitest';
import ReviewHomePage from './ReviewHomePage';

describe('검수 삭제 복구', () => {
  it('삭제 실패 뒤 같은 검수를 다시 삭제하고 완료 후 목록 제목에 포커스를 돌린다', async () => {
    const item = {
      reviewId: 31,
      currentStep: 'DOC_UPLOAD',
      status: 'IN_PROGRESS',
      filename: '초안.pdf',
    };
    const remove = {
      reset: vi.fn(),
      mutateAsync: vi.fn().mockRejectedValueOnce(new Error('failed')).mockResolvedValueOnce({}),
    };
    fixture.home = { list: { data: [item] }, resume: {}, remove, signOut: {} };
    const focus = vi.fn();
    const lookup = vi.fn(() => ({ focus }));
    vi.stubGlobal('document', { getElementById: lookup });
    vi.stubGlobal('requestAnimationFrame', (callback) => callback());
    const page = <ReviewHomePage />;
    expect(render(page)).toContain('초안.pdf');
    control('button', '초안.pdf 삭제하기').onClick();
    expect(render(page)).toContain('진행 중인 검수를 삭제할까요?');
    control('button', '검수 삭제').onClick();
    await vi.waitFor(() => expect(render(page)).toContain('검수를 삭제하지 못했어요.'));
    expect(render(page)).toContain('초안.pdf');
    control('button', '검수 삭제').onClick();
    await vi.waitFor(() => expect(focus).toHaveBeenCalledOnce());
    expect(lookup).toHaveBeenCalledWith('active-reviews-title');
    expect(remove.mutateAsync.mock.calls).toEqual([
      [expect.objectContaining(item)],
      [expect.objectContaining(item)],
    ]);
    expect(fixture.navigate).not.toHaveBeenCalled();
  });
});
