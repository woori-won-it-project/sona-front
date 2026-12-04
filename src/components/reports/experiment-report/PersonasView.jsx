import {
  AGE_GROUPS,
  HOUSEHOLDS,
  LITERACY,
  filterPersonas,
  readPersonaFilters,
} from '@/pages/experimentReportState';
import { PersonaResultLegend } from './ui';
import { muted, panel } from './styles';
import PersonaCard from './PersonaCard';

export default function PersonasView({ report, search, setSearch, paths }) {
  const filters = readPersonaFilters(search);
  const people = filterPersonas(report.personas, filters);
  const questionCount = report.questions.length;
  const resultColumns =
    questionCount > 7 && questionCount <= 14 ? Math.ceil(questionCount / 2) : undefined;
  const update = (key, value) => {
    const next = new URLSearchParams(search);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearch(next, { replace: true, preventScrollReset: true });
  };
  const choose = (id, label, key, value, options) => (
    <label className="report-persona-field" htmlFor={id}>
      {label}
      <select
        id={id}
        className="report-select w-full"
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
    </label>
  );
  return (
    <div className="report-personas">
      <section className="report-panel report-persona-filters" aria-label="페르소나 필터">
        {choose('persona-age', '연령대', 'age', filters.ageGroup, AGE_GROUPS)}
        {choose('persona-literacy', '금융지식', 'lit', filters.literacy, LITERACY)}
        {choose('persona-house', '가구 형태', 'house', filters.household, HOUSEHOLDS)}
        {choose(
          'persona-wrong',
          '틀린 문항',
          'wrong',
          filters.wrongQuestionId,
          report.questions.map((q) => [String(q.questionId), `Q${q.number} ${q.title ?? ''}`]),
        )}
        <label className="report-persona-critical">
          <input
            type="checkbox"
            checked={filters.criticalOnly}
            onChange={(e) => update('crit', e.target.checked ? '1' : '')}
          />
          치명적 오답만 보기
        </label>
        <label htmlFor="persona-search" className="report-persona-field report-persona-search">
          검색
          <input
            id="persona-search"
            type="search"
            aria-label="이름·직업 검색"
            placeholder="이름·직업 검색"
            defaultValue={filters.text}
            onChange={(e) => update('q', e.target.value.trim())}
          />
        </label>
      </section>
      <div className="report-persona-results">
        <p className="report-persona-count" aria-live="polite">
          <span>검색 결과</span>
          <strong>{people.length}명</strong>
          <small>/ 전체 {report.personas.length}명</small>
        </p>
        <PersonaResultLegend />
      </div>
      {people.length ? (
        <div className="report-persona-list" role="region" aria-label="페르소나 목록" tabIndex={0}>
          <div
            className="report-persona-grid"
            style={{ '--report-persona-result-columns': resultColumns }}
          >
            {people.map((p) => (
              <PersonaCard
                key={p.reviewPersonaId}
                persona={p}
                questions={report.questions}
                to={paths.persona(p.reviewPersonaId)}
              />
            ))}
          </div>
        </div>
      ) : (
        <p className={`${panel} p-[calc(18*var(--r))] ${muted}`} role="status">
          조건에 맞는 사람이 없어요.
        </p>
      )}
    </div>
  );
}
