import FigmaImage from '@/components/FigmaImage';
import { useEffect, useId, useState } from 'react';
import documentIcon from '@/assets/figma-icons/approval-document.png';
import disputeIcon from '@/assets/figma-icons/approval-scales.png';
import { canManageQuestion, questionTypes } from '@/pages/questionSelectionState';

const action =
  'workflow-control workflow-press sona-clay h-[calc(32*var(--q))] min-w-[calc(60*var(--q))] rounded-[calc(8*var(--q))] px-[calc(14*var(--q))] text-[length:calc(14*var(--q)*var(--sona-font-scale))] font-semibold';
const heading =
  'text-[length:calc(18*var(--q)*var(--sona-font-scale))] leading-[calc(27*var(--q))] font-semibold text-(color:--question-ink)';
const evidenceCard = 'question-card p-[calc(8*var(--q))]';
const evidenceCardTitle =
  'text-[length:calc(14*var(--q)*var(--sona-font-scale))] leading-[calc(23*var(--q))] font-semibold';
const evidenceCardBody =
  'text-[length:calc(13*var(--q)*var(--sona-font-scale))] leading-[calc(22*var(--q))] text-[#48647d] not-first:mt-[calc(4*var(--q))]';

function QuestionItem({
  question,
  number,
  selected,
  open,
  disabled,
  onToggle,
  onEvidence,
  onEdit,
  onRemove,
}) {
  const titleId = useId();
  const custom = question.type === 'MANUAL';
  return (
    <li
      data-selected={selected}
      className="question-card workflow-control min-h-[calc(106*var(--q))] px-[calc(14*var(--q))] pt-[calc(16*var(--q))] pb-[calc(10*var(--q))]"
    >
      <div className="flex items-start gap-[calc(12*var(--q))]">
        <label className="relative grid shrink-0 place-items-center">
          <input
            type="checkbox"
            aria-labelledby={titleId}
            checked={selected}
            disabled={disabled}
            onChange={() => onToggle(question.id)}
            className="workflow-control peer size-[calc(26*var(--q))] appearance-none rounded-[calc(6*var(--q))] border border-(--color-border) bg-(--color-surface) checked:border-(--color-primary) checked:bg-(--color-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
          />
          <span
            aria-hidden="true"
            className="workflow-control pointer-events-none absolute text-[length:calc(17*var(--q))] text-white opacity-0 peer-checked:opacity-100"
          >
            ✓
          </span>
        </label>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-[calc(6*var(--q))] text-[length:calc(13*var(--q)*var(--sona-font-scale))] leading-[calc(22*var(--q))]">
              <span
                aria-hidden="true"
                className="h-[calc(12*var(--q))] w-[calc(3*var(--q))] shrink-0 rounded-xs bg-(--color-primary)"
              />
              {questionTypes[question.type]}
            </p>
            <span
              aria-hidden="true"
              className="mr-[calc(2*var(--q))] text-[length:calc(12*var(--q)*var(--sona-font-scale))] text-(color:--color-sub-text) tabular-nums"
            >
              {String(number).padStart(2, '0')}
            </span>
          </div>
          <p
            id={titleId}
            className="mt-[calc(9*var(--q))] text-[length:calc(16*var(--q)*var(--sona-font-scale))] leading-[calc(24*var(--q))] font-semibold wrap-anywhere break-keep text-(color:--question-ink)"
          >
            {question.text}
          </p>
        </div>
      </div>
      {/* 버튼 줄은 질문 글 아래에 따로 둔다. 긴 질문이 수정/삭제 버튼과 겹치지 않게 */}
      <div className="mt-[calc(8*var(--q))] flex justify-end gap-[calc(12*var(--q))] pr-[calc(2*var(--q))]">
        {canManageQuestion(question) && (
          <>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onEdit(question)}
              data-tone="mist"
              data-question-action="edit"
              className={action}
            >
              수정
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRemove(question.id)}
              data-tone="danger-solid"
              data-question-action="delete"
              className={action}
            >
              삭제
            </button>
          </>
        )}
        {!custom && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls="question-evidence"
            disabled={disabled}
            onClick={() => onEvidence(question.id)}
            data-tone="mist"
            data-question-action="evidence"
            className={action + ' w-[calc(86*var(--q))]'}
          >
            근거 보기
          </button>
        )}
      </div>
    </li>
  );
}

export default function QuestionList({
  list,
  ready,
  questions,
  selectedIds,
  evidenceId,
  disabled,
  onAdd,
  onSelectAll,
  ...actions
}) {
  const allSelected = questions.length > 0 && questions.every(({ id }) => selectedIds.has(id));
  return (
    <section
      aria-labelledby="question-list-title"
      className="question-panel flex min-w-0 flex-col px-[calc(12*var(--q))] pt-[calc(12*var(--q))] pb-[calc(16*var(--q))] lg:h-full lg:min-h-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pr-[calc(4*var(--q))] pl-[calc(5*var(--q))]">
        <div className="flex shrink-0 items-center gap-[calc(12*var(--q))]">
          <h2
            id="question-list-title"
            className={
              'text-[length:calc(21*var(--q))] leading-[calc(27*var(--q))] font-semibold whitespace-nowrap text-(color:--question-ink)'
            }
          >
            검증 질문
          </h2>
          <button
            type="button"
            disabled={disabled || !ready || questions.length === 0}
            aria-pressed={allSelected}
            onClick={onSelectAll}
            data-question-action="select-all"
            className="workflow-control workflow-press sona-clay h-[calc(33*var(--q))] rounded-[calc(10*var(--q))] px-[calc(10*var(--q))] text-[length:calc(15*var(--q))] font-medium whitespace-nowrap"
          >
            {allSelected ? '전체 선택 해제' : '전체 선택'}
          </button>
        </div>
        <button
          type="button"
          disabled={disabled || !ready}
          onClick={onAdd}
          data-tone="primary"
          data-question-action="add"
          className="workflow-control workflow-press sona-clay h-[calc(38*var(--q))] min-w-[calc(134*var(--q))] px-[calc(6*var(--q))] text-[length:calc(15*var(--q))] font-semibold whitespace-nowrap"
        >
          {questions.some(({ type }) => type === 'MANUAL') ? '+ 질문 추가' : '+ 직접 질문 작성'}
        </button>
      </div>
      <div
        className="question-scroll mt-[calc(10*var(--q))] min-h-0 overflow-y-auto pt-[calc(2*var(--q))] pr-(--sona-scroll-gap-compact) pb-[calc(5*var(--q))] pl-[calc(4*var(--q))]"
        aria-busy={list.isFetching}
      >
        {!ready && list.isFetching && (
          <p role="status" className="text-(color:--color-sub-text)">
            검증 질문을 불러오고 있어요.
          </p>
        )}
        {list.isError && (
          <div role="alert" className="text-(color:--color-sub-text)">
            검증 질문을 불러오지 못했어요.{' '}
            <button
              type="button"
              onClick={() => void list.refetch()}
              disabled={list.isFetching}
              className="text-(color:--color-link) underline"
            >
              다시 시도
            </button>
          </div>
        )}
        {ready && questions.length === 0 && (
          <p className="text-[length:calc(15*var(--q)*var(--sona-font-scale))] text-(color:--color-sub-text)">
            자동으로 추천할 질문을 찾지 못했어요. 직접 질문을 작성해 주세요.
          </p>
        )}
        <ul className="grid gap-[calc(12*var(--q))]">
          {questions.map((question, index) => (
            <QuestionItem
              key={question.id}
              question={question}
              number={index + 1}
              selected={selectedIds.has(question.id)}
              open={evidenceId === question.id}
              disabled={disabled}
              {...actions}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}

// 출처 줄: 본문보다 작고 연하게
const evidenceSource =
  'text-[length:calc(12*var(--q)*var(--sona-font-scale))] leading-[calc(18*var(--q))] text-(color:--color-sub-text) not-first:mt-[calc(4*var(--q))]';

// 참고 자료 영역 안의 드래그·클릭이 바깥(카드 선택·펼치기)으로 번지지 않게 한다
const keepInside = (event) => event.stopPropagation();

export function ReferenceItem({ url }) {
  const urlId = useId();
  const [copying, setCopying] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (feedback !== 'copied') return;
    const timeout = setTimeout(() => setFeedback(null), 2000);
    return () => clearTimeout(timeout);
  }, [feedback]);

  async function copyUrl(event) {
    event.stopPropagation();
    setCopying(true);
    setFeedback(null);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(url);
      setFeedback('copied');
    } catch {
      setFeedback('failed');
    } finally {
      setCopying(false);
    }
  }

  const label =
    feedback === 'copied' ? '복사됨' : feedback === 'failed' ? '복사 실패' : '링크 복사';
  return (
    <li className="min-w-0 not-first:mt-[calc(10*var(--q))]">
      <p
        id={urlId}
        className="text-[length:calc(13*var(--q)*var(--sona-font-scale))] leading-[calc(20*var(--q))] break-all text-(color:--question-ink) select-text"
      >
        {url}
      </p>
      <div className="mt-[calc(6*var(--q))] flex flex-wrap items-center justify-end gap-[calc(8*var(--q))]">
        <span role="status" className="sr-only">
          {feedback === 'copied'
            ? '링크를 복사했어요.'
            : feedback === 'failed'
              ? '링크를 복사하지 못했어요.'
              : ''}
        </span>
        <button
          type="button"
          aria-describedby={urlId}
          disabled={copying}
          onClick={(event) => void copyUrl(event)}
          data-tone="mist"
          data-feedback={feedback ?? undefined}
          className={action + ' inline-flex items-center justify-center gap-[calc(6*var(--q))]'}
        >
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="size-[calc(16*var(--q))] shrink-0"
          >
            <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
            <path d="M10.5 3a1 1 0 0 0-1-1h-6A1.5 1.5 0 0 0 2 3.5v6a1 1 0 0 0 1 1" />
          </svg>
          {label}
        </button>
      </div>
    </li>
  );
}

function EvidenceDetails({ details }) {
  const referencesTitleId = useId();
  const references = details.references ?? [];
  return (
    <div className="workflow-swap text-[length:calc(14*var(--q)*var(--sona-font-scale))] leading-[calc(22*var(--q))] wrap-anywhere">
      {details.sections.length > 0 && (
        <div className="not-first:mt-[calc(15*var(--q))]">
          {details.sections.map(({ label, entries }) => (
            <section
              key={label}
              data-document={label === '관련 문서'}
              className="question-evidence-section"
            >
              <h3 className="question-evidence-heading text-[length:calc(16*var(--q)*var(--sona-font-scale))] font-semibold text-(color:--question-ink)">
                <FigmaImage
                  src={label === '관련 문서' ? documentIcon : disputeIcon}
                  alt=""
                  className="size-[calc(28*var(--q))] shrink-0 object-contain"
                />
                {label}
              </h3>
              <ul className="question-evidence-entries space-y-[calc(8*var(--q))]">
                {entries.map(({ id, title, text, metadata, source }) => (
                  <li key={id}>
                    {metadata?.length > 0 && (
                      <dl className="question-card question-evidence-metadata text-[length:calc(13*var(--q)*var(--sona-font-scale))] leading-[calc(17*var(--q))] text-(color:--question-ink)">
                        {metadata.map(([key, value]) => (
                          <div key={key} className="contents">
                            <dt className="text-(color:--color-sub-text)">{key}</dt>
                            <dd className="min-w-0">{value}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {metadata ? (
                      <>
                        {text && (
                          <p className="mt-[calc(11*var(--q))] text-(color:--color-sub-text)">
                            {text}
                          </p>
                        )}
                        {source && <p className={evidenceSource}>{source}</p>}
                      </>
                    ) : (
                      <div className={evidenceCard}>
                        {title && (
                          <p className={evidenceCardTitle + ' text-(color:--question-ink)'}>
                            {title}
                          </p>
                        )}
                        {text && <p className={evidenceCardBody}>{text}</p>}
                        {source && <p className={evidenceSource}>{source}</p>}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {(details.reason || references.length > 0) && (
        <div className="question-evidence-priority flex flex-col gap-[calc(18*var(--q))] not-first:mt-[calc(15*var(--q))]">
          {details.reason && (
            <div className="question-card p-[18px]">
              <h3 className={evidenceCardTitle + ' text-[#004c80]'}>추천 이유</h3>
              <p className="mt-[11px] text-[length:calc(13*var(--q)*var(--sona-font-scale))] leading-[1.65] whitespace-pre-line text-[#48647d]">
                {details.reason}
              </p>
            </div>
          )}
          {references.length > 0 && (
            <section
              aria-labelledby={referencesTitleId}
              onClick={keepInside}
              onMouseDown={keepInside}
              onPointerDown={keepInside}
              className="question-card question-references min-w-0 border border-(--color-border) p-[calc(12*var(--q))] select-text"
            >
              <h3
                id={referencesTitleId}
                className={evidenceCardTitle + ' text-(color:--question-ink)'}
              >
                참고 자료
              </h3>
              <ul className="mt-[calc(4*var(--q))]">
                {references.map(({ url }) => (
                  <ReferenceItem key={url} url={url} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export function QuestionEvidence({ question, evidence }) {
  return (
    <section
      id="question-evidence"
      aria-labelledby="question-evidence-title"
      className="question-panel flex min-w-0 flex-col px-[calc(20*var(--q))] pt-[calc(21*var(--q))] pb-[calc(13*var(--q))] lg:h-full lg:min-h-0"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="question-evidence-title" className={heading}>
          질문 추천 근거
        </h2>
        {question && evidence.data?.mock && (
          <span className="text-[length:calc(12*var(--q)*var(--sona-font-scale))] text-(color:--color-sub-text)">
            목업 예시
          </span>
        )}
      </div>
      <div
        key={question?.id}
        className="question-scroll mt-[calc(17*var(--q))] min-h-0 overflow-y-auto pr-(--sona-scroll-gap) pb-[calc(6*var(--q))] text-[length:calc(14*var(--q)*var(--sona-font-scale))]"
        aria-live="polite"
        aria-busy={Boolean(question && evidence.isFetching)}
      >
        {!question && (
          <p className="workflow-swap text-(color:--color-sub-text)">
            ‘근거 보기’를 누르면 질문의 추천 근거를 확인할 수 있어요.
          </p>
        )}
        {question && (
          <>
            {evidence.isPending && (
              <p role="status" className="mt-3 text-(color:--color-sub-text)">
                추천 근거를 불러오고 있어요.
              </p>
            )}
            {evidence.isError && (
              <div role="alert" className="mt-3 text-(color:--color-sub-text)">
                추천 근거를 불러오지 못했어요.{' '}
                <button
                  type="button"
                  onClick={() => void evidence.refetch()}
                  disabled={evidence.isFetching}
                  className="text-(color:--color-link) underline"
                >
                  다시 시도
                </button>
              </div>
            )}
            {evidence.isSuccess && !evidence.data && (
              <p className="mt-3 text-(color:--color-sub-text)">표시할 추천 근거가 없어요.</p>
            )}
            {evidence.data && <EvidenceDetails details={evidence.data} />}
          </>
        )}
      </div>
    </section>
  );
}
