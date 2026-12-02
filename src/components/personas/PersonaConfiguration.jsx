import { useEffect, useId, useMemo, useRef, useState } from 'react';
import chevronIcon from '@/assets/review-home/chevron.svg';
import { filterPersonas, personaFilters } from '@/pages/personaConfigurationState';
import PersonaPortrait from './PersonaPortrait';
import './personaSelection.css';

export const personaCard =
  'min-w-0 rounded-[calc(14*var(--review-pixel))] border border-(--color-border) shadow-[0_2px_6px_#172b4d12]';
const primary =
  'workflow-control workflow-press rounded-[calc(10*var(--review-pixel))] sona-primary px-4 font-semibold text-white focus-visible:outline-2 focus-visible:outline-(--color-primary) disabled:cursor-not-allowed';
const secondary =
  'workflow-control workflow-press rounded-[calc(10*var(--review-pixel))] border sona-outline px-3 font-semibold focus-visible:outline-2 focus-visible:outline-(--color-primary) disabled:opacity-60';
const missing = '미제공';

function profileValues(persona) {
  const [age, literacy, household] = personaFilters;
  return [
    Number.isInteger(persona.age)
      ? persona.age + '세'
      : (age.options[
          { TWENTIES: '20대', FORTIES: '40대', SIXTIES: '60대 이상' }[persona.ageGroup]
        ] ?? missing),
    literacy.options[persona.financialLiteracy] ?? missing,
    household.options[persona.household] ?? missing,
  ];
}

function PersonaDialog({ open, title, busy, onDismiss, children, footer }) {
  const dialog = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-busy={Boolean(busy)}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onDismiss();
      }}
      className={
        personaCard +
        ' workflow-dialog persona-selection-dialog m-auto max-h-[calc(100dvh-32px)] w-[min(580px,calc(100%-32px))] overflow-hidden bg-(--color-surface) text-base text-(color:--color-text)'
      }
    >
      <div className="grid max-h-[calc(100dvh-34px)] grid-rows-[auto_minmax(0,1fr)_auto]">
        <header className="flex items-center justify-between gap-2 border-b border-(--color-border) px-6 py-4">
          <h2 id={titleId} className="text-[22px] leading-tight font-semibold">
            {title}
          </h2>
          <button
            type="button"
            aria-label="닫기"
            disabled={busy}
            onClick={onDismiss}
            className="grid size-8 place-items-center rounded text-xl text-(color:--color-sub-text) focus-visible:outline-2 focus-visible:outline-(--color-primary)"
          >
            ×
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto px-6 py-5">{children}</div>
        <footer className="flex justify-end gap-2 border-t border-(--color-border) px-6 py-3">
          {footer}
        </footer>
      </div>
    </dialog>
  );
}

export function PersonaDetail({ persona, open, onDismiss }) {
  const details = persona
    ? [
        ['성별', persona.sex],
        ['학력', persona.education],
        ['직업', persona.occupation],
        ['읽기 방식', persona.readingBehavior],
        ['프로필', persona.description],
      ].filter(([, value]) => typeof value === 'string' && value.trim())
    : [];
  return (
    <PersonaDialog
      open={open}
      title="페르소나 상세 정보"
      onDismiss={onDismiss}
      footer={
        <button type="button" className={secondary + ' h-10'} onClick={onDismiss}>
          닫기
        </button>
      }
    >
      {persona && (
        <>
          <div className="flex items-center gap-3">
            <PersonaPortrait persona={persona} className="size-[calc(76*var(--review-pixel))]" />
            <p className="text-lg font-semibold wrap-anywhere">{persona.name}</p>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-3 rounded-lg bg-(--color-background) p-4">
            {profileValues(persona).map((value, index) => (
              <div key={personaFilters[index].key}>
                <dt className="text-(color:--color-sub-text)">{personaFilters[index].label}</dt>
                <dd className="mt-1 font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          {details.length ? (
            <dl className="mt-4 space-y-3">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="font-semibold">{label}</dt>
                  <dd className="mt-1 wrap-anywhere whitespace-pre-line text-(color:--color-sub-text)">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 text-(color:--color-sub-text)">제공된 추가 프로필 정보가 없어요.</p>
          )}
        </>
      )}
    </PersonaDialog>
  );
}

export function PersonaConfirmation({
  open,
  count,
  questionCount,
  answers,
  busy,
  ready,
  rejected,
  live,
  onDismiss,
  onStart,
  children,
}) {
  return (
    <PersonaDialog
      open={open}
      title="페르소나 실험을 진행할까요?"
      busy={busy}
      onDismiss={onDismiss}
      footer={
        <>
          <button type="button" className={secondary + ' h-10'} disabled={busy} onClick={onDismiss}>
            취소
          </button>
          <button
            type="button"
            className={primary + ' h-10'}
            aria-busy={busy}
            disabled={!ready || busy}
            onClick={onStart}
          >
            {busy ? '실험 요청 중…' : '실험 진행'}
          </button>
        </>
      }
    >
      <p>선택한 페르소나를 대상으로 보험상품 이해도 검증을 진행해요.</p>
      <dl className="my-4 grid gap-3 rounded-lg bg-(--color-background) p-4 tabular-nums">
        {[
          ['선택한 페르소나', count + '명'],
          ['승인된 검증 문항', questionCount + '개'],
          ['전체 예상 응답', count * questionCount + '개'],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt>{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {children}
      <p className="text-(color:--color-sub-text)">
        실험이 시작되면 참여 페르소나를 변경할 수 없어요.
      </p>
      {open && answers?.isFetching && (
        <p role="status" className="mt-2 text-(color:--color-sub-text)">
          승인 문항을 확인하고 있어요.
        </p>
      )}
      {open && answers?.isError && (
        <p role="alert" className="mt-2 text-red-700">
          기준답안을 불러오지 못했어요.{' '}
          <button type="button" className="underline" onClick={() => void answers.refetch()}>
            다시 시도
          </button>
        </p>
      )}
      {open && rejected && (
        <p role="alert" className="mt-2 text-red-700">
          실험을 시작하지 못했어요. 다시 시도해 주세요.
        </p>
      )}
      {live && (
        <p role="status" className="mt-2 text-(color:--color-sub-text)">
          현재 실험을 실행할 수 없어요.
        </p>
      )}
    </PersonaDialog>
  );
}

function PersonaProfileCard({ persona, selected, onToggle, onDetail }) {
  const [age, literacy, household] = profileValues(persona);
  return (
    <li
      className="persona-profile-card workflow-control"
      data-selected={selected}
      data-persona-id={persona.personaId}
    >
      <input
        type="checkbox"
        className="persona-profile-toggle workflow-control size-[calc(20*var(--review-pixel))] accent-(--color-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
        aria-label={persona.name + ' 선택'}
        checked={selected}
        onChange={() => onToggle(persona.personaId)}
      />
      <PersonaPortrait persona={persona} lazy className="persona-profile-portrait" />
      <div className="persona-profile-title min-w-0">
        <p className="font-semibold wrap-anywhere">{persona.name}</p>
        <p className="persona-profile-copy">
          {age} <span className="ml-2">{household}</span>
        </p>
      </div>
      <p className="persona-profile-copy persona-profile-literacy">금융 이해도 {literacy}</p>
      <button
        type="button"
        aria-label={persona.name + ' 상세 정보'}
        onClick={() => onDetail(persona)}
        className="persona-profile-detail persona-clay-action sona-clay workflow-control workflow-press"
        data-tone="mist"
      >
        프로필 보기 <span aria-hidden="true">↗</span>
      </button>
    </li>
  );
}

function PersonaFilterDropdown({ label, options, values, groupName, onChange }) {
  const labelId = useId();
  const summaryId = useId();
  const dropdown = useRef(null);
  const summary = useRef(null);
  const caption = values.length ? values.map((value) => options[value]).join(', ') : '전체';

  useEffect(() => {
    function dismiss(event) {
      const element = dropdown.current;
      if (element?.open && !element.contains(event.target)) element.open = false;
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);

  return (
    <div className="grid min-w-0 gap-[calc(4*var(--review-pixel))] text-[length:calc(13*var(--review-pixel))] font-medium text-(color:--color-sub-text)">
      <span id={labelId}>{label}</span>
      <details
        ref={dropdown}
        name={groupName}
        className="group relative min-w-0"
        onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
            event.currentTarget.open = false;
          }
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !event.currentTarget.open) return;
          event.preventDefault();
          event.currentTarget.open = false;
          summary.current.focus();
        }}
      >
        <summary
          ref={summary}
          aria-labelledby={labelId + ' ' + summaryId}
          title={caption}
          className="flex h-[calc(35*var(--review-pixel))] min-w-0 cursor-pointer list-none items-center justify-between gap-1 rounded-lg border border-(--color-border) bg-(--color-surface) px-[calc(10*var(--review-pixel))] text-(color:--color-text) focus-visible:outline-2 focus-visible:outline-(--color-primary) [&::-webkit-details-marker]:hidden"
        >
          <span id={summaryId} className="truncate">
            {caption}
          </span>
          <img
            src={chevronIcon}
            alt=""
            width={13}
            height={13}
            className="shrink-0 rotate-90 group-open:-rotate-90"
          />
        </summary>
        <div
          role="group"
          aria-labelledby={labelId}
          className="workflow-swap absolute top-full right-0 z-20 mt-1 w-max min-w-full rounded-lg border border-(--color-border) bg-(--color-surface) p-1 shadow-md"
        >
          <button
            type="button"
            aria-pressed={!values.length}
            onClick={() => onChange([])}
            className="block w-full rounded-md px-2 py-1.5 text-left hover:bg-(--color-surface-hover) focus-visible:outline-2 focus-visible:outline-(--color-primary) aria-pressed:bg-(--color-selected) aria-pressed:text-(color:--color-link)"
          >
            전체
          </button>
          {Object.entries(options).map(([value, text]) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-(--color-surface-hover)"
            >
              <input
                type="checkbox"
                className="size-4 accent-(--color-primary)"
                checked={values.includes(value)}
                onChange={(event) =>
                  onChange(
                    event.target.checked
                      ? [...values, value]
                      : values.filter((item) => item !== value),
                  )
                }
              />
              {text}
            </label>
          ))}
        </div>
      </details>
    </div>
  );
}

export function PersonaOptionsPanel({
  personas,
  selected,
  onToggle,
  onSelectAll,
  onClear,
  onConfirm,
}) {
  const [filters, setFilters] = useState({});
  const [detail, setDetail] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const filterGroup = useId();
  const viewport = useRef(null);
  const filtered = useMemo(() => filterPersonas(personas, filters), [personas, filters]);
  const filteredIds = filtered.map(({ personaId }) => personaId);
  const allVisible = filteredIds.every((id) => selected.has(id));
  const panel =
    personaCard +
    ' bg-(--color-surface) px-[calc(16*var(--review-pixel))] py-[calc(12*var(--review-pixel))]';
  const heading = 'text-[length:calc(17*var(--review-pixel))] leading-tight font-semibold';

  function updateFilters(next) {
    viewport.current.scrollTop = 0;
    setFilters(next);
  }

  return (
    <section
      aria-label="페르소나 선택"
      className="persona-selection-grid text-[length:calc(14*var(--review-pixel))]"
    >
      <section aria-label="페르소나 필터" className={panel + ' persona-filter-panel'}>
        <h2 className={heading}>페르소나 필터</h2>
        <div className="persona-filter-fields">
          {personaFilters.map(({ key, label, options }) => (
            <PersonaFilterDropdown
              key={key}
              label={label}
              options={options}
              groupName={filterGroup}
              values={filters[key] ?? []}
              onChange={(values) => updateFilters({ ...filters, [key]: values })}
            />
          ))}
        </div>
        <button
          type="button"
          className="persona-filter-reset persona-clay-action sona-clay workflow-control workflow-press w-full"
          onClick={() => updateFilters({})}
        >
          필터 초기화
        </button>
        <p className="persona-filter-guidance">
          다양한 고객의 잠재적 오해를 폭넓게 검증하기 위해 전체 페르소나 선택을 권장해요.
        </p>
      </section>

      <section
        aria-label="참여 페르소나 선택"
        className={panel + ' persona-catalog-panel flex min-h-0 flex-col'}
      >
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[18px] leading-[24px] font-semibold">참여 페르소나 선택</h2>
            <p
              aria-live="polite"
              className="mt-1 text-[14px] leading-[20px] text-(color:--color-sub-text)"
            >
              검색 결과 {filtered.length}명 ·{' '}
              <strong className="font-semibold text-(color:--color-link)">
                전체{' '}
                <span key={selected.size} className="workflow-feedback inline-block tabular-nums">
                  {selected.size}명
                </span>{' '}
                선택
              </strong>
            </p>
          </div>
          <button
            type="button"
            className="persona-clay-action sona-clay workflow-control workflow-press shrink-0"
            data-tone="mist"
            disabled={allVisible}
            onClick={() => onSelectAll(filteredIds)}
          >
            전체 선택
          </button>
        </div>
        <div
          ref={viewport}
          className="persona-catalog-scroll relative max-h-[calc(395*var(--review-pixel))] min-h-0 overflow-x-hidden overflow-y-auto pr-1"
        >
          {filtered.length ? (
            <ul
              aria-label="참여 페르소나 목록"
              className="grid grid-cols-1 gap-[calc(12*var(--review-pixel))] min-[600px]:grid-cols-2"
            >
              {filtered.map((persona) => (
                <PersonaProfileCard
                  key={persona.personaId}
                  persona={persona}
                  selected={selected.has(persona.personaId)}
                  onToggle={onToggle}
                  onDetail={(item) => {
                    setDetail(item);
                    setDetailOpen(true);
                  }}
                />
              ))}
            </ul>
          ) : (
            <p
              role="status"
              className="rounded-lg bg-(--color-background) px-4 py-6 text-center text-(color:--color-sub-text)"
            >
              선택한 조건에 해당하는 페르소나가 없어요.
            </p>
          )}
        </div>
      </section>

      <footer
        className={
          panel + ' persona-selection-footer flex flex-wrap items-center justify-between gap-2'
        }
      >
        <p aria-live="polite" className="flex flex-wrap items-baseline gap-x-2 font-semibold">
          선택한 페르소나
          <span className="font-normal text-(color:--color-sub-text) tabular-nums">
            <strong
              key={selected.size}
              className="workflow-feedback inline-block text-[length:calc(22*var(--review-pixel))] font-bold text-(color:--color-link)"
            >
              {selected.size}명
            </strong>{' '}
            / {personas.length}명
          </span>
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="persona-clay-action sona-clay workflow-control workflow-press"
            data-tone="mist"
            disabled={!selected.size}
            onClick={onClear}
          >
            전체 해제
          </button>
          <button
            type="button"
            className="persona-clay-action sona-clay workflow-control workflow-press"
            data-tone="primary"
            disabled={!selected.size}
            onClick={onConfirm}
          >
            실험 진행
          </button>
        </div>
      </footer>
      <PersonaDetail open={detailOpen} persona={detail} onDismiss={() => setDetailOpen(false)} />
    </section>
  );
}
