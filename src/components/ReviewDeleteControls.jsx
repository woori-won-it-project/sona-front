import { useEffect, useRef } from 'react';

const action = 'workflow-control workflow-press sona-action sona-clay';
const filename = (review) => review.filename ?? '파일명 없음';

export function DeleteDialog({ open, target, pending, error, onCancel, onConfirm }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    if (!open) return;
    element.showModal();
    return () => element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="delete-title"
      aria-describedby="delete-filename delete-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onCancel();
      }}
      className="workflow-dialog fixed inset-0 m-auto max-h-[90dvh] w-[calc(460*var(--u))] max-w-[95vw] overflow-y-auto rounded-[calc(16*var(--u))] bg-(--color-surface) px-[calc(28*var(--u))] py-[calc(22*var(--u))] text-(color:--color-text) backdrop:bg-[#293f56]/[.26]"
    >
      <h2
        id="delete-title"
        className="text-[length:calc(23*var(--u)*var(--sona-font-scale))] leading-[calc(27*var(--u))] font-bold"
      >
        진행 중인 검수를 삭제할까요?
      </h2>
      <p
        id="delete-filename"
        className="mt-[calc(11*var(--u))] text-[length:calc(16*var(--u)*var(--sona-font-scale))] leading-[calc(19*var(--u))] wrap-anywhere"
      >
        {filename(target.review)}
      </p>
      <p
        id="delete-description"
        className="mt-[calc(13*var(--u))] rounded-[calc(8*var(--u))] bg-[#faeae7] px-[calc(12*var(--u))] py-[calc(9*var(--u))] text-[length:calc(14*var(--u)*var(--sona-font-scale))] leading-[calc(18*var(--u))] text-[#913936]"
      >
        {target.replace
          ? '새 문서를 등록하면 이 검수의 진행 내용이 삭제돼요.'
          : '이 문서의 검수 진행 내용은 삭제돼요.'}
      </p>
      {error && (
        <p
          role="alert"
          className="mt-[calc(7*var(--u))] text-[length:calc(14*var(--u)*var(--sona-font-scale))] leading-[calc(17*var(--u))] font-medium text-[#883f3b]"
        >
          {error}
        </p>
      )}
      <div
        className="mt-[calc(14*var(--u))] flex flex-wrap justify-end gap-[calc(12*var(--u))]"
        aria-busy={pending}
      >
        <button
          type="button"
          autoFocus
          disabled={pending}
          onClick={onCancel}
          className={action + ' min-w-[calc(84*var(--u))]'}
          data-tone="mist"
        >
          취소
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={onConfirm}
          className={
            action +
            (target.replace ? ' min-w-[calc(192*var(--u))]' : ' min-w-[calc(108*var(--u))]')
          }
          data-tone="danger-solid"
        >
          {pending ? '삭제 중…' : target.replace ? '삭제하고 새 문서 등록' : '검수 삭제'}
        </button>
      </div>
    </dialog>
  );
}
