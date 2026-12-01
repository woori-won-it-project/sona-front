import { useEffect, useId, useMemo, useRef, useState } from 'react';
import chevronIcon from '@/assets/review-home/chevron.svg';
import { filterPersonas, personaFilters } from '@/pages/personaConfigurationState';
import './personaSelection.css';

export const personaCard =
  'min-w-0 rounded-[calc(14*var(--review-pixel))] border border-[#dce5ef] shadow-[0_2px_6px_#172b4d12]';
const primary =
  'workflow-control workflow-press enabled:active:bg-[#004c80] rounded-[calc(10*var(--review-pixel))] bg-[#0067ac] px-4 font-semibold text-white hover:bg-[#005b99] focus-visible:outline-2 focus-visible:outline-[#0067ac] disabled:cursor-not-allowed disabled:bg-[#e8f3fa] disabled:text-[#64748b]';
const secondary =
  'workflow-control workflow-press enabled:hover:bg-[#f1f7fb] enabled:hover:border-[#b5d2e4] enabled:active:bg-[#dceef9] rounded-[calc(10*var(--review-pixel))] border border-[#dce5ef] bg-white px-3 font-semibold text-[#54677d] focus-visible:outline-2 focus-visible:outline-[#0067ac] disabled:opacity-60';
const actionHeight = 'min-h-[calc(38*var(--review-pixel))]';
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

function ProfileIcon() {
  return (
    <span
      aria-hidden="true"
      className="persona-profile-icon size-[44px] shrink-0 rounded-full bg-[#e1eff9] text-[#0067ac]"
    />
  );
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
        ' workflow-dialog persona-selection-dialog m-auto max-h-[calc(100dvh-32px)] w-[min(580px,calc(100%-32px))] overflow-hidden bg-white text-base text-[#172b4d]'
      }
    >
      <div className="grid max-h-[calc(100dvh-34px)] grid-rows-[auto_minmax(0,1fr)_auto]">
        <header className="flex items-center justify-between gap-2 border-b border-[#e2e8f0] px-6 py-4">
          <h2 id={titleId} className="text-[22px] leading-tight font-semibold">
            {title}
          </h2>
          <button
            type="button"
            aria-label="닫기"
            disabled={busy}
            onClick={onDismiss}
            className="grid size-8 place-items-center rounded text-xl text-[#64748b] focus-visible:outline-2 focus-visible:outline-[#0067ac]"
          >
            ×
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto px-6 py-5">{children}</div>
        <footer className="flex justify-end gap-2 border-t border-[#e2e8f0] px-6 py-3">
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
            <ProfileIcon />
            <p className="text-lg font-semibold wrap-anywhere">{persona.name}</p>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-3 rounded-lg bg-[#f7f9fc] p-4">
            {profileValues(persona).map((value, index) => (
              <div key={personaFilters[index].key}>
                <dt className="text-[#64748b]">{personaFilters[index].label}</dt>
                <dd className="mt-1 font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          {details.length ? (
            <dl className="mt-4 space-y-3">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="font-semibold">{label}</dt>
                  <dd className="mt-1 wrap-anywhere whitespace-pre-line text-[#54677d]">{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 text-[#64748b]">제공된 추가 프로필 정보가 없어요.</p>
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
      <dl className="my-4 grid gap-3 rounded-lg bg-[#f7f9fc] p-4 tabular-nums">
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
      <p className="text-[#64748b]">실험이 시작되면 참여 페르소나를 변경할 수 없어요.</p>
      {open && answers?.isFetching && (
        <p role="status" className="mt-2 text-[#64748b]">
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
        <p role="status" className="mt-2 text-[#64748b]">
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
      className="workflow-control flex min-h-[calc(84*var(--review-pixel))] min-w-0 items-center gap-[calc(12*var(--review-pixel))] rounded-xl border border-[#dce5ef] bg-white px-[calc(15*var(--review-pixel))] py-[calc(12*var(--review-pixel))] hover:border-[#a7c6dc] hover:shadow-[0_2px_8px_#172b4d14] data-[selected=true]:border-[#79acd1] data-[selected=true]:bg-[#eaf5fc]"
    >
      <span className="relative grid shrink-0 place-items-center">
        <input
          type="checkbox"
          className="workflow-control peer size-[18px] appearance-none rounded-[3px] border border-[#64748b] bg-white checked:border-[#0067ac] checked:bg-[#0067ac] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067ac]"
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
      <ProfileIcon />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <p className="min-w-0 text-[17px] leading-[22px] font-semibold wrap-anywhere text-[#172b4d]">
            {persona.name}
          </p>
          <span className="shrink-0 text-[14px] leading-[20px] text-[#64748b]">{age}</span>
        </div>
        <p className="mt-1 text-[14px] leading-[20px] break-keep text-[#54677d]">
          금융 이해도 {literacy} · {household}
        </p>
      </div>
      <button
        type="button"
        aria-label={persona.name + ' 상세 정보'}
        onClick={() => onDetail(persona)}
        className="workflow-control workflow-press grid size-[max(32px,calc(38*var(--review-pixel)))] shrink-0 place-items-center rounded-lg hover:bg-[#dceef9] focus-visible:outline-2 focus-visible:outline-[#0067ac]"
      >
        <img src={chevronIcon} alt="" width={20} height={20} />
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
    <div className="grid min-w-0 gap-[calc(4*var(--review-pixel))] text-[length:calc(13*var(--review-pixel))] font-medium text-[#54677d]">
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
          className="flex h-[calc(35*var(--review-pixel))] min-w-0 cursor-pointer list-none items-center justify-between gap-1 rounded-lg border border-[#dce5ef] bg-white px-[calc(10*var(--review-pixel))] text-[#172b4d] focus-visible:outline-2 focus-visible:outline-[#0067ac] [&::-webkit-details-marker]:hidden"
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
          className="workflow-swap absolute top-full right-0 z-20 mt-1 w-max min-w-full rounded-lg border border-[#dce5ef] bg-white p-1 shadow-md"
        >
          <button
            type="button"
            aria-pressed={!values.length}
            onClick={() => onChange([])}
            className="block w-full rounded-md px-2 py-1.5 text-left hover:bg-[#eef6fc] focus-visible:outline-2 focus-visible:outline-[#0067ac] aria-pressed:bg-[#eaf5fc] aria-pressed:text-[#0067ac]"
          >
            전체
          </button>
          {Object.entries(options).map(([value, text]) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-[#eef6fc]"
            >
              <input
                type="checkbox"
                className="size-4 accent-[#0067ac]"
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
    personaCard + ' bg-white px-[calc(16*var(--review-pixel))] py-[calc(12*var(--review-pixel))]';
  const heading = 'text-[length:calc(17*var(--review-pixel))] leading-tight font-semibold';

  function updateFilters(next) {
    viewport.current.scrollTop = 0;
    setFilters(next);
  }

  return (
    <section
      aria-label="페르소나 선택"
      className="mt-[calc(16*var(--review-pixel))] flex min-h-0 flex-col gap-[calc(12*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] lg:flex-1"
    >
      <section aria-label="페르소나 필터" className={panel + ' shrink-0'}>
        <div className="mb-[calc(8*var(--review-pixel))] flex items-center justify-between gap-2">
          <h2 className={heading}>페르소나 필터</h2>
          <button
            type="button"
            className={
              secondary +
              ' min-h-[calc(28*var(--review-pixel))] text-[length:calc(12*var(--review-pixel))]'
            }
            onClick={() => updateFilters({})}
          >
            필터 초기화
          </button>
        </div>
        <div className="grid grid-cols-3 gap-[calc(12*var(--review-pixel))]">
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
      </section>

      <section aria-label="참여 페르소나 선택" className={panel + ' flex min-h-0 flex-col'}>
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[18px] leading-[24px] font-semibold">참여 페르소나 선택</h2>
            <p aria-live="polite" className="mt-1 text-[14px] leading-[20px] text-[#54677d]">
              검색 결과 {filtered.length}명 ·{' '}
              <strong className="font-semibold text-[#0067ac]">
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
            className={secondary + ' ' + actionHeight + ' shrink-0'}
            disabled={allVisible}
            onClick={() => onSelectAll(filteredIds)}
          >
            전체 선택
          </button>
        </div>
        <p className="my-[calc(10*var(--review-pixel))] flex shrink-0 items-start gap-2 rounded-lg bg-[#eef6fc] px-3 py-[calc(7*var(--review-pixel))] text-[13px] leading-snug text-[#004c80]">
          <span aria-hidden="true" className="font-bold">
            ⓘ
          </span>
          다양한 고객의 잠재적 오해를 폭넓게 검증하기 위해 전체 페르소나 선택을 권장해요.
        </p>
        <div
          ref={viewport}
          className="persona-catalog-scroll relative max-h-[calc(395*var(--review-pixel))] min-h-0 overflow-x-hidden overflow-y-auto pr-1"
        >
          {filtered.length ? (
            <ul
              aria-label="참여 페르소나 목록"
              className="grid auto-rows-fr grid-cols-1 gap-[max(12px,calc(14*var(--review-pixel)))] min-[600px]:grid-cols-2"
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
              className="rounded-lg bg-[#f7f9fc] px-4 py-6 text-center text-[#64748b]"
            >
              선택한 조건에 해당하는 페르소나가 없어요.
            </p>
          )}
        </div>
      </section>

      <footer className={panel + ' flex shrink-0 flex-wrap items-center justify-between gap-2'}>
        <p aria-live="polite" className="flex flex-wrap items-baseline gap-x-2 font-semibold">
          선택한 페르소나
          <span className="font-normal text-[#64748b] tabular-nums">
            <strong
              key={selected.size}
              className="workflow-feedback inline-block text-[length:calc(17*var(--review-pixel))] font-bold text-[#0067ac]"
            >
              {selected.size}명
            </strong>{' '}
            / {personas.length}명
          </span>
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className={secondary + ' ' + actionHeight}
            disabled={!selected.size}
            onClick={onClear}
          >
            전체 해제
          </button>
          <button
            type="button"
            className={primary + ' ' + actionHeight}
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
