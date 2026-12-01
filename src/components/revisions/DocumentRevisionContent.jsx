import { Link } from 'react-router';
import { useRevisionQuestion } from '@/hooks/useDocumentRevision';

const card =
  'min-w-0 rounded-[calc(14*var(--review-pixel))] border border-[#e2e8f0] bg-white shadow-[0_2px_8px_#172b4d14]';
const primary =
  'inline-flex items-center justify-center rounded-[calc(10*var(--review-pixel))] bg-[#0067ac] px-[calc(18*var(--review-pixel))] py-[calc(8*var(--review-pixel))] text-[length:calc(15*var(--review-pixel))] font-semibold text-white hover:bg-[#005b99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067ac] disabled:bg-[#e8f3fa] disabled:text-[#52647a]';
const secondary =
  'inline-flex items-center justify-center rounded-md border border-[#dce5ef] bg-white px-[calc(20*var(--review-pixel))] py-[calc(8*var(--review-pixel))] text-[length:calc(13*var(--review-pixel))] font-medium text-[#52647a] hover:bg-[#eef6fb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067ac] disabled:opacity-60';
const badge =
  'self-start rounded-md bg-[#e8f3fa] px-[calc(12*var(--review-pixel))] py-[calc(4*var(--review-pixel))] text-[length:calc(15*var(--review-pixel))] font-medium';
const scroll =
  'revision-scroll min-h-0 overflow-y-auto rounded-sm focus-visible:outline-2 focus-visible:outline-[#0067ac]';

export function RevisionLink({
  to,
  children,
  className = 'workflow-control workflow-press ' + secondary,
}) {
  return to ? (
    <Link className={className} to={to}>
      {children}
    </Link>
  ) : (
    <button className={className} type="button" disabled>
      {children}
    </button>
  );
}

export function RevisionBackLink({
  to,
  children,
  className = 'mt-[calc(24*var(--review-pixel))]',
}) {
  return (
    <div className={className}>
      <RevisionLink
        to={to}
        className="workflow-control workflow-press inline-flex h-[calc(38*var(--review-pixel))] w-[calc(166*var(--review-pixel))] items-center justify-center rounded-[calc(6*var(--review-pixel))] border border-[#e2e8f0] bg-white text-[length:calc(14*var(--review-pixel))] font-semibold text-[#64748b] hover:bg-[#eef6fb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067ac] disabled:opacity-60"
      >
        {children}
      </RevisionLink>
    </div>
  );
}

export function RevisionNotice({ query }) {
  if (query.isError) {
    return (
      <div className="workflow-swap my-3 flex flex-wrap items-center gap-3" role="alert">
        <p className="text-red-700">문항 정보를 불러오지 못했어요. 다시 시도해 주세요.</p>
        <button
          type="button"
          className={'workflow-control workflow-press ' + secondary}
          disabled={query.isFetching}
          onClick={() => void query.refetch({ cancelRefetch: false })}
        >
          다시 시도
        </button>
      </div>
    );
  }
  return (
    <p className="flex items-center gap-2 text-[#52647a]" role="status">
      <span
        aria-hidden="true"
        className="revision-loading-dot size-1.5 rounded-full bg-[#0067ac]"
      />{' '}
      문항 정보를 불러오고 있어요.
    </p>
  );
}

function sourceUnavailableLabel(reason) {
  return reason === 'DOCUMENT_VERSION_UNAVAILABLE' ? '문서 버전 미확인' : '상품설명서 발췌 없음';
}

export function RevisionQuestionList({ questions, getQuestionPath }) {
  if (!questions.length)
    return (
      <p className="text-[#52647a]" role="status">
        수정할 승인 문항이 없어요.
      </p>
    );
  return (
    <ol
      className={`${scroll} workflow-swap revision-question-list -m-1 grid max-h-[calc(495*var(--review-pixel))] gap-[calc(12*var(--review-pixel))] p-1`}
    >
      {questions.map(({ questionId, number, questionText, sourceUnavailableReason }) => (
        <li
          key={questionId}
          className={`${card} revision-question-card workflow-control relative flex min-h-[calc(86*var(--review-pixel))] items-center gap-[calc(18*var(--review-pixel))] px-[calc(22*var(--review-pixel))] py-3`}
        >
          <span className="shrink-0 rounded-xl bg-[#e8f3fa] px-3 py-2 text-[length:calc(16*var(--review-pixel))] font-medium text-[#0067ac]">
            Q{number}
          </span>
          <span className="min-w-0 flex-1 text-[length:calc(16*var(--review-pixel))] font-medium wrap-anywhere text-[#004c80]">
            {questionText}
            {sourceUnavailableReason && (
              <span className="mt-1 block text-[length:calc(13*var(--review-pixel))] font-normal text-[#64748b]">
                {sourceUnavailableLabel(sourceUnavailableReason)}
              </span>
            )}
          </span>
          <Link
            className={`workflow-control ${primary} shrink-0 after:absolute after:inset-0 enabled:active:bg-[#004c80]`}
            to={getQuestionPath(questionId)}
            aria-label={`Q${number} 수정 대상 보기`}
          >
            수정 대상 보기{' '}
            <span aria-hidden="true" className="ml-2">
              ›
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

function Source({ original }) {
  if (!original.filename && original.page == null) return null;
  return (
    <div className="flex min-h-[calc(58*var(--review-pixel))] items-center gap-3 rounded-[calc(10*var(--review-pixel))] border border-[#dce5ef] px-[calc(11*var(--review-pixel))] py-2 text-[length:calc(13*var(--review-pixel))]">
      <span className="rounded bg-[#f7f9fc] px-2 py-1 text-red-700" aria-hidden="true">
        PDF
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[#64748b]">출처 문서</p>
        {original.filename && <p className="wrap-anywhere text-[#004c80]">{original.filename}</p>}
      </div>
      {original.page != null && (
        <span className="shrink-0 rounded bg-[#e8f3fa] px-3 py-1 text-[#0067ac]">
          p.{original.page}
        </span>
      )}
    </div>
  );
}

function RevisionNote({ title, children }) {
  return (
    <section
      className={`${card} workflow-swap flex h-[calc(120*var(--review-pixel))] flex-col gap-[calc(6*var(--review-pixel))] px-[calc(20*var(--review-pixel))] py-[calc(15*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] leading-[calc(18*var(--review-pixel))] text-[#52647a]`}
    >
      <h2 className="shrink-0 font-medium text-[#334155]">{title}</h2>
      <div
        className={`${scroll} flex-1 text-[length:calc(13*var(--review-pixel))] leading-normal wrap-anywhere whitespace-pre-line`}
        tabIndex={0}
      >
        {children}
      </div>
    </section>
  );
}

export function RevisionComparison({ revision, questionId, getUploadPath, listPath }) {
  const { detail, generating, uncertain, ready, generate, check, failed } = useRevisionQuestion(
    revision,
    questionId,
  );
  const { original, suggestion, nextVersion } = detail.data ?? {};
  const uploadPath =
    suggestion &&
    original &&
    getUploadPath?.({
      ...revision.scope,
      questionId,
      suggestionId: suggestion.suggestionId,
      documentId: original.documentId,
      documentVersion: original.version,
    });
  const panel = `${card} flex min-h-[calc(252*var(--review-pixel))] flex-col gap-[calc(16*var(--review-pixel))] p-[calc(22*var(--review-pixel))] lg:h-[calc(252*var(--review-pixel))]`;

  return (
    <>
      <div className="workflow-swap grid gap-x-[calc(20*var(--review-pixel))] gap-y-[calc(22*var(--review-pixel))] md:grid-cols-2">
        <section className={panel} aria-label="기존 설명문" aria-busy={detail.isFetching}>
          <h2 className={`${badge} text-[#52647a]`}>
            기존 설명문{original?.version != null ? `(V${original.version})` : ''}
          </h2>
          {!revision.canGenerate ? (
            <p role="status" className="text-[#52647a]">
              현재 서버에서 이 실험에 사용한 상품설명서 원문을 조회할 수 없어요.
            </p>
          ) : detail.isError || !detail.data ? (
            <RevisionNotice query={detail} />
          ) : original ? (
            <>
              <div
                className={`${scroll} flex-1 text-[length:calc(18*var(--review-pixel))] wrap-anywhere whitespace-pre-wrap`}
                tabIndex={0}
              >
                {original.text}
              </div>
              <Source original={original} />
            </>
          ) : (
            <p className="text-[#52647a]">
              {detail.data.sourceUnavailableReason === 'DOCUMENT_VERSION_UNAVAILABLE'
                ? '이 실험에서 사용한 상품설명서 버전을 확인할 수 없어요.'
                : '이 문항에 연결된 상품설명서 발췌가 없어요.'}
            </p>
          )}
        </section>
        <section className={`${panel} relative`} aria-label="수정 설명문" aria-busy={generating}>
          <h2 className={`${badge} text-[#0067ac]`}>
            수정 설명문{nextVersion != null ? `(V${nextVersion})` : ''}
          </h2>
          {suggestion ? (
            <div
              className={`${scroll} workflow-swap flex-1 border-l-[calc(3*var(--review-pixel))] border-[#0067ac] bg-[#f1f7fb] px-[calc(14*var(--review-pixel))] py-[calc(8*var(--review-pixel))] text-[length:calc(20*var(--review-pixel))] leading-normal font-medium wrap-anywhere whitespace-pre-wrap text-[#172b4d]`}
              tabIndex={0}
            >
              {suggestion.text}
            </div>
          ) : (
            <div className="grid flex-1 content-center justify-items-center gap-2 text-center text-[length:calc(14*var(--review-pixel))] lg:absolute lg:inset-0 lg:px-[calc(22*var(--review-pixel))]">
              {uncertain ? (
                <>
                  <p className="workflow-swap text-[#52647a]" role="alert">
                    생성 요청의 처리 여부를 확인하지 못했어요. 저장 상태를 확인해 주세요.
                  </p>
                  <button
                    type="button"
                    className={'workflow-control workflow-press ' + secondary}
                    disabled={detail.isFetching}
                    onClick={() => void check()}
                  >
                    생성 상태 확인
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className={`workflow-control workflow-press ${primary} min-w-[calc(230*var(--review-pixel))]`}
                    disabled={!ready}
                    onClick={() => void generate()}
                  >
                    {generating ? (
                      <span role="status" className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="revision-loading-dot size-1.5 rounded-full bg-current"
                        />
                        수정 문구 생성 중...
                      </span>
                    ) : (
                      'AI 수정 문구 생성하기'
                    )}
                  </button>
                  {failed && !generating && (
                    <p role="alert" className="workflow-swap text-red-700">
                      수정 문구를 생성하지 못했어요. 다시 시도해 주세요.
                    </p>
                  )}
                  {!revision.canGenerate ? (
                    <p className="text-[#64748b]">
                      현재 서버 연동에서는 수정 문구를 생성할 수 없어요.
                    </p>
                  ) : detail.isSuccess && !original && !detail.isFetching ? (
                    <p className="text-[#64748b]">
                      원문이 연결되어야 수정 문구를 생성할 수 있어요.
                    </p>
                  ) : null}
                </>
              )}
            </div>
          )}
        </section>
        {suggestion?.reason && (
          <RevisionNote title="수정 제안 근거">{suggestion.reason}</RevisionNote>
        )}
        {suggestion?.checks?.length > 0 && (
          <RevisionNote title="승인 전 확인 사항">
            <ul>
              {suggestion.checks.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </RevisionNote>
        )}
      </div>
      {uploadPath && (
        <div className="workflow-swap mt-5">
          <RevisionLink to={uploadPath}>수정 문서 등록으로</RevisionLink>
        </div>
      )}
      <RevisionBackLink
        to={listPath}
        className={
          suggestion
            ? 'mt-[calc(22*var(--review-pixel))]'
            : 'mt-[calc(24*var(--review-pixel))] ml-[calc(3*var(--review-pixel))]'
        }
      >
        ← 검증 문항 목록으로
      </RevisionBackLink>
    </>
  );
}
