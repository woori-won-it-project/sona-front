import { fixture, render, control } from '../../test/workflowInteractionHarness';
import { describe, expect, it, vi } from 'vitest';
import RevisedDocumentPage from './RevisedDocumentPage';
import { getMockRevisedContext } from '@/api/mocks/revisedDocument';

describe('수정본 등록 화면', () => {
  it('등록 오류에도 선택 파일을 보존하고 재시도 시 서버 인계를 전달한다', async () => {
    const file = new File(['%PDF-1.4\n%%EOF'], '상품설명서_수정본.pdf', {
      type: 'application/pdf',
    });
    const handoff = { reviewId: 31, experimentId: 9, documentVersion: 2 };
    fixture.upload = {
      isSuccess: true,
      data: {
        ...(await getMockRevisedContext({ reviewId: '31', experimentId: '7' })),
        available: true,
      },
      start: { reset: vi.fn(), mutateAsync: vi.fn() },
    };
    fixture.upload.start.mutateAsync
      .mockImplementationOnce(async () => {
        fixture.upload.start.error = new Error('upload failed');
        throw fixture.upload.start.error;
      })
      .mockResolvedValueOnce(handoff);
    const page = <RevisedDocumentPage />;
    render(page);
    const input = control('input');
    input.onChange({ currentTarget: { files: [file], value: file.name } });
    expect(render(page)).toContain(file.name);
    await vi.waitFor(() => {
      render(page);
      expect(control('button', '재실험 하기').disabled).toBeFalsy();
    });
    control('button', '재실험 하기').onClick();
    await vi.waitFor(() => expect(render(page)).toContain('수정 문서를 등록하지 못했어요.'));
    expect(render(page)).toContain(file.name);
    expect(fixture.navigate).not.toHaveBeenCalled();
    control('button', '재실험 하기').onClick();
    await vi.waitFor(() =>
      expect(fixture.navigate).toHaveBeenCalledWith('/reviews/31/experiments/9/rerun/2', {
        state: { handoff },
      }),
    );
    expect(fixture.upload.start.mutateAsync.mock.calls).toEqual([[file], [file]]);
  });
});
