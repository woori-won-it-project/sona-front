import { useId, useRef } from 'react';
import clayPolicy from '@/assets/document-registration/clay-policy.png';
import claySummary from '@/assets/document-registration/clay-summary.png';
import { documentSize } from '@/pages/documentRegistrationState';

import useDocumentDropZone from './useDocumentDropZone';

const action = 'workflow-control workflow-press sona-action sona-clay';

export default function DocumentUploadCard({
  kind,
  title,
  description,
  document,
  uploading,
  saved,
  disabled,
  errorId,
  onAttach,
  onRemove,
}) {
  const headingId = useId();
  const picker = useRef(null);
  const locked = disabled || uploading;
  const dropZone = useDocumentDropZone({ locked, onDrop: onAttach });
  const status = uploading
    ? '업로드 중'
    : document
      ? saved
        ? '등록 완료'
        : '첨부 완료'
      : '등록 필요';

  return (
    <section
      aria-labelledby={headingId}
      aria-describedby={errorId}
      aria-busy={uploading}
      {...dropZone}
      data-editable={!locked && !saved}
      className="workflow-control document-upload-card flex min-w-0 flex-col rounded-[calc(14*var(--review-pixel))] border border-(--color-border) bg-(--color-surface) p-[calc(22*var(--review-pixel))]"
    >
      <div className="flex items-center justify-between gap-[calc(8*var(--review-pixel))]">
        <h2
          id={headingId}
          className="text-[length:calc(20*var(--review-pixel))] leading-[calc(28*var(--review-pixel))] font-medium"
        >
          {title}
        </h2>
        <span
          className="document-status sona-clay grid h-[calc(34*var(--review-pixel))] w-[calc(94*var(--review-pixel))] shrink-0 place-items-center rounded-[calc(8*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] font-semibold"
          data-tone={(uploading ? kind === 'policy' : Boolean(document)) ? 'success' : undefined}
          role="status"
        >
          <span key={status} className="workflow-feedback">
            {status}
          </span>
        </span>
      </div>
      <div className="document-drop-surface mt-[calc(12*var(--review-pixel))] flex min-h-[calc(143*var(--review-pixel))] flex-1 items-center justify-between gap-[calc(12*var(--review-pixel))] rounded-[calc(12*var(--review-pixel))] border border-dashed border-(--color-warm-taupe) bg-(--color-background) px-[calc(24*var(--review-pixel))] py-[calc(8*var(--review-pixel))]">
        <div key={document?.name ?? 'empty'} className="workflow-feedback min-w-0">
          {document ? (
            <>
              <p className="text-[length:calc(17*var(--review-pixel))] leading-[calc(24*var(--review-pixel))] font-medium break-all">
                {document.name}
              </p>
              <p className="mt-[calc(8*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] text-(color:--color-sub-text)">
                {documentSize(document.size)}
              </p>
            </>
          ) : (
            <>
              <p className="text-[length:calc(14*var(--review-pixel))] leading-normal text-(color:--color-sub-text)">
                {description}
              </p>
              <p className="mt-2 text-(color:--color-sub-text)">PDF · 최대 20MB</p>
            </>
          )}
        </div>
        <img
          className="document-clay-icon"
          src={kind === 'summary' ? clayPolicy : claySummary}
          data-document-kind={kind}
          alt=""
        />
      </div>
      {!saved && (
        <div className="mt-[calc(16*var(--review-pixel))] flex items-center justify-between gap-[calc(12*var(--review-pixel))]">
          <input
            ref={picker}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            hidden
            disabled={locked}
            aria-label={`${title} PDF 파일 선택`}
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files);
              event.currentTarget.value = '';
              void onAttach(files);
            }}
          />
          <button
            type="button"
            disabled={locked}
            onClick={() => picker.current?.click()}
            className={action + ' document-primary-action'}
            data-tone="primary"
            aria-label={`${title} ${document ? '파일 교체' : '파일 선택'}`}
          >
            {document ? '파일 교체' : '파일 선택'}
          </button>
          {document && (
            <button
              type="button"
              disabled={locked}
              onClick={onRemove}
              aria-label={`${title} 삭제`}
              className={action}
              data-tone="danger"
            >
              삭제
            </button>
          )}
        </div>
      )}
    </section>
  );
}
