import NavigationArrow from '@/components/NavigationArrow';
import FigmaImage from '@/components/FigmaImage';
import { Link } from 'react-router';
import documentIcon from '@/assets/figma-icons/approval-document.png';
import { useRevisionQuestion } from '@/hooks/useDocumentRevision';
import { changeLabel, diffText, evidenceLine } from '@/pages/documentRevisionState';

const LEVEL_TONES = {
  RISK: ['위험', 'bg-[#fdecec] text-[#c62828]'],
  CAUTION: ['주의', 'bg-[#fff4e0] text-[#a15c00]'],
  GOOD: ['양호', 'bg-[#e7f6ec] text-[#1b7a3d]'],
};

const ERROR_MESSAGES = {
  REVISION_SOURCE_UNAVAILABLE:
    '설명서에서 이 문항의 근거 문장을 찾지 못해 수정 제안을 만들 수 없어요.',
  REVISION_GENERATION_FAILED:
    'AI 가 사실(숫자·핵심 문구)을 지키는 수정안을 만들지 못했어요. 다시 시도해 주세요.',
  AI_CALL_FAILED: 'AI 호출에 실패했어요. 잠시 뒤 다시 시도해 주세요.',
  REPORT_NOT_READY: '실험이 끝나야 수정 제안을 만들 수 있어요.',
  RECOVERY_EXHAUSTED: '수정 제안을 만드는 중 여러 번 중단돼 멈췄어요. 다시 시도해 주세요.',
  INTERRUPTED: '서버가 다시 시작돼 수정 제안 만들기가 중단됐어요. 다시 시도해 주세요.',
  INTERNAL_ERROR: '수정 제안을 만드는 중 오류가 났어요. 다시 시도해 주세요.',
};

const card = 'revision-panel min-w-0 rounded-[calc(20*var(--review-pixel))]';
const primary =
  'inline-flex items-center justify-center rounded-[calc(10*var(--review-pixel))] sona-primary px-[calc(18*var(--review-pixel))] py-[calc(8*var(--review-pixel))] text-[length:calc(15*var(--review-pixel))] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)';
const secondary =
  'inline-flex items-center justify-center rounded-md border border-(--color-border) bg-(--color-surface) px-[calc(20*var(--review-pixel))] py-[calc(8*var(--review-pixel))] text-[length:calc(13*var(--review-pixel))] font-medium text-(color:--color-sub-text) hover:bg-(--color-surface-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) disabled:opacity-60';
const badge =
  'self-start rounded-md bg-(--color-selected) px-[calc(12*var(--review-pixel))] py-[calc(4*var(--review-pixel))] text-[length:calc(15*var(--review-pixel))] font-medium';
const scroll =
  'revision-scroll min-h-0 overflow-y-auto rounded-sm focus-visible:outline-2 focus-visible:outline-(--color-primary)';
const comparisonGrid =
  'grid min-w-0 gap-x-[calc(20*var(--review-pixel))] gap-y-[calc(22*var(--review-pixel))] md:grid-cols-2';
const comparisonSize =
  'min-w-0 min-h-[calc(300*var(--review-pixel))] lg:min-h-[calc(400*var(--review-pixel))]';

export function RevisionLink({
  to,
  children,
  className = 'workflow-control workflow-press ' + secondary,
  tone,
}) {
  return to ? (
    <Link className={className} data-tone={tone} to={to}>
      {children}
    </Link>
  ) : (
    <button className={className} data-tone={tone} type="button" disabled>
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
        tone="mist"
        className="workflow-control workflow-press sona-clay inline-flex h-[calc(38*var(--review-pixel))] w-[calc(166*var(--review-pixel))] items-center justify-center rounded-[calc(12*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] font-semibold"
      >
        <NavigationArrow />
        {typeof children === 'string' ? children.replace(/^←\s*/, '') : children}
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
    <p className="flex items-center gap-2 text-(color:--color-sub-text)" role="status">
      <span
        aria-hidden="true"
        className="revision-loading-dot size-1.5 rounded-full bg-(--color-progress)"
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
      <p className="text-(color:--color-sub-text)" role="status">
        수정할 승인 문항이 없어요.
      </p>
    );
  return (
    <ol
      className={`${scroll} workflow-swap revision-question-list -m-1 grid max-h-[calc(495*var(--review-pixel))] gap-[calc(12*var(--review-pixel))] p-1`}
    >
      {questions.map(
        ({
          questionId,
          number,
          questionText,
          sourceUnavailableReason,
          level,
          accuracy,
          suggested,
          changeType,
          generating,
        }) => (
          <li
            key={questionId}
            className="revision-question-card workflow-control relative flex min-h-[calc(86*var(--review-pixel))] min-w-0 items-center gap-[calc(18*var(--review-pixel))] rounded-[calc(16*var(--review-pixel))] bg-(--color-surface) px-[calc(23*var(--review-pixel))] py-3"
          >
            <span className="shrink-0 rounded-xl bg-(--color-selected) px-3 py-2 text-[length:calc(16*var(--review-pixel))] font-medium text-(color:--color-link)">
              Q{number}
            </span>
            <span className="min-w-0 flex-1 text-[length:calc(16*var(--review-pixel))] font-medium wrap-anywhere text-(color:--color-hover)">
              {questionText}
              {(level || suggested || generating || sourceUnavailableReason) && (
                <span className="mt-1 flex flex-wrap items-center gap-[calc(6*var(--review-pixel))] text-[length:calc(13*var(--review-pixel))] font-normal text-(color:--color-sub-text)">
                  {LEVEL_TONES[level] && (
                    <span
                      className={`rounded px-1.5 py-0.5 font-semibold ${LEVEL_TONES[level][1]}`}
                    >
                      {LEVEL_TONES[level][0]}
                    </span>
                  )}
                  {accuracy != null && <span>정답률 {Math.round(accuracy)}%</span>}
                  {suggested && (
                    <span className="rounded bg-(--color-selected) px-1.5 py-0.5 text-(color:--color-link)">
                      제안 있음 · {changeLabel(changeType)}
                    </span>
                  )}
                  {generating && (
                    <span className="rounded bg-(--color-selected) px-1.5 py-0.5 text-(color:--color-link)">
                      제안 만드는 중
                    </span>
                  )}
                  {sourceUnavailableReason && (
                    <span>{sourceUnavailableLabel(sourceUnavailableReason)}</span>
                  )}
                </span>
              )}
            </span>
            <Link
              data-tone="primary"
              className="workflow-control workflow-press sona-clay inline-flex min-h-[calc(38*var(--review-pixel))] min-w-[calc(134*var(--review-pixel))] shrink-0 items-center justify-center rounded-[calc(12*var(--review-pixel))] px-[calc(13*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] font-semibold after:absolute after:inset-0"
              to={getQuestionPath(questionId)}
              aria-label={`Q${number} 수정 대상 보기`}
            >
              수정 대상 보기 <NavigationArrow direction="right" onDark />
            </Link>
          </li>
        ),
      )}
    </ol>
  );
}

function Source({ original }) {
  if (!original.filename && original.page == null) return null;
  return (
    <div className="flex min-h-[calc(58*var(--review-pixel))] items-center gap-3 rounded-[calc(10*var(--review-pixel))] border border-(--color-border) px-[calc(11*var(--review-pixel))] py-2 text-[length:calc(13*var(--review-pixel))]">
      <FigmaImage
        src={documentIcon}
        alt=""
        className="size-[calc(40*var(--review-pixel))] shrink-0 object-contain"
      />
      <div className="min-w-0 flex-1">
        <p className="text-(color:--color-sub-text)">출처 문서</p>
        {original.filename && (
          <p className="wrap-anywhere text-(color:--color-hover)">{original.filename}</p>
        )}
      </div>
      {original.page != null && (
        <span className="shrink-0 rounded bg-(--color-selected) px-3 py-1 text-(color:--color-link)">
          p.{original.page}
        </span>
      )}
    </div>
  );
}

function RevisionNote({ title, children }) {
  return (
    <section
      className={`${card} workflow-swap flex h-[calc(120*var(--review-pixel))] flex-col gap-[calc(6*var(--review-pixel))] px-[calc(20*var(--review-pixel))] py-[calc(15*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] leading-[calc(18*var(--review-pixel))] text-(color:--color-sub-text)`}
    >
      <h2 className="shrink-0 border-b border-(--color-control-border) pb-[calc(6*var(--review-pixel))] font-medium text-(color:--color-text)">
        {title}
      </h2>
      <div
        className={`${scroll} flex-1 text-[length:calc(13*var(--review-pixel))] leading-normal wrap-anywhere whitespace-pre-line`}
        tabIndex={0}
      >
        {children}
      </div>
    </section>
  );
}

function DiffBox({ label, segments, tone, original }) {
  const marked =
    tone === 'after'
      ? 'rounded-[calc(4*var(--review-pixel))] bg-[#cdeed6] px-[calc(2*var(--review-pixel))] font-semibold text-[#146c2e]'
      : 'text-[#c62828] line-through decoration-[calc(2*var(--review-pixel))]';
  return (
    <section
      aria-label={label}
      className={`revision-panel ${comparisonSize} flex flex-col gap-[calc(16*var(--review-pixel))] rounded-[calc(20*var(--review-pixel))] p-[calc(22*var(--review-pixel))]`}
    >
      <h2 className={`${badge} sona-clay text-(color:--color-sub-text)`} data-tone="mist">
        {label}
      </h2>
      <p
        className={`grow text-[length:calc(18*var(--review-pixel))] leading-[1.75] wrap-anywhere whitespace-pre-wrap text-(color:--color-text) ${tone === 'after' ? 'revision-suggestion-inset rounded-[calc(12*var(--review-pixel))] p-[calc(16*var(--review-pixel))]' : ''}`}
      >
        {segments.map((segment, index) =>
          segment.type === 'same' ? (
            <span key={index}>{segment.text}</span>
          ) : tone === 'after' ? (
            <ins key={index} className={`no-underline ${marked}`}>
              {segment.text}
            </ins>
          ) : (
            <del key={index} className={marked}>
              {segment.text}
            </del>
          ),
        )}
      </p>
      {original && <Source original={original} />}
    </section>
  );
}

/** 09.2 제안 결과: 수정 종류·위치, 바꾸기 전/후 비교, 근거 줄 (보내 준 시안 기준) */
function SuggestionView({ original, suggestion, personaCount }) {
  const before = suggestion.originalText || original?.text || '';
  const { before: removed, after: added } = diffText(before, suggestion.text);
  const where = [original?.filename, original?.page != null ? `p.${original.page}` : null]
    .filter(Boolean)
    .join(' ');
  const evidence = evidenceLine({
    readCount: original?.readCount,
    personaCount,
    aside: original?.aside,
    changes: suggestion.changes,
  });
  return (
    <div className="workflow-swap grid gap-[calc(14*var(--review-pixel))]">
      <div className="flex flex-wrap items-center gap-[calc(10*var(--review-pixel))]">
        <span className="rounded-full bg-(--color-selected) px-[calc(14*var(--review-pixel))] py-[calc(5*var(--review-pixel))] text-[length:calc(15*var(--review-pixel))] font-bold text-(color:--color-link)">
          {changeLabel(suggestion.changeType)}
        </span>
        {where && (
          <span className="min-w-0 text-[length:calc(15*var(--review-pixel))] wrap-anywhere text-(color:--color-sub-text)">
            위치 · {where}
          </span>
        )}
      </div>
      <div className={comparisonGrid}>
        <DiffBox label="바꾸기 전" segments={removed} tone="before" original={original} />
        <DiffBox label="바꾼 후" segments={added} tone="after" />
      </div>
      {evidence && (
        <p className="text-[length:calc(15*var(--review-pixel))] text-(color:--color-text)">
          <span className="mr-[calc(8*var(--review-pixel))] text-(color:--color-sub-text)">
            근거
          </span>
          <b>{evidence}</b>
        </p>
      )}
    </div>
  );
}

export function RevisionComparison({ revision, questionId, getUploadPath, listPath }) {
  const { detail, generating, uncertain, ready, generate, check, failed, errorCode } =
    useRevisionQuestion(revision, questionId);
  const { original, suggestion, nextVersion, personaCount } = detail.data ?? {};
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
  const panel = `${card} ${comparisonSize} flex flex-col gap-[calc(16*var(--review-pixel))] p-[calc(22*var(--review-pixel))]`;
  const failure =
    failed && !generating ? (
      <p role="alert" className="workflow-swap text-red-700">
        {ERROR_MESSAGES[errorCode] ?? '수정 문구를 생성하지 못했어요. 다시 시도해 주세요.'}
      </p>
    ) : null;

  if (suggestion) {
    return (
      <>
        <section aria-label="AI 수정 제안" aria-busy={generating}>
          <SuggestionView original={original} suggestion={suggestion} personaCount={personaCount} />
        </section>
        <div className="mt-[calc(18*var(--review-pixel))] grid gap-[calc(20*var(--review-pixel))] md:grid-cols-2">
          {suggestion.reason && (
            <RevisionNote title="수정 제안 이유">{suggestion.reason}</RevisionNote>
          )}
          {suggestion.checks?.length > 0 && (
            <RevisionNote title="승인 전 확인 사항">
              <ul>
                {suggestion.checks.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </RevisionNote>
          )}
        </div>
        <p className="mt-[calc(12*var(--review-pixel))] text-[length:calc(13*var(--review-pixel))] text-(color:--color-sub-text)">
          제안은 원본 문서를 바꾸지 않아요. 제안을 참고해 상품설명서를 직접 고친 뒤 수정 문서를
          등록하면 같은 조건으로 재실험할 수 있어요
          {nextVersion != null ? ` (등록 예정 V${nextVersion})` : ''}.
        </p>
        <p className="mt-[calc(6*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] leading-relaxed text-(color:--color-link)">
          AI 수정 제안은 정확하지 않을 수 있어요. 적용 전에 내용을 반드시 검토해 주세요.
        </p>
        <div className="mt-[calc(14*var(--review-pixel))] flex flex-wrap items-center gap-3">
          {uploadPath && (
            <RevisionLink
              to={uploadPath}
              tone="mist"
              className="workflow-control workflow-press sona-clay inline-flex min-h-[calc(38*var(--review-pixel))] items-center justify-center gap-[calc(6*var(--review-pixel))] rounded-[calc(12*var(--review-pixel))] px-[calc(16*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] font-semibold"
            >
              수정 문서 등록으로
              <NavigationArrow direction="right" />
            </RevisionLink>
          )}
          {failure}
        </div>
        <RevisionBackLink to={listPath} className="mt-[calc(22*var(--review-pixel))]">
          ← 검증 문항 목록으로
        </RevisionBackLink>
      </>
    );
  }

  return (
    <>
      <div className={'workflow-swap ' + comparisonGrid}>
        <section className={panel} aria-label="기존 설명문" aria-busy={detail.isFetching}>
          <h2 className={`${badge} text-(color:--color-sub-text)`}>
            기존 설명문{original?.version != null ? `(V${original.version})` : ''}
          </h2>
          {detail.isError || !detail.data ? (
            <RevisionNotice query={detail} />
          ) : original ? (
            <>
              <div className="grow text-[length:calc(18*var(--review-pixel))] wrap-anywhere whitespace-pre-wrap">
                {original.text}
              </div>
              {original.readCount != null && personaCount ? (
                <p className="text-[length:calc(13*var(--review-pixel))] text-(color:--color-sub-text)">
                  {evidenceLine({
                    readCount: original.readCount,
                    personaCount,
                    aside: original.aside,
                  })}
                </p>
              ) : null}
              <Source original={original} />
            </>
          ) : (
            <p className="text-(color:--color-sub-text)">
              {detail.data.sourceUnavailableReason === 'DOCUMENT_VERSION_UNAVAILABLE'
                ? '이 실험에서 사용한 상품설명서 버전을 확인할 수 없어요.'
                : '설명서에서 이 문항의 근거 문장을 찾지 못했어요.'}
            </p>
          )}
        </section>
        <section className={panel} aria-label="수정 설명문" aria-busy={generating}>
          <h2 className={`${badge} text-(color:--color-link)`}>
            수정 설명문{nextVersion != null ? `(V${nextVersion})` : ''}
          </h2>
          <div className="grid grow content-center justify-items-center gap-2 text-center text-[length:calc(14*var(--review-pixel))]">
            {uncertain ? (
              <>
                <p className="workflow-swap text-(color:--color-sub-text)" role="alert">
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
                {generating && !revision.useMock && (
                  <p className="text-(color:--color-sub-text)">
                    AI 가 문장을 고치고 검사하는 데 1분쯤 걸려요.
                  </p>
                )}
                {failure}
                {detail.isSuccess && !original && !detail.isFetching ? (
                  <p className="text-(color:--color-sub-text)">
                    원문이 연결되어야 수정 문구를 생성할 수 있어요.
                  </p>
                ) : null}
              </>
            )}
          </div>
        </section>
      </div>
      <RevisionBackLink
        to={listPath}
        className="mt-[calc(24*var(--review-pixel))] ml-[calc(3*var(--review-pixel))]"
      >
        ← 검증 문항 목록으로
      </RevisionBackLink>
    </>
  );
}
