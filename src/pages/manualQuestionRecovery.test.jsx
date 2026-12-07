import { render, control } from '../../test/workflowInteractionHarness';
import { describe, expect, it, vi } from 'vitest';
import QuestionEditor from '@/components/questions/QuestionEditor';

describe('직접 작성한 질문 저장', () => {
  it('빈 입력을 차단하고 서버 오류를 표시하되 입력을 보존해 같은 질문을 다시 저장한다', async () => {
    const onSubmit = vi
      .fn()
      .mockResolvedValueOnce({ status: 'invalid', message: '저장 실패' })
      .mockResolvedValueOnce({ status: 'success' });
    const onClose = vi.fn();
    const page = <QuestionEditor questions={[]} onSubmit={onSubmit} onClose={onClose} />;
    const event = { preventDefault: vi.fn() };
    render(page);
    const focus = vi.fn();
    control('textarea').ref.current = { focus };
    await control('form').onSubmit(event);
    expect(focus).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
    render(page);
    const value = '암 진단비는 얼마인가요?';
    control('textarea').onChange({ target: { value } });
    render(page);
    await control('form').onSubmit(event);
    expect(render(page)).toContain('저장 실패');
    expect(control('textarea').value).toBe(value);
    expect(control('textarea')['aria-invalid']).toBe(true);
    const dialog = {
      open: true,
      isConnected: true,
      close: vi.fn(() => {
        dialog.open = false;
      }),
    };
    control('dialog').ref.current = dialog;
    vi.stubGlobal('getComputedStyle', () => ({ opacity: '0' }));
    await control('form').onSubmit(event);
    expect(onSubmit).toHaveBeenLastCalledWith(value, undefined, {
      confirmedWarning: undefined,
      acceptAdvisory: false,
    });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('이미 접수한 작업은 다시 작성하지 않고 상태만 조회한다', async () => {
    const onSubmit = vi.fn();
    const onCheck = vi.fn().mockResolvedValue({ status: 'check', message: '처리 여부 미확인' });
    const page = (
      <QuestionEditor
        questions={[]}
        onSubmit={onSubmit}
        onCheck={onCheck}
        pendingManual={{ jobId: 'j1' }}
      />
    );
    render(page);
    expect(control('textarea').disabled).toBe(true);
    await control('form').onSubmit({ preventDefault: vi.fn() });
    expect(render(page)).toContain('처리 여부 미확인');
    expect(onCheck).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
