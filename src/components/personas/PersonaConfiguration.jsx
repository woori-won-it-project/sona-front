import { useEffect, useId, useMemo, useRef, useState } from 'react';
import personasIcon from '@/assets/analysis-report/personas.svg';
import chevronIcon from '@/assets/review-home/chevron.svg';
import { filterPersonas, personaFilters } from '@/pages/personaConfigurationState';
import PersonaPortrait from './PersonaPortrait';
import './personaSelection.css';

export const personaCard =
  'min-w-0 rounded-[calc(14*var(--review-pixel))] border border-(--color-border) shadow-[0_2px_6px_#172b4d12]';
const button = 'workflow-control workflow-press sona-clay persona-button';
const missing = '미제공';

function profileValues(persona) {
  const [, literacy, household] = personaFilters;
  return [
    Number.isInteger(persona.age)
      ? persona.age + '세'
      : ({ TWENTIES: '20대', FORTIES: '40대', SIXTIES: '60대 이상' }[persona.ageGroup] ?? missing),
    literacy.options[persona.financialLiteracy] ?? missing,
    household.options[persona.household] ?? missing,
  ];
}

function PersonaDialog({ open, title, busy, onDismiss, children, footer, detail = false }) {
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
      data-detail={detail}
      className="workflow-dialog persona-selection-dialog m-auto overflow-hidden"
    >
      <div className="persona-dialog-layout">
        <header>
          <h2 id={titleId} className="persona-dialog-title">
            {title}
          </h2>
        </header>
        <div className="min-h-0 overflow-y-auto">{children}</div>
        <footer className="persona-dialog-actions">{footer}</footer>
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
      detail
      title="페르소나 상세 정보"
      onDismiss={onDismiss}
      footer={
        <button type="button" data-tone="mist" className={button} onClick={onDismiss}>
          닫기
        </button>
      }
    >
      {persona && (
        <>
          <div className="persona-detail-profile">
            <PersonaPortrait persona={persona} className="size-[calc(76*var(--review-pixel))]" />
            <p className="persona-detail-name">{persona.name}</p>
          </div>
          <dl className="persona-detail-facts">
            {profileValues(persona).map((value, index) => (
              <div key={personaFilters[index].key}>
                <dt className="text-(color:--color-sub-text)">{personaFilters[index].label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {details.length ? (
            <dl className="persona-detail-description">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="font-semibold">{label}</dt>
                  <dd className="wrap-anywhere whitespace-pre-line">{value}</dd>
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
          <button
            type="button"
            data-tone="mist"
            className={button}
            disabled={busy}
            onClick={onDismiss}
          >
            취소
          </button>
          <button
            type="button"
            data-tone="primary"
            className={button + ' persona-button-wide'}
            aria-busy={busy}
            disabled={!ready || busy}
            onClick={onStart}
          >
            {busy ? '실험 요청 중…' : '실험 진행'}
          </button>
        </>
      }
    >
      <p className="persona-confirm-intro">
        선택한 페르소나를 대상으로 보험상품 이해도 검증을 진행해요.
      </p>
      <dl className="persona-confirm-facts tabular-nums">
        {[
          ['선택한 페르소나', count + '명'],
          ['승인된 검증 문항', questionCount + '개'],
          ['전체 예상 응답', count * questionCount + '개'],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt>{label}</dt>
            <dd className="font-semibold text-(color:--color-text)">{value}</dd>
          </div>
        ))}
      </dl>
      {children}
      <p>실험이 시작되면 참여 페르소나를 변경할 수 없어요.</p>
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
      data-selected={selected}
      data-persona-id={persona.personaId}
      className="persona-profile workflow-control"
    >
      <span className="persona-profile-check grid place-items-center">
        <input
          type="checkbox"
          className="workflow-control peer appearance-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
          aria-label={persona.name + ' 선택'}
          checked={selected}
          onChange={() => onToggle(persona.personaId)}
        />
        <span
          aria-hidden="true"
          className="workflow-control pointer-events-none absolute text-[14px] leading-none text-white opacity-0 peer-checked:opacity-100"
        >
          ✓
        </span>
      </span>
      <PersonaPortrait persona={persona} lazy className="persona-profile-portrait" />
      <div className="min-w-0">
        <p className="persona-profile-name">{persona.name}</p>
        <div className="persona-profile-meta">
          <span>{age}</span>
          <span>{household}</span>
        </div>
        <div className="persona-profile-bottom">
          <p>금융 이해도 {literacy}</p>
          <button
            type="button"
            aria-label={persona.name + ' 상세 정보'}
            data-tone="mist"
            onClick={() => onDetail(persona)}
            className={button + ' persona-profile-detail'}
          >
            프로필 보기 <span aria-hidden="true">↗</span>
          </button>
        </div>
      </div>
    </li>
  );
}

function PersonaFilterDropdown({ label, options, values, groupName, onChange }) {
  const labelId = useId();
  const summaryId = useId();
  const dropdown = useRef(null);
  const summary = useRef(null);
  const caption = values.length ? values.map((value) => options[value]).join(', ') : '전체';

  function selectValues(nextValues) {
    onChange(nextValues);
    dropdown.current.open = false;
    summary.current.focus();
  }

  useEffect(() => {
    function dismiss(event) {
      const element = dropdown.current;
      if (element?.open && !element.contains(event.target)) element.open = false;
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);

  return (
    <div className="persona-filter-field">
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
          className="persona-filter-trigger workflow-control flex cursor-pointer list-none items-center justify-between gap-1 focus-visible:outline-2 focus-visible:outline-(--color-primary) [&::-webkit-details-marker]:hidden"
        >
          <span id={summaryId} className="truncate">
            {caption}
          </span>
          <img
            src={chevronIcon}
            alt=""
            width={13}
            height={13}
            className="persona-filter-icon shrink-0 rotate-90 group-open:-rotate-90"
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
            onClick={() => selectValues([])}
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
                  selectValues(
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
  function updateFilters(next) {
    viewport.current.scrollTop = 0;
    setFilters(next);
  }

  return (
    <section aria-label="페르소나 선택" className="persona-selection">
      <section aria-label="페르소나 필터" className="persona-surface persona-filters">
        <h2>페르소나 필터</h2>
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
          className={button + ' persona-filter-reset'}
          onClick={() => updateFilters({})}
        >
          필터 초기화
        </button>
        <div className="persona-filter-note">
          <div className="persona-filter-note-heading">
            <img src={personasIcon} alt="" width={24} height={24} />
            <h3>전체 페르소나 선택 권장</h3>
          </div>
          <p>
            다양한 고객의 잠재적 오해를 폭넓게 검증하기 위해 <strong>전체 페르소나 선택</strong>을
            권장해요.
          </p>
        </div>
      </section>

      <section aria-label="참여 페르소나 선택" className="persona-surface persona-catalog">
        <div className="persona-catalog-header">
          <div className="min-w-0">
            <h2>참여 페르소나 선택</h2>
            <p aria-live="polite" className="persona-catalog-count">
              검색 결과 {filtered.length}명 · 전체{' '}
              <span key={selected.size} className="workflow-feedback inline-block tabular-nums">
                {selected.size}명
              </span>{' '}
              선택
            </p>
          </div>
          <button
            type="button"
            data-tone="mist"
            className={button + ' persona-button-wide'}
            disabled={allVisible}
            onClick={() => onSelectAll(filteredIds)}
          >
            전체 선택
          </button>
        </div>
        <div ref={viewport} className="persona-catalog-scroll">
          {filtered.length ? (
            <ul aria-label="참여 페르소나 목록" className="persona-catalog-grid">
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

      <footer className="persona-surface persona-selection-footer">
        <p aria-live="polite" className="persona-selection-total">
          <span>선택한 페르소나</span>
          <strong key={selected.size} className="workflow-feedback tabular-nums">
            {selected.size}명
          </strong>
          <span className="persona-selection-denominator">/ {personas.length}명</span>
        </p>
        <div className="persona-selection-actions">
          <button
            type="button"
            className={button + ' persona-clear'}
            disabled={!selected.size}
            onClick={onClear}
          >
            전체 해제
          </button>
          <button
            type="button"
            data-tone="primary"
            className={button + ' persona-button-wide'}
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
