import {
  AGE_GROUPS,
  HOUSEHOLDS,
  LITERACY,
  filterPersonas,
  readPersonaFilters,
} from '@/pages/experimentReportState';
import { ResultLegend } from './ui';
import { muted, panel, select } from './styles';
import PersonaCard from './PersonaCard';

export default function PersonasView({ report, search, setSearch, paths }) {
  const filters = readPersonaFilters(search);
  const people = filterPersonas(report.personas, filters);
  const update = (key, value) => {
    const next = new URLSearchParams(search);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearch(next, { replace: true, preventScrollReset: true });
  };
  const choose = (id, label, key, value, options) => (
    <>
      <label htmlFor={id} className={`text-[length:calc(13*var(--r))] ${muted}`}>
        {label}
      </label>
      <select
        id={id}
        className={select}
        value={value ?? ''}
        onChange={(e) => update(key, e.target.value)}
      >
        <option value="">전체</option>
        {options.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </select>
    </>
  );
  return (
    <div className="mt-[calc(14*var(--r))] grid gap-[calc(12*var(--r))]">
      <section
        className={`${panel} flex flex-wrap items-center gap-[calc(8*var(--r))] p-[calc(14*var(--r))]`}
      >
        {choose('persona-age', '나이', 'age', filters.ageGroup, AGE_GROUPS)}
        {choose('persona-literacy', '금융지식', 'lit', filters.literacy, LITERACY)}
        {choose('persona-house', '가구', 'house', filters.household, HOUSEHOLDS)}
        {choose(
          'persona-wrong',
          '틀린 문항',
          'wrong',
          filters.wrongQuestionId,
          report.questions.map((q) => [String(q.questionId), `Q${q.number} ${q.title ?? ''}`]),
        )}
        <label className="flex items-center gap-[calc(6*var(--r))] text-[length:calc(13*var(--r))]">
          <input
            type="checkbox"
            checked={filters.criticalOnly}
            onChange={(e) => update('crit', e.target.checked ? '1' : '')}
          />
          치명적 오답만
        </label>
        <label htmlFor="persona-search" className="sr-only">
          이름·직업 검색
        </label>
        <input
          id="persona-search"
          type="search"
          placeholder="이름·직업 검색"
          defaultValue={filters.text}
          onChange={(e) => update('q', e.target.value.trim())}
          className={`${select} min-w-0 flex-1 basis-[calc(160*var(--r))]`}
        />
        <span
          className={`text-[length:calc(13*var(--r))] tabular-nums ${muted}`}
          aria-live="polite"
        >
          {people.length} / {report.personas.length}명
        </span>
      </section>
      <p
        className={`flex flex-wrap items-center gap-[calc(8*var(--r))] text-[length:calc(13*var(--r))] ${muted}`}
      >
        숫자 네모 1~{report.questions.length}은 Q1~Q{report.questions.length} 결과예요.
        <ResultLegend />
      </p>
      {people.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(calc(250*var(--r)),1fr))] gap-[calc(10*var(--r))]">
          {people.map((p) => (
            <PersonaCard
              key={p.reviewPersonaId}
              persona={p}
              questions={report.questions}
              to={paths.persona(p.reviewPersonaId)}
            />
          ))}
        </div>
      ) : (
        <p className={`${panel} p-[calc(18*var(--r))] ${muted}`} role="status">
          조건에 맞는 사람이 없어요.
        </p>
      )}
    </div>
  );
}
