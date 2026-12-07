import { fixture, render, control } from '../../test/workflowInteractionHarness';
import { describe, expect, it, vi } from 'vitest';
import DocumentUploadCard from '@/components/documents/DocumentUploadCard';
import ReviewFilenameDialog from '@/components/documents/ReviewFilenameDialog';

describe('문서 등록 조작', () => {
  const file = new File(['sample'], '상품설명서.pdf', { type: 'application/pdf' });

  it('선택과 드롭을 전달하고 같은 파일을 다시 선택할 수 있게 한다', () => {
    const attach = vi.fn();
    const page = <DocumentUploadCard kind="summary" title="상품설명서" onAttach={attach} />;
    expect(render(page)).toContain('등록 필요');
    const input = { files: [file], value: file.name };
    control('input').onChange({ currentTarget: input });
    expect(input.value).toBe('');
    const picker = { click: vi.fn() };
    control('input').ref.current = picker;
    control('button', '상품설명서 파일 선택').onClick();
    expect(picker.click).toHaveBeenCalledOnce();

    const event = { preventDefault: vi.fn(), dataTransfer: { types: ['Files'], files: [file] } };
    control('section').onDragOver({ ...event, dataTransfer: { types: ['text/plain'] } });
    expect(event.preventDefault).not.toHaveBeenCalled();
    control('section').onDragOver(event);
    expect(event.dataTransfer.dropEffect).toBe('copy');
    expect(render(page)).toContain('data-dragging="true"');
    control('section').onDragLeave({ currentTarget: { contains: () => true } });
    expect(render(page)).toContain('data-dragging="true"');
    control('section').onDragLeave({ currentTarget: { contains: () => false } });
    expect(render(page)).toContain('data-dragging="false"');
    control('section').onDrop(event);
    expect(attach.mock.calls).toEqual([[[file]], [[file]]]);
  });

  it('첨부를 유지하며 오류를 보여 주고 업로드 중에는 문서를 바꾸지 못하게 한다', () => {
    const remove = vi.fn();
    const attach = vi.fn();
    const props = {
      kind: 'policy',
      title: '약관',
      document: file,
      onRemove: remove,
      onAttach: attach,
    };
    const html = render(<DocumentUploadCard {...props} error="파일 등록 실패" />);
    expect(html).toContain(file.name);
    expect(html).toMatch(/role="alert"[^>]*>파일 등록 실패/);
    control('button', '약관 삭제').onClick();
    expect(remove).toHaveBeenCalledOnce();
    expect(render(<DocumentUploadCard {...props} uploading />)).toContain('업로드 중');
    expect(control('input').disabled).toBe(true);
    const event = { preventDefault: vi.fn(), dataTransfer: { types: ['Files'], files: [file] } };
    control('section').onDragOver(event);
    expect(event.dataTransfer.dropEffect).toBe('none');
    control('section').onDrop(event);
    expect(attach).not.toHaveBeenCalled();
    expect(render(<DocumentUploadCard {...props} saved readOnly />)).toContain('등록 완료');
    expect(fixture.host.some(({ tag }) => tag === 'input')).toBe(false);
  });

  it('동명 확인 모달에서 Escape는 취소하고 계속 진행은 확인한다', () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    expect(render(<ReviewFilenameDialog {...{ onCancel, onConfirm }} />)).toContain(
      '같은 이름의 상품설명서',
    );
    const dialog = { showModal: vi.fn(), close: vi.fn() };
    const props = control('dialog');
    props.ref.current = dialog;
    const cleanup = fixture.effects[0]();
    expect(dialog.showModal).toHaveBeenCalledOnce();
    const preventDefault = vi.fn();
    props.onCancel({ preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
    control('button', '계속 진행').onClick();
    expect(onConfirm).toHaveBeenCalledOnce();
    cleanup();
    expect(dialog.close).toHaveBeenCalledOnce();
  });
});
