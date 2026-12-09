import { useState } from 'react';
import NavigationArrow from '@/components/NavigationArrow';
import FigmaImage from '@/components/FigmaImage';
import { Link } from 'react-router';
import documentIcon from '@/assets/figma-icons/approval-document.png';
import warningIcon from '@/assets/figma-icons/revision-warning.png';
import { useRevisionQuestion } from '@/hooks/useDocumentRevision';
import { reconnectingMessage, useReconnecting } from '@/hooks/statusPolling';
import {
  canSelectRevisionQuestion,
  changeLabel,
  diagnosis,
  diffText,
  evidenceLine,
  revisionProgressLabel,
} from '@/pages/documentRevisionState';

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
const clayAction =
  'workflow-control workflow-press sona-clay inline-flex min-h-[calc(38*var(--review-pixel))] items-center justify-center rounded-[calc(12*var(--review-pixel))] px-[calc(18*var(--review-pixel))] py-[calc(8*var(--review-pixel))] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] font-semibold';
const secondary =
  'inline-flex items-center justify-center rounded-md border border-(--color-border) bg-(--color-surface) px-[calc(20*var(--review-pixel))] py-[calc(8*var(--review-pixel))] text-[length:calc(13*var(--review-pixel)*var(--sona-font-scale))] font-medium text-(color:--color-sub-text) hover:bg-(--color-surface-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) disabled:opacity-60';
const badge =
  'self-start rounded-md bg-(--color-selected) px-[calc(12*var(--review-pixel))] py-[calc(4*var(--review-pixel))] text-[length:calc(15*var(--review-pixel)*var(--sona-font-scale))] font-medium';
const scroll =
  'revision-scroll min-h-0 overflow-y-auto rounded-sm focus-visible:outline-2 focus-visible:outline-(--color-primary)';
const comparisonGrid =
  'grid min-w-0 gap-x-[calc(20*var(--review-pixel))] gap-y-[calc(22*var(--review-pixel))] md:grid-cols-2';
const comparisonSize = 'min-w-0 min-h-[calc(180*var(--review-pixel))]';
const comparisonInset =
  'revision-suggestion-inset rounded-[calc(12*var(--review-pixel))] p-[calc(16*var(--review-pixel))]';
const comparisonBadge = `${badge} sona-clay text-(color:--color-sub-text)`;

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
  tone = 'mist',
}) {
  return (
    <div className={className}>
      <RevisionLink
        to={to}
        tone={tone}
        className="workflow-control workflow-press sona-clay inline-flex h-[calc(38*var(--review-pixel))] w-[calc(166*var(--review-pixel))] items-center justify-center rounded-[calc(12*var(--review-pixel))] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] font-semibold"
      >
        <NavigationArrow onDark={tone === 'primary'} />
        {typeof children === 'string' ? children.replace(/^←\s*/, '') : children}
      </RevisionLink>
    </div>
  );
}

/** 다시 연결 중 안내 (일시 오류, statusPolling) */
export function RevisionReconnecting() {
  return (
    <p
      role="status"
      data-reconnecting=""
      className="workflow-feedback text-[length:calc(13*var(--review-pixel)*var(--sona-font-scale))] text-(color:--color-sub-text)"
    >
      {reconnectingMessage}
    </p>
  );
}

export function RevisionNotice({ query, reconnecting = false }) {
  if (reconnecting) return <RevisionReconnecting />;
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

function RevisionCheckbox(props) {
  return (
    <span className="relative z-10 grid shrink-0 place-items-center">
      <input
        {...props}
        type="checkbox"
        className="workflow-control peer size-[calc(26*var(--review-pixel))] appearance-none rounded-[calc(6*var(--review-pixel))] border border-(--color-border) bg-(--color-surface) checked:border-(--color-primary) checked:bg-(--color-primary) indeterminate:border-(--color-primary) indeterminate:bg-(--color-selected) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) disabled:opacity-50"
      />
      <span
        aria-hidden="true"
        className="workflow-control pointer-events-none absolute text-[length:calc(17*var(--review-pixel)*var(--sona-font-scale))] text-white opacity-0 peer-checked:opacity-100"
      >
        ✓
      </span>
    </span>
  );
}

export function RevisionQuestionList({ questions, getQuestionPath, revision }) {
  const [selectedIds, setSelectedIds] = useState([]);
  const { bulk, bulkInFlight, individualInFlight, generateBulk, checkBulk } = revision;
  const outcomes = new Map(bulk.data?.map(({ questionId, outcome }) => [questionId, outcome]));
  const pendingIds = new Set(revision.bulkTargets.map(({ questionId }) => questionId));
  const eligible = questions.filter(
    (question) =>
      canSelectRevisionQuestion(question) && outcomes.get(question.questionId) !== 'NO_SOURCE',
  );
  const eligibleIds = new Set(eligible.map(({ questionId }) => questionId));
  const selected = eligible.filter(({ questionId }) => selectedIds.includes(questionId));
  const allSelected = eligible.length > 0 && selected.length === eligible.length;
  const blocked = bulkInFlight || individualInFlight || bulk.isError;

  function submit() {
    if (blocked || !selected.length) return;
    setSelectedIds([]);
    void generateBulk(selected);
  }

  if (!questions.length)
    return (
      <p className="text-(color:--color-sub-text)" role="status">
        수정할 승인 문항이 없어요.
      </p>
    );
  return (
    <>
      <div className="mb-[calc(12*var(--review-pixel))] flex flex-wrap items-center gap-[calc(12*var(--review-pixel))]">
        <button
          type="button"
          className={clayAction}
          data-tone="mist"
          aria-pressed={allSelected}
          disabled={blocked || !eligible.length}
          onClick={() =>
            setSelectedIds(allSelected ? [] : eligible.map(({ questionId }) => questionId))
          }
        >
          {allSelected ? '전체 선택 해제' : '전체 선택'}
        </button>
        <button
          type="button"
          className={clayAction + ' shrink-0 whitespace-nowrap'}
          data-tone="mist"
          disabled={blocked || !selected.length}
          onClick={submit}
        >
          선택 문항 수정 문구 생성 ({selected.length})
        </button>
        <span
          role="status"
          className="text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] text-(color:--color-sub-text)"
        >
          {revisionProgressLabel(questions)}
        </span>
      </div>
      {bulk.isError && (
        <div role="alert" className="mb-3 flex flex-wrap items-center gap-2 text-sm text-red-700">
          <span>요청 결과를 확인하지 못했어요.</span>
          <button
            type="button"
            className={clayAction}
            data-tone="mist"
            disabled={revision.context.isFetching}
            onClick={() => void checkBulk()}
          >
            생성 상태 확인
          </button>
        </div>
      )}
      <ol
        className={`${scroll} workflow-swap revision-question-list -m-1 grid auto-rows-max gap-[calc(12*var(--review-pixel))] p-1`}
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
            generationStatus,
          }) => (
            <li
              key={questionId}
              className="revision-question-card workflow-control relative grid min-h-[calc(98*var(--review-pixel))] min-w-0 grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-[calc(18*var(--review-pixel))] gap-y-3 rounded-[calc(16*var(--review-pixel))] bg-(--color-surface) px-[calc(23*var(--review-pixel))] py-5 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto]"
            >
              <RevisionCheckbox
                aria-label={`Q${number} 선택`}
                checked={eligibleIds.has(questionId) && selectedIds.includes(questionId)}
                disabled={blocked || !eligibleIds.has(questionId)}
                onChange={(event) => {
                  if (blocked || !eligibleIds.has(questionId)) return;
                  const checked = event.target.checked;
                  setSelectedIds((current) =>
                    checked ? [...current, questionId] : current.filter((id) => id !== questionId),
                  );
                }}
              />
              <span className="rounded-xl bg-(--color-selected) px-3 py-2 text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] font-medium whitespace-nowrap text-(color:--color-link)">
                Q{number}
              </span>
              <span className="min-w-0 text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] font-medium wrap-anywhere break-keep text-(color:--color-hover)">
                <span className="block">{questionText}</span>
                {(level ||
                  suggested ||
                  generating ||
                  sourceUnavailableReason ||
                  generationStatus === 'FAILED' ||
                  outcomes.has(questionId) ||
                  pendingIds.has(questionId) ||
                  eligibleIds.has(questionId)) && (
                  <span className="mt-[calc(6*var(--review-pixel))] flex flex-wrap items-center gap-[calc(6*var(--review-pixel))] text-[length:calc(13*var(--review-pixel)*var(--sona-font-scale))] font-normal text-(color:--color-sub-text) [&>span]:max-w-full [&>span]:min-w-0">
                    {LEVEL_TONES[level] && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-semibold ${LEVEL_TONES[level][1]}`}
                      >
                        {LEVEL_TONES[level][0]}
                      </span>
                    )}
                    {accuracy != null && (
                      <span className="text-(color:--color-text)">
                        정답률 {Math.round(accuracy)}%
                      </span>
                    )}
                    {suggested && (
                      <span className="rounded bg-(--color-selected) px-1.5 py-0.5 text-(color:--color-link)">
                        제안 있음 · {changeLabel(changeType)}
                      </span>
                    )}
                    {pendingIds.has(questionId) && !generating && <span>제안 접수 중</span>}
                    {eligibleIds.has(questionId) &&
                      !generationStatus &&
                      !pendingIds.has(questionId) &&
                      !outcomes.has(questionId) && <span>미생성</span>}
                    {generating && (
                      <span className="rounded bg-(--color-selected) px-1.5 py-0.5 text-(color:--color-link)">
                        제안 만드는 중
                      </span>
                    )}
                    {!generating && generationStatus === 'FAILED' && (
                      <span className="text-red-700">제안 생성 실패</span>
                    )}
                    {!generating &&
                      outcomes.get(questionId) === 'NO_SOURCE' &&
                      !sourceUnavailableReason && <span>상품설명서 발췌 없음</span>}
                    {!generating && !suggested && outcomes.get(questionId) === 'ERROR' && (
                      <span className="text-red-700">제안 접수 실패</span>
                    )}
                    {sourceUnavailableReason && (
                      <span>{sourceUnavailableLabel(sourceUnavailableReason)}</span>
                    )}
                  </span>
                )}
              </span>
              <Link
                data-tone="primary"
                className="workflow-control workflow-press sona-clay col-span-full inline-flex min-h-[calc(38*var(--review-pixel))] min-w-[calc(134*var(--review-pixel))] items-center justify-center justify-self-end rounded-[calc(12*var(--review-pixel))] px-[calc(13*var(--review-pixel))] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] font-semibold after:absolute after:inset-0 sm:col-auto"
                to={getQuestionPath(questionId)}
                aria-label={`Q${number} 수정 문구 보기`}
              >
                수정 문구 보기 <NavigationArrow direction="right" onDark />
              </Link>
            </li>
          ),
        )}
      </ol>
    </>
  );
}

function Source({ original }) {
  if (!original.filename && original.page == null) return null;
  return (
    <div className="flex min-h-[calc(64*var(--review-pixel))] items-center gap-3 rounded-[calc(10*var(--review-pixel))] border border-(--color-border) bg-(--color-background) px-[calc(14*var(--review-pixel))] py-[calc(8*var(--review-pixel))] text-[length:calc(13*var(--review-pixel)*var(--sona-font-scale))]">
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

function RevisionNote({ title, children, className = '' }) {
  return (
    <section
      className={`${card} workflow-swap flex flex-col gap-[calc(6*var(--review-pixel))] px-[calc(20*var(--review-pixel))] py-[calc(15*var(--review-pixel))] text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] leading-normal text-(color:--color-sub-text) ${className}`}
    >
      <h2 className="shrink-0 border-b border-(--color-control-border) pb-[calc(6*var(--review-pixel))] font-medium text-(color:--color-text)">
        {title}
      </h2>
      <div className="flex-1 text-[length:calc(15*var(--review-pixel)*var(--sona-font-scale))] leading-normal wrap-anywhere whitespace-pre-line">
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
  const text = (
    <p
      className={`grow text-[length:calc(18*var(--review-pixel)*var(--sona-font-scale))] leading-[1.75] wrap-anywhere whitespace-pre-wrap text-(color:--color-text) ${tone === 'after' ? comparisonInset : ''}`}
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
  );
  return (
    <section
      aria-label={label}
      className={`revision-panel ${comparisonSize} flex flex-col gap-[calc(16*var(--review-pixel))] rounded-[calc(20*var(--review-pixel))] p-[calc(22*var(--review-pixel))]`}
    >
      <h2 className={comparisonBadge} data-tone="mist">
        {label}
      </h2>
      {tone === 'after' ? (
        text
      ) : (
        <div className={`${comparisonInset} flex grow flex-col gap-[calc(16*var(--review-pixel))]`}>
          {text}
          {original && <Source original={original} />}
        </div>
      )}
    </section>
  );
}

/** 09.2 제안 결과: 바꾸기 전/후 비교 및 후속 안내 */
function SuggestionView({ original, suggestion, generating, children }) {
  const before = suggestion.originalText || original?.text || '';
  const { before: removed, after: added } = diffText(before, suggestion.text);
  return (
    <section
      aria-label="AI 수정 제안"
      aria-busy={generating}
      className="revision-detail-column workflow-swap"
    >
      <div
        className="revision-detail-scroll"
        role="region"
        aria-label="수정 제안 본문"
        tabIndex={0}
      >
        <div className={comparisonGrid}>
          <DiffBox label="바꾸기 전" segments={removed} tone="before" original={original} />
          <DiffBox label="바꾼 후" segments={added} tone="after" />
        </div>
        {children}
      </div>
    </section>
  );
}

export function RevisionComparison({ revision, questionId }) {
  const { detail, generating, uncertain, ready, generate, check, failed, errorCode } =
    useRevisionQuestion(revision, questionId);
  // 일시 오류는 2분까지 마지막으로 읽은 내용을 두고 다시 연결 안내만 보여 준다
  const { reconnecting } = useReconnecting(detail);
  const { original, suggestion, nextVersion, personaCount, causes, misread, question } =
    detail.data ?? {};
  const panel = `${card} ${comparisonSize} flex flex-col gap-[calc(16*var(--review-pixel))] p-[calc(22*var(--review-pixel))]`;
  const failure =
    failed && !generating ? (
      <p role="alert" className="workflow-swap text-red-700">
        {ERROR_MESSAGES[errorCode] ?? '수정 문구를 생성하지 못했어요. 다시 시도해 주세요.'}
      </p>
    ) : null;

  if (suggestion) {
    // 진단: 무엇을 오해했나 · 왜 놓쳤나 · 어떻게 고쳤나 (사람 수는 실험 결과에서만)
    const rows = diagnosis({
      personaCount,
      misread,
      correctAnswer: question?.correctAnswer,
      causes,
      readCount: original?.readCount,
      aside: original?.aside,
      changeType: suggestion.changeType,
      reason: suggestion.reason,
    });
    const evidence = (suggestion.changes ?? []).filter(Boolean);
    const showReason = Boolean(rows.length || evidence.length);
    return (
      <SuggestionView original={original} suggestion={suggestion} generating={generating}>
        <div className="mt-[calc(18*var(--review-pixel))] grid gap-[calc(20*var(--review-pixel))] md:grid-cols-2">
          {showReason && (
            <RevisionNote title="수정 제안 이유" className="md:col-span-2">
              <div className="grid gap-[calc(10*var(--review-pixel))]">
                {rows.length > 0 && (
                  <dl aria-label="진단" className="grid gap-[calc(10*var(--review-pixel))]">
                    {rows.map((row) => (
                      <div
                        key={row.label}
                        className="grid gap-[calc(2*var(--review-pixel))] sm:grid-cols-[calc(120*var(--review-pixel))_1fr] sm:gap-[calc(12*var(--review-pixel))]"
                      >
                        <dt className="font-semibold text-(color:--color-text)">{row.label}</dt>
                        <dd>
                          {row.tag && (
                            <span className="mr-[calc(6*var(--review-pixel))] inline-block rounded-[calc(6*var(--review-pixel))] bg-[#e8eef8] px-[calc(6*var(--review-pixel))] text-[length:calc(13*var(--review-pixel)*var(--sona-font-scale))] font-medium text-[#3b5b8c]">
                              {row.tag}
                            </span>
                          )}
                          {row.text}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                {evidence.length > 0 && (
                  <ul
                    aria-label="바꾼 점"
                    className="list-disc space-y-[calc(4*var(--review-pixel))] pl-[calc(18*var(--review-pixel))]"
                  >
                    {evidence.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            </RevisionNote>
          )}
          {suggestion.checks?.length > 0 && (
            <RevisionNote
              title="승인 전 확인 사항"
              className={`min-h-[calc(120*var(--review-pixel))] ${showReason ? 'md:col-start-2' : ''}`}
            >
              <ul>
                {suggestion.checks.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </RevisionNote>
          )}
        </div>
        {failure && <div className="mt-[calc(14*var(--review-pixel))]">{failure}</div>}
        <div className="mt-[calc(16*var(--review-pixel))] grid gap-[calc(4*var(--review-pixel))] rounded-[calc(12*var(--review-pixel))] bg-[#f5f0e7] px-[calc(12*var(--review-pixel))] py-[calc(8*var(--review-pixel))] sm:px-[calc(16*var(--review-pixel))] sm:py-[calc(10*var(--review-pixel))]">
          <p className="text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] leading-normal wrap-anywhere text-(color:--color-sub-text) sm:text-[length:calc(15*var(--review-pixel)*var(--sona-font-scale))]">
            제안은 원본 문서를 바꾸지 않아요. 제안을 참고해 상품설명서를 직접 고친 뒤 수정 문서를
            등록하면 같은 조건으로 재실험할 수 있어요.
          </p>
          <p className="flex items-center gap-[calc(8*var(--review-pixel))] text-[length:calc(15*var(--review-pixel)*var(--sona-font-scale))] leading-normal font-semibold text-[#a34439] sm:text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))]">
            <FigmaImage
              src={warningIcon}
              className="size-[calc(26*var(--review-pixel))] shrink-0"
            />
            <span className="min-w-0 wrap-anywhere">
              AI 수정 제안은 정확하지 않을 수 있어요. 적용 전에 내용을 반드시 검토해 주세요.
            </span>
          </p>
        </div>
      </SuggestionView>
    );
  }

  return (
    <div className="revision-detail-scroll" role="region" aria-label="수정 제안 본문" tabIndex={0}>
      <div className={'workflow-swap ' + comparisonGrid}>
        <section className={panel} aria-label="기존 설명문" aria-busy={detail.isFetching}>
          <h2 className={comparisonBadge} data-tone="mist">
            기존 설명문{original?.version != null ? `(V${original.version})` : ''}
          </h2>
          <div
            className={`${comparisonInset} flex grow flex-col gap-[calc(16*var(--review-pixel))]`}
          >
            {(detail.isError && !reconnecting) || !detail.data ? (
              <RevisionNotice query={detail} reconnecting={reconnecting} />
            ) : original ? (
              <>
                {reconnecting && <RevisionReconnecting />}
                <div className="grow text-[length:calc(18*var(--review-pixel)*var(--sona-font-scale))] leading-[1.75] wrap-anywhere whitespace-pre-wrap">
                  {original.text}
                </div>
                {original.readCount != null && personaCount ? (
                  <p className="text-[length:calc(13*var(--review-pixel)*var(--sona-font-scale))] text-(color:--color-sub-text)">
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
          </div>
        </section>
        <section className={panel} aria-label="수정 설명문" aria-busy={generating}>
          <h2 className={comparisonBadge} data-tone="mist">
            수정 설명문{nextVersion != null ? `(V${nextVersion})` : ''}
          </h2>
          <div
            className={`${comparisonInset} grid grow content-center justify-items-center gap-2 text-center text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))]`}
          >
            {uncertain ? (
              <>
                <p className="workflow-swap text-(color:--color-sub-text)" role="alert">
                  생성 요청의 처리 여부를 확인하지 못했어요. 저장 상태를 확인해 주세요.
                </p>
                <button
                  type="button"
                  className={clayAction}
                  data-tone="mist"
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
                  className={`${clayAction} min-w-[calc(230*var(--review-pixel))]`}
                  data-tone="primary"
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
                    AI가 문장을 개선하고 검토하는 데 약 1분이 소요돼요.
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
    </div>
  );
}
