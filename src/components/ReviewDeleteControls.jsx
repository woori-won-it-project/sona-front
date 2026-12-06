import { useEffect, useRef } from 'react';
import trashIcon from '@/assets/review-home/clay-trash.png';

const action = 'workflow-control workflow-press sona-action sona-clay';

export function ReviewDeleteButton({ review, disabled, onClick, className = '' }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onClick(review)}
      aria-label={(review.filename ?? '파일명 없음') + ' 삭제하기'}
      className={
        'workflow-control workflow-press grid size-8 shrink-0 cursor-pointer place-items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-focus) disabled:cursor-not-allowed disabled:opacity-40 ' +
        className
      }
    >
      <img src={trashIcon} alt="" className="size-[calc(20*var(--review-pixel))] object-contain" />
    </button>
  );
}

export function DeleteDialog({ open, target, pending, error, onCancel, onConfirm }) {
  const dialog = useRef(null);
  const completed = target.review.status === 'COMPLETED';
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
      className="workflow-dialog fixed inset-0 m-auto max-h-[90dvh] w-[calc(460*var(--review-pixel))] max-w-[95vw] overflow-y-auto rounded-[calc(16*var(--review-pixel))] bg-(--color-surface) px-[calc(28*var(--review-pixel))] py-[calc(22*var(--review-pixel))] text-(color:--color-text) backdrop:bg-[#293f56]/[.26]"
    >
      <h2
        id="delete-title"
        className="text-[length:calc(23*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(27*var(--review-pixel))] font-bold"
      >
        {completed ? '완료된 검수를 삭제하시겠습니까?' : '진행 중인 검수를 삭제할까요?'}
      </h2>
      <p
        id="delete-filename"
        className="mt-[calc(11*var(--review-pixel))] text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(19*var(--review-pixel))] wrap-anywhere"
      >
        {target.review.filename ?? '파일명 없음'}
      </p>
      <p
        id="delete-description"
        className="mt-[calc(13*var(--review-pixel))] rounded-[calc(8*var(--review-pixel))] bg-[#faeae7] px-[calc(12*var(--review-pixel))] py-[calc(9*var(--review-pixel))] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(18*var(--review-pixel))] text-[#913936]"
      >
        {completed
          ? '이 검수에 등록한 문서와 모든 분석 리포트가 삭제되며, 복구할 수 없어요.'
          : target.replace
            ? '새 문서를 등록하면 이 검수의 진행 내용이 삭제돼요.'
            : '이 문서의 검수 진행 내용은 삭제돼요.'}
      </p>
      {error && (
        <p
          role="alert"
          className="mt-[calc(7*var(--review-pixel))] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(17*var(--review-pixel))] font-medium text-[#883f3b]"
        >
          {error}
        </p>
      )}
      <div
        className="mt-[calc(14*var(--review-pixel))] flex flex-wrap justify-end gap-[calc(12*var(--review-pixel))]"
        aria-busy={pending}
      >
        <button
          type="button"
          autoFocus
          disabled={pending}
          onClick={onCancel}
          className={action + ' min-w-[calc(84*var(--review-pixel))]'}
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
            (target.replace
              ? ' min-w-[calc(192*var(--review-pixel))]'
              : ' min-w-[calc(108*var(--review-pixel))]')
          }
          data-tone="danger-solid"
        >
          {pending
            ? '삭제 중…'
            : completed
              ? '삭제'
              : target.replace
                ? '삭제하고 새 문서 등록'
                : '검수 삭제'}
        </button>
      </div>
    </dialog>
  );
}
