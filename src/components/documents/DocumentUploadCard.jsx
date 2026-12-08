import FigmaImage from '@/components/FigmaImage';
import { useId, useRef } from 'react';
import clayPolicy from '@/assets/figma-icons/registration-policy.png';
import claySummary from '@/assets/figma-icons/registration-summary.png';
import { documentSize, maxDocumentMegabytes } from '@/pages/documentRegistrationState';

import useDocumentDropZone from './useDocumentDropZone';

const action = 'workflow-control workflow-press sona-action sona-clay';

export default function DocumentUploadCard({
  kind,
  title,
  description,
  note,
  document,
  uploading,
  saved,
  readOnly,
  disabled,
  error,
  onAttach,
  onRemove,
}) {
  const headingId = useId();
  const errorId = useId();
  const picker = useRef(null);
  const locked = disabled || readOnly || uploading;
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
      aria-describedby={error ? errorId : undefined}
      aria-busy={uploading}
      {...dropZone}
      data-editable={!locked}
      className="workflow-control document-upload-card flex min-w-0 flex-col rounded-[calc(16*var(--review-pixel))] bg-(--color-surface)"
    >
      <div className="document-card-heading flex items-center justify-between gap-[calc(8*var(--review-pixel))]">
        <h2
          id={headingId}
          className="text-[length:calc(20*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(28*var(--review-pixel))] font-medium"
        >
          {title}
        </h2>
        <span
          className="document-status sona-clay grid h-[calc(34*var(--review-pixel))] w-[calc(94*var(--review-pixel))] shrink-0 place-items-center rounded-[calc(8*var(--review-pixel))] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] font-semibold"
          data-tone={uploading ? 'uploading' : document ? 'success' : undefined}
          role="status"
        >
          <span key={status} className="workflow-feedback">
            {status}
          </span>
        </span>
      </div>
      <div className="document-drop-surface mt-[calc(12*var(--review-pixel))] flex min-h-[calc(143*var(--review-pixel))] flex-1 items-center justify-between gap-[calc(12*var(--review-pixel))] rounded-[calc(16*var(--review-pixel))] border border-(--color-selected) bg-[#eaf3fa] px-[calc(24*var(--review-pixel))] py-[calc(8*var(--review-pixel))]">
        <div key={document?.name ?? 'empty'} className="workflow-feedback min-w-0">
          {document ? (
            <>
              <p className="text-[length:calc(17*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(24*var(--review-pixel))] font-medium break-all">
                {document.name}
              </p>
              {!error && (
                <p className="mt-[calc(8*var(--review-pixel))] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] text-(color:--color-sub-text)">
                  {documentSize(document.size)}
                </p>
              )}
            </>
          ) : (
            <>
              {error ? (
                <p
                  id={errorId}
                  role="alert"
                  className="text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] leading-normal break-keep text-(color:--color-incorrect-text)"
                >
                  {error}
                </p>
              ) : (
                <p className="text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] leading-normal text-(color:--color-sub-text)">
                  {description}
                </p>
              )}
              <p className="mt-2 text-(color:--color-sub-text)">
                PDF · 최대 {maxDocumentMegabytes}MB
              </p>
              {note && (
                <p className="mt-1 text-[length:calc(13*var(--review-pixel)*var(--sona-font-scale))] leading-normal break-keep text-(color:--color-sub-text)">
                  {note}
                </p>
              )}
            </>
          )}
          {document && error && (
            <p
              id={errorId}
              role="alert"
              className="mt-[calc(8*var(--review-pixel))] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] break-keep text-(color:--color-incorrect-text)"
            >
              {error}
            </p>
          )}
        </div>
        <FigmaImage
          className="document-clay-icon"
          src={kind === 'summary' ? claySummary : clayPolicy}
          data-document-kind={kind}
          alt=""
        />
      </div>
      {!readOnly && (
        <div className="document-card-actions flex items-center justify-between gap-[calc(12*var(--review-pixel))]">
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
            aria-describedby={error ? errorId : undefined}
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
