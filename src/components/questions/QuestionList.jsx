import { useId } from 'react';
import documentIcon from '@/assets/question-selection/clay-source.png';
import scalesIcon from '@/assets/question-selection/clay-dispute.png';
import { canManageQuestion, questionTypes } from '@/pages/questionSelectionState';

const action = 'question-secondary sona-clay workflow-control workflow-press';
const heading = 'text-[length:calc(18*var(--q))] leading-[calc(27*var(--q))] font-semibold';

function QuestionItem({
  question,
  index,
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
      className="question-list-item workflow-control"
      data-selected={selected ? 'true' : undefined}
    >
      <div className="flex items-start gap-[calc(12*var(--q))]">
        <label className="relative grid shrink-0 place-items-center">
          <input
            type="checkbox"
            aria-labelledby={titleId}
            checked={selected}
            disabled={disabled}
            onChange={() => onToggle(question.id)}
            className="question-checkbox workflow-control peer"
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="pointer-events-none absolute size-[calc(16*var(--q))] text-white opacity-0 peer-checked:opacity-100"
          >
            <path
              d="m3.5 8 3 3 6-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </label>
        <div className="min-w-0 flex-1 pt-[calc(2*var(--q))]">
          <div className="flex items-start justify-between gap-[calc(12*var(--q))]">
            <p className="question-provenance">{questionTypes[question.type]}</p>
            <span
              aria-hidden="true"
              className="text-[length:calc(12*var(--q))] font-medium text-(color:--color-link) tabular-nums"
            >
              {String(index + 1).padStart(2, '0')}
            </span>
          </div>
          <p
            id={titleId}
            className="mt-[calc(9*var(--q))] text-[length:calc(16*var(--q))] leading-[calc(22*var(--q))] font-semibold wrap-anywhere"
          >
            {question.text}
          </p>
        </div>
      </div>
      <div className="flex justify-end gap-[calc(12*var(--q))]">
        {canManageQuestion(question) && (
          <>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onEdit(question)}
              className={action + ' min-w-[calc(60*var(--q))]'}
              data-tone="mist"
            >
              수정
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRemove(question.id)}
              className={action + ' min-w-[calc(60*var(--q))]'}
              data-tone="danger-solid"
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
            className={action + ' question-evidence-toggle min-w-[calc(86*var(--q))]'}
            data-tone="mist"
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
  ...actions
}) {
  return (
    <section
      aria-labelledby="question-list-title"
      className="question-paper flex min-w-0 flex-col px-[calc(16*var(--q))] pt-[calc(12*var(--q))] pb-[calc(14*var(--q))] lg:h-[calc(432*var(--q))]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="question-list-title" className={heading}>
          검증 질문
        </h2>
        <button
          type="button"
          disabled={disabled || !ready}
          onClick={onAdd}
          className="question-primary sona-clay workflow-control workflow-press min-w-[calc(128*var(--q))]"
          data-tone="mist"
        >
          {questions.some(({ type }) => type === 'MANUAL') ? '+ 질문 추가' : '+ 직접 질문 작성'}
        </button>
      </div>
      <div
        className="question-scroll -mx-[calc(4*var(--q))] mt-[calc(10*var(--q))] min-h-0 overflow-y-auto p-[calc(4*var(--q))]"
        aria-busy={list.isFetching}
      >
        {!ready && list.isFetching && (
          <p role="status" className="text-(color:--question-copy)">
            검증 질문을 불러오고 있어요.
          </p>
        )}
        {list.isError && (
          <div role="alert" className="text-(color:--question-copy)">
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
          <p className="text-[length:calc(15*var(--q))] text-(color:--question-copy)">
            추천된 검증 질문이 없어요. 직접 질문을 작성해 주세요.
          </p>
        )}
        <ul className="grid gap-[calc(12*var(--q))]">
          {questions.map((question, index) => (
            <QuestionItem
              key={question.id}
              question={question}
              index={index}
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

function EvidenceDetails({ details }) {
  return (
    <div className="workflow-swap text-[length:calc(14*var(--q))] leading-[calc(22*var(--q))] wrap-anywhere">
      {details.mock && (
        <p className="mb-[calc(6*var(--q))]">
          <span className="text-[length:calc(12*var(--q))] text-(color:--question-copy)">
            목업 예시
          </span>
        </p>
      )}
      {details.sections.map(({ label, entries }) => (
        <section key={label} className="question-evidence-section">
          <h3 className="flex min-h-[calc(28*var(--q))] items-center justify-between gap-[calc(8*var(--q))] text-[length:calc(16*var(--q))] font-semibold">
            {label}
            <img
              src={label === '관련 분쟁사례' ? scalesIcon : documentIcon}
              alt=""
              width={28}
              height={28}
              className="size-[calc(28*var(--q))] shrink-0 object-contain"
            />
          </h3>
          <ul className="question-rail mt-[calc(6*var(--q))] space-y-[calc(10*var(--q))]">
            {entries.map(({ id, title, text, metadata }) => (
              <li key={id}>
                {title && (
                  <p className="text-[length:calc(14*var(--q))] leading-[calc(21*var(--q))] font-semibold">
                    {title}
                  </p>
                )}
                {metadata?.length > 0 && (
                  <dl className="mt-1">
                    {metadata.map(([label, value]) => (
                      <div key={label} className="flex gap-2">
                        <dt className="shrink-0 font-semibold">{label}</dt>
                        <dd className="min-w-0 wrap-anywhere">{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {text && (
                  <p className="mt-[calc(6*var(--q))] text-(color:--question-copy)">{text}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {details.references.length > 0 && (
        <ul aria-label="참고" className="mt-[calc(28*var(--q))] space-y-[calc(4*var(--q))]">
          {details.references.map((reference) => (
            <li key={reference} className="wrap-anywhere">
              참고 · {reference}
            </li>
          ))}
        </ul>
      )}
      {details.reason && (
        <div className="question-rail mt-[calc(12*var(--q))]">
          <h3 className="text-[length:calc(16*var(--q))] font-semibold">추천 이유</h3>
          <p className="mt-[calc(4*var(--q))] leading-[calc(22*var(--q))] whitespace-pre-line text-(color:--question-copy)">
            {details.reason}
          </p>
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
      className="question-paper flex min-w-0 flex-col p-[calc(20*var(--q))] lg:h-[calc(432*var(--q))]"
    >
      <h2 id="question-evidence-title" className={heading}>
        질문 추천 근거
      </h2>
      <div
        key={question?.id}
        className="question-scroll -mx-[calc(3*var(--q))] mt-[calc(18*var(--q))] min-h-0 overflow-y-auto px-[calc(3*var(--q))] pb-[calc(6*var(--q))] text-[length:calc(14*var(--q))]"
        aria-live="polite"
        aria-busy={Boolean(question && evidence.isFetching)}
      >
        {!question && (
          <p className="workflow-swap text-(color:--question-copy)">
            ‘근거 보기’를 누르면 질문의 추천 근거를 확인할 수 있어요.
          </p>
        )}
        {question && (
          <>
            {evidence.isPending && (
              <p role="status" className="mt-3 text-(color:--question-copy)">
                추천 근거를 불러오고 있어요.
              </p>
            )}
            {evidence.isError && (
              <div role="alert" className="mt-3 text-(color:--question-copy)">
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
              <p className="mt-3 text-(color:--question-copy)">표시할 추천 근거가 없어요.</p>
            )}
            {evidence.data && <EvidenceDetails details={evidence.data} />}
          </>
        )}
      </div>
    </section>
  );
}
