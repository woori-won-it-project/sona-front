import { useEffect, useId, useRef } from 'react';

export default function ReviewFilenameDialog({ onCancel, onConfirm }) {
  const dialog = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="workflow-dialog fixed inset-0 m-auto max-h-[90dvh] w-[calc(460*var(--review-pixel))] max-w-[95vw] overflow-y-auto rounded-[calc(16*var(--review-pixel))] bg-(--color-surface) px-[calc(28*var(--review-pixel))] py-[calc(22*var(--review-pixel))] text-(color:--color-text) backdrop:bg-(--color-navigation)/[.26]"
    >
      <h2
        id={titleId}
        className="text-[length:calc(23*var(--review-pixel)*var(--sona-font-scale))] leading-tight font-bold break-keep"
      >
        새 검수를 시작할까요?
      </h2>
      <p
        id={descriptionId}
        className="mt-[calc(11*var(--review-pixel))] text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] leading-snug break-keep text-(color:--color-sub-text)"
      >
        같은 이름의 상품설명서로 등록한 검수가 있어요.
      </p>
      <div className="mt-[calc(14*var(--review-pixel))] flex flex-wrap justify-end gap-[calc(12*var(--review-pixel))]">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="workflow-control workflow-press sona-action sona-clay min-w-[calc(84*var(--review-pixel))]"
          data-tone="mist"
        >
          취소
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="workflow-control workflow-press sona-action sona-clay min-w-[calc(108*var(--review-pixel))]"
          data-tone="primary"
        >
          계속 진행
        </button>
      </div>
    </dialog>
  );
}
