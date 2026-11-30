import { useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router';
import useDocumentDropZone from '@/components/documents/useDocumentDropZone';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import { useRevisedDocument } from '@/hooks/useRevisedDocument';
import { createRevisedFileSelection, fileFormat, megabytes } from './revisedDocumentState';
import { reportRoute } from './analysisReportState';
import { reviewHomeRoute } from './reviewHomeState';
import { fileErrors } from './documentRegistrationState';
import './documentRegistration.css';

const card =
  'rounded-[calc(14*var(--review-pixel))] border border-[#e2e8f0] bg-white p-[calc(20*var(--review-pixel))] shadow-[0_2px_8px_#172b4d14]';
const heading = 'text-[length:calc(18*var(--review-pixel))] font-semibold';
const buttonBase =
  'workflow-control workflow-press inline-flex min-h-[calc(40*var(--review-pixel))] items-center justify-center rounded-[calc(10*var(--review-pixel))] border px-[calc(16*var(--review-pixel))] text-center text-[length:calc(14*var(--review-pixel))] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067ac]';
const button = `${buttonBase} cursor-pointer border-[#e2e8f0] bg-white text-[#64748b] hover:bg-[#eaf5fc] disabled:cursor-not-allowed`;
const primary = `${buttonBase} cursor-pointer border-[#004c80] bg-[#0067ac] text-white hover:bg-[#004c80] shadow-[0_2px_4px_#172b4d17]`;

function FileRow({ name, size, version }) {
  const format = fileFormat(name);
  return (
    <div className="mt-[calc(12*var(--review-pixel))] grid min-h-[calc(52*var(--review-pixel))] grid-cols-[auto_minmax(0,1fr)] items-center gap-[calc(10*var(--review-pixel))] rounded-[calc(8*var(--review-pixel))] bg-[#eaf5fc] px-[calc(14*var(--review-pixel))] py-[calc(8*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] sm:grid-cols-[auto_minmax(0,1fr)_auto_auto_auto]">
      <span
        className={`justify-self-start rounded bg-[#f7f9fc] px-[calc(7*var(--review-pixel))] py-[calc(5*var(--review-pixel))] text-[length:calc(12*var(--review-pixel))] font-medium ${format === 'PDF' ? 'text-[#dc2626]' : 'text-[#0067ac]'}`}
      >
        {format}
      </span>
      <span className="min-w-0 font-medium wrap-anywhere">{name}</span>
      <span>상품설명서</span>
      <span className="text-[#64748b]">{version}</span>
      <span className="text-[#64748b] sm:text-right">{megabytes(size)}</span>
    </div>
  );
}

function Upload({ reviewId, experimentId, search }) {
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const navigate = useNavigate();
  const context = useRevisedDocument({
    reviewId,
    experimentId,
    mock,
    scenario: search.get('scenario'),
    personaSource: search.get('personaSource') === '1',
    personaScenario: search.get('personaScenario'),
  });
  const [{ file, validation }, setSelection] = useState({ file: null, validation: null });
  const [selection] = useState(() => createRevisedFileSelection(setSelection));
  const picker = useRef(null);
  const [dropError, setDropError] = useState(null);
  const submitting = useRef(false);
  const registrationSucceeded = useRef(false);
  const blocker = useBlocker(() => Boolean(file) && !registrationSucceeded.current);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (submitting.current) {
      blocker.reset();
      return;
    }
    if (window.confirm('등록하지 않은 첨부 파일이 있어요. 화면을 나갈까요?')) blocker.proceed();
    else blocker.reset();
  }, [blocker]);
  useEffect(() => {
    if (!file) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [file]);
  useEffect(
    () => () => {
      selection.invalidate();
    },
    [selection],
  );
  async function select(files) {
    if (!files.length || submitting.current) return;
    context.start.reset();
    if (files.length !== 1) {
      setDropError(fileErrors.count);
      return;
    }
    setDropError(null);
    await selection.select(files[0]);
  }
  function remove() {
    context.start.reset();
    setDropError(null);
    selection.remove();
    picker.current.value = '';
  }
  const reportPath = reportRoute({ reviewId, experimentId, search });
  const original = context.data?.original;
  const version = context.data?.nextVersion;
  const canStart =
    mock &&
    context.isSuccess &&
    context.data.available &&
    version >= 2 &&
    !dropError &&
    validation?.state === 'unverified';
  const pending = context.start?.isPending;
  const error = context.start?.error;
  const dropZone = useDocumentDropZone({ locked: pending, onDrop: select });
  const invalid = Boolean(dropError || error || validation?.state === 'invalid');
  const validationMessage =
    dropError ??
    (error
      ? ((error.state === 'invalid' ? error.message : null) ??
        '수정 문서를 등록하지 못했어요. 다시 시도해 주세요.')
      : validation?.message);

  async function startMock() {
    if (!canStart || submitting.current) return;
    submitting.current = true;
    try {
      const run = await context.start.mutateAsync(file);
      registrationSucceeded.current = true;
      const path = `/reviews/${encodeURIComponent(run.reviewId)}/experiments/${encodeURIComponent(run.experimentId)}/rerun/${encodeURIComponent(run.documentVersion)}`;
      navigate(`${path}?${search}`);
    } catch {
      // Mutation errors are rendered with the selected file still attached.
    } finally {
      submitting.current = false;
    }
  }
  return (
    <ReviewWorkspaceLayout
      homePath={reviewHomeRoute(mock, search)}
      reportPath={reportPath}
      activeSection="report"
      contentClassName="workflow-swap"
    >
      <h1 className="text-[length:calc(32*var(--review-pixel))] leading-tight font-semibold">
        상품설명서 업로드
      </h1>
      <p className="mt-[calc(8*var(--review-pixel))] text-[length:calc(16*var(--review-pixel))] leading-[calc(19*var(--review-pixel))] text-[#64748b]">
        이전 단계에서 승인한 설명문을 반영한 상품설명서 PDF를 선택하세요.
      </p>
      <section
        className={`${card} mt-[calc(22*var(--review-pixel))]`}
        aria-busy={context.isFetching}
      >
        <h2 className={heading}>최초 실험에 사용한 문서</h2>
        {original ? (
          <div className="workflow-swap">
            <FileRow {...original} version="V1 · 원본" />
          </div>
        ) : (
          <p role={context.isError ? 'alert' : 'status'} className="my-3 text-[#64748b]">
            {context.isPending
              ? '최초 실험 정보를 불러오고 있어요.'
              : context.isError
                ? '최초 실험 정보를 불러오지 못했어요.'
                : '최초 실험에 사용한 문서를 확인할 수 없어요.'}
          </p>
        )}
        {context.isError && (
          <button
            type="button"
            className={button}
            disabled={context.isFetching}
            onClick={() => void context.refetch()}
          >
            다시 시도
          </button>
        )}
        <p className="mt-[calc(7*var(--review-pixel))] text-[length:calc(13*var(--review-pixel))] leading-[calc(16*var(--review-pixel))] text-[#64748b]">
          최초 실험과 동일한 검증 질문과 페르소나로 수정 문서를 재실험해요.
        </p>
      </section>
      <section
        {...dropZone}
        data-editable={Boolean(file) && !pending}
        aria-busy={pending}
        className={`${card} workflow-control mt-[calc(16*var(--review-pixel))] ${file ? 'document-upload-card' : ''}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={heading}>수정 상품설명서 등록</h2>
          {version && (
            <span className="rounded-md bg-[#eaf5fc] px-2 py-1 text-[length:calc(13*var(--review-pixel))] font-medium text-[#0067ac]">
              V{version} · 수정본
            </span>
          )}
        </div>
        <input
          ref={picker}
          type="file"
          accept=".pdf,application/pdf"
          aria-label="수정 상품설명서 파일 선택"
          className="hidden"
          disabled={pending}
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files);
            event.currentTarget.value = '';
            void select(files);
          }}
        />
        {file ? (
          <>
            <div
              key={JSON.stringify([file.name, file.size, file.lastModified])}
              className="workflow-swap"
            >
              <FileRow
                name={file.name}
                size={file.size}
                version={version ? `V${version} · 수정본` : '예정 버전 확인 필요'}
              />
            </div>
            <div className="mt-[calc(8*var(--review-pixel))] flex flex-wrap items-center justify-end gap-[calc(10*var(--review-pixel))]">
              {validationMessage && (
                <p
                  id="revised-file-validation"
                  key={validationMessage}
                  role={invalid ? 'alert' : 'status'}
                  className={`workflow-feedback min-w-0 flex-1 text-[length:calc(13*var(--review-pixel))] ${invalid ? 'text-[#b91c1c]' : 'text-[#64748b]'}`}
                >
                  {validationMessage}
                </p>
              )}
              <button
                className={`${button} shrink-0`}
                type="button"
                onClick={remove}
                disabled={pending}
              >
                첨부 해제
              </button>
            </div>
          </>
        ) : (
          <div
            data-dragging={dropZone['data-dragging']}
            data-editable={!pending}
            className="workflow-control workflow-swap document-upload-card mt-[calc(12*var(--review-pixel))] flex flex-col items-center gap-[calc(8*var(--review-pixel))] rounded-[calc(10*var(--review-pixel))] border border-dashed border-[#b8d5e8] bg-[#f7f9fc] p-[calc(16*var(--review-pixel))] text-center"
          >
            <svg
              className="size-[calc(24*var(--review-pixel))] text-[#0067ac]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 16V4m-4 4 4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
            </svg>
            <p className="text-[length:calc(15*var(--review-pixel))] text-[#64748b]">
              승인 문구를 반영한 PDF를 선택해 주세요.
            </p>
            <button type="button" className={primary} onClick={() => picker.current.click()}>
              PDF 선택하기
            </button>
            {dropError && (
              <p
                id="revised-file-validation"
                role="alert"
                className="workflow-feedback text-[length:calc(13*var(--review-pixel))] text-[#b91c1c]"
              >
                {dropError}
              </p>
            )}
          </div>
        )}
      </section>
      <footer className="mt-[calc(22*var(--review-pixel))] flex justify-between gap-[calc(12*var(--review-pixel))]">
        <Link to={reportPath} className={button}>
          ← 분석 리포트로
        </Link>
        <button
          type="button"
          disabled={!canStart || pending}
          aria-busy={pending}
          onClick={() => void startMock()}
          aria-describedby={validationMessage ? 'revised-file-validation' : undefined}
          className={
            canStart && !pending
              ? primary
              : `${buttonBase} cursor-not-allowed border-[#e2e8f0] bg-[#e2e8f0] text-[#64748b]`
          }
        >
          {pending ? <span className="workflow-feedback">등록 중…</span> : '재실험 하기'}
        </button>
      </footer>
    </ReviewWorkspaceLayout>
  );
}

export default function RevisedDocumentPage() {
  const { reviewId, experimentId } = useParams();
  const [search] = useSearchParams();
  return (
    <Upload
      key={JSON.stringify([reviewId, experimentId, search.toString()])}
      {...{ reviewId, experimentId, search }}
    />
  );
}
