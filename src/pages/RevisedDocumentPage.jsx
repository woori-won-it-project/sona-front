import { useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useParams, useSearchParams } from 'react-router';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import { useRevisedDocument } from '@/hooks/useRevisedDocument';
import { createRevisedFileSelection, fileFormat, megabytes } from './revisedDocumentState';

const card =
  'rounded-[calc(14*var(--review-pixel))] border border-[#e2e8f0] bg-white p-[calc(19*var(--review-pixel))] shadow-[0_2px_8px_#172b4d14]';
const button =
  'rounded-md border border-[#e2e8f0] bg-white px-6 py-2 font-semibold text-[#64748b] shadow-sm focus-visible:outline-2 focus-visible:outline-[#0067ac]';

function FileRow({ name, size, version }) {
  const format = fileFormat(name);
  return (
    <div className="mt-3 grid min-h-[calc(52*var(--review-pixel))] grid-cols-[auto_minmax(0,1fr)_1fr_1fr_1fr] items-center gap-3 rounded-lg bg-[#eaf5fc] px-3 text-center text-[length:calc(14*var(--review-pixel))]">
      <span
        className={`rounded bg-[#f7f9fc] px-2 py-1 text-xs ${format === 'PDF' ? 'text-[#dc2626]' : 'text-[#0067ac]'}`}
      >
        {format}
      </span>
      <span className="min-w-0 py-2 wrap-anywhere">{name}</span>
      <span>상품설명서</span>
      <span className="text-[#64748b]">{version}</span>
      <span className="text-[#64748b]">{megabytes(size)}</span>
    </div>
  );
}

function Upload({ reviewId, experimentId, search }) {
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const context = useRevisedDocument({
    reviewId,
    experimentId,
    mock,
    scenario: search.get('scenario'),
  });
  const [{ file, validation }, setSelection] = useState({ file: null, validation: null });
  const [selection] = useState(() => createRevisedFileSelection(setSelection));
  const picker = useRef(null);
  const blocker = useBlocker(Boolean(file));
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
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
  async function select(event) {
    await selection.select(event.target.files?.[0]);
  }
  function remove() {
    selection.remove();
    picker.current.value = '';
  }
  const reportPath = `/reviews/${encodeURIComponent(reviewId)}/experiments/${encodeURIComponent(experimentId)}/report?${search}`;
  const original = context.data?.original;
  const version = context.data?.nextVersion;
  return (
    <ReviewWorkspaceLayout
      homePath={'/reviews' + (mock ? '?mock=1' : '')}
      reportPath={reportPath}
      activeSection="report"
    >
      <h1 className="text-[length:calc(32*var(--review-pixel))] font-semibold">
        상품설명서 업로드
      </h1>
      <p className="mt-2 text-[length:calc(16*var(--review-pixel))] text-[#64748b]">
        이전 단계에서 승인한 설명문을 반영한 상품설명서 PDF를 선택하세요.
      </p>
      <section
        className={`${card} mt-5 min-h-[calc(136*var(--review-pixel))]`}
        aria-busy={context.isFetching}
      >
        <h2 className="font-medium">최초 실험에 사용한 문서</h2>
        {original ? (
          <FileRow {...original} version="V1 · 원본" />
        ) : (
          <p role={context.isError ? 'alert' : 'status'} className="my-3 text-[#64748b]">
            {context.isPending
              ? '최초 실험 정보를 불러오고 있어요.'
              : context.isError
                ? '최초 실험 정보를 불러오지 못했어요.'
                : '최초 실험 원본 문서와 다음 버전의 서버 조회 연동이 필요해요.'}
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
        <p className="mt-2 text-[length:calc(13*var(--review-pixel))] text-[#64748b]">
          최초 실험과 동일한 검증 질문과 페르소나로 수정 문서를 재실험해요.
        </p>
      </section>
      <section className={`${card} mt-1 min-h-[calc(230*var(--review-pixel))]`}>
        <h2 className={`font-medium ${file ? '' : 'text-[#0067ac]'}`}>
          {file ? '선택한 수정 문서' : '업로드할 수정 상품설명서'}
        </h2>
        <input
          ref={picker}
          type="file"
          accept=".pdf,application/pdf"
          aria-label="수정 상품설명서 파일 선택"
          className="hidden"
          onChange={select}
        />
        {file ? (
          <>
            <FileRow
              name={file.name}
              size={file.size}
              version={version ? `V${version} · 수정본` : '예정 버전 확인 필요'}
            />
            <div className="mt-3 flex items-start justify-between gap-4">
              <div role="status" className="min-w-0 text-sm text-[#64748b]">
                {validation?.error === 'type' ? (
                  <>
                    <p className="font-semibold text-[#dc2626]">PDF로 저장한 뒤 첨부해 주세요.</p>
                    {mock && (
                      <p>시연에서는 파일 목록에서 최종 상품설명서 PDF를 선택할 수 있어요.</p>
                    )}
                  </>
                ) : (
                  validation?.message
                )}
              </div>
              <button className={`${button} shrink-0`} type="button" onClick={remove}>
                첨부 해제
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-3 text-[#64748b]">승인 문구를 반영한 PDF를 선택해 주세요.</p>
            <p className="mt-3">
              {context.data?.productName} {version ? `V${version} · 수정본` : '예정 버전 확인 필요'}
            </p>
            <button
              type="button"
              className={`${button} mt-4 text-[#0067ac]`}
              onClick={() => picker.current.click()}
            >
              PDF 선택하기
            </button>
          </>
        )}
      </section>
      <footer className="mt-[calc(60*var(--review-pixel))] flex items-end justify-between gap-4">
        <Link to={reportPath} className={button}>
          ← 분석 리포트로
        </Link>
        <div className="text-center">
          <p className="mb-2 text-xs text-[#64748b]">
            {!file
              ? 'PDF 선택 후 이용 가능'
              : validation?.error === 'type'
                ? 'PDF 파일만 재실험 가능'
                : validation?.state === 'checking'
                  ? '파일 확인 중'
                  : 'PDF 내용 검증 연동 필요'}
          </p>
          <button
            type="button"
            disabled
            className="h-[calc(40*var(--review-pixel))] w-[calc(200*var(--review-pixel))] rounded-[10px] bg-[#e2e8f0] font-semibold text-[#64748b]"
          >
            재실험 하기
          </button>
        </div>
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
