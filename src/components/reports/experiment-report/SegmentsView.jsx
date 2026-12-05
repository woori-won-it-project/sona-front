import {
  AGE_GROUPS,
  HOUSEHOLDS,
  LITERACY,
  ageLabel,
  axisAverages,
  literacyLabel,
  readSegmentState,
  segmentGrid,
  segmentReturnSearch,
  writeSegmentState,
} from '@/pages/experimentReportState';
import { Bar, PersonaResultLegend } from './ui';
import { cardTitle, muted, panel } from './styles';
import PersonaCard from './PersonaCard';

const accuracyBands = [
  { max: 20, label: '20점 미만', color: '#e7eaec' },
  { max: 50, label: '20–<50점', color: '#f4bbb3' },
  { max: 75, label: '50–<75점', color: '#f7e6a8' },
  { max: Infinity, label: '75점 이상', color: '#a9dfc4' },
];

const criticalBands = [
  { max: 1, label: '0건', color: '#e7eaec' },
  { max: 5, label: '1–4건', color: '#f9e1dd' },
  { max: 10, label: '5–9건', color: '#f6cfc8' },
  { max: 20, label: '10–19건', color: '#f0b3aa' },
  { max: Infinity, label: '20건 이상', color: '#e59a91' },
];

const emptyHeat = { '--report-segment-cell-bg': '#e8eff6', color: 'var(--color-sub-text)' };

function heat(value, bands, countMetric) {
  if (!Number.isFinite(value) || value < 0) return emptyHeat;
  if (countMetric ? !Number.isInteger(value) : value > 100) return emptyHeat;
  return {
    '--report-segment-cell-bg': bands.find(({ max }) => value < max).color,
    color: 'var(--color-text)',
  };
}

export default function SegmentsView({
  report,
  paths,
  search = new URLSearchParams(),
  setSearch = () => {},
}) {
  // 보는 값·가구 형태·선택 칸은 주소에 둔다 (상세에 갔다 돌아와도, 브라우저 뒤로 가기로도 그대로)
  const state = readSegmentState(search, report.questions);
  const { metric, household, selected } = state;
  const update = (patch) =>
    setSearch((current) => writeSegmentState(current, { ...state, ...patch }), {
      replace: true,
    });
  const setMetric = (value) => update({ metric: value });
  const setHousehold = (value) => update({ household: value });
  const setSelected = (value) => update({ selected: value });
  const grid = segmentGrid(report.personas, { metric, household });
  const countMetric = metric === 'critical';
  const bands = countMetric ? criticalBands : accuracyBands;
  const unit = countMetric ? '건' : metric === 'average' ? '점' : '%';
  const legendLabel = {
    건: '치명적 오답 수 색상 범례',
    점: '평균 정답률 색상 범례',
    '%': '문항별 정답률 색상 범례',
  }[unit];
  const selectedCell = grid
    .flatMap((row) => row.cells)
    .find((c) => selected && c.age === selected.age && c.literacy === selected.literacy);
  return (
    <div className="mt-[calc(10*var(--r))] grid gap-[calc(10*var(--r))]">
      <section
        className={`${panel} grid gap-[calc(8*var(--r))] px-[calc(18*var(--r))] py-[calc(12*var(--r))]`}
      >
        <div className="flex flex-wrap items-center gap-[calc(8*var(--r))]">
          <label
            className={`text-[length:calc(13*var(--r)*var(--sona-font-scale))] ${muted}`}
            htmlFor="segment-metric"
          >
            보는 값
          </label>
          <select
            id="segment-metric"
            className="report-select h-[calc(36*var(--r))] w-[calc(228*var(--r))]"
            value={metric}
            onChange={(event) => setMetric(event.target.value)}
          >
            <option value="average">평균 정답률</option>
            <option value="critical">치명적 오답 수</option>
            {report.questions.map((q) => (
              <option key={q.questionId} value={String(q.questionId)}>
                Q{q.number} {q.title ?? ''} 정답률
              </option>
            ))}
          </select>
          <div
            role="group"
            aria-labelledby="segment-household-label"
            className="flex min-w-0 flex-wrap items-center gap-[calc(8*var(--r))]"
          >
            <span
              id="segment-household-label"
              className={`text-[length:calc(13*var(--r)*var(--sona-font-scale))] ${muted}`}
            >
              가구 형태
            </span>
            <div className="flex min-w-0 flex-wrap gap-x-[11px] gap-y-[calc(6*var(--r))]">
              {[[null, '전체'], ...HOUSEHOLDS].map(([key, label]) => (
                <button
                  key={label}
                  type="button"
                  className="report-household-chip workflow-control"
                  aria-pressed={household === key}
                  onClick={() => setHousehold(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <ul
            aria-label={legendLabel}
            className={`ml-auto flex flex-wrap gap-x-[calc(8*var(--r))] gap-y-1 text-[length:calc(11*var(--r)*var(--sona-font-scale))] ${muted}`}
          >
            {bands.map(({ label, color }) => (
              <li key={label} className="flex items-center gap-1 whitespace-nowrap">
                <span
                  aria-hidden="true"
                  className="size-[calc(9*var(--r))] shrink-0 rounded-full"
                  style={{ background: color }}
                />
                {label.replace('점', unit)}
              </li>
            ))}
          </ul>
        </div>
        <div className="-mx-[calc(6*var(--r))] overflow-x-auto">
          <div className="grid min-w-[calc(420*var(--r))] grid-cols-[calc(58*var(--r))_repeat(3,minmax(0,1fr))] gap-x-[calc(6*var(--r))] gap-y-[calc(5*var(--r))] p-[calc(3*var(--r))]">
            <span />
            {LITERACY.map(([, label]) => (
              <span
                key={label}
                className={`text-center text-[length:calc(13*var(--r)*var(--sona-font-scale))] font-semibold ${muted}`}
              >
                금융지식 {label}
              </span>
            ))}
            {grid.map((row) => [
              <span
                key={row.age}
                className={`flex items-center justify-center text-[length:calc(13*var(--r)*var(--sona-font-scale))] font-semibold whitespace-nowrap ${muted}`}
              >
                {ageLabel(row.age)}
              </span>,
              ...row.cells.map((cell) => {
                const pressed = selected?.age === cell.age && selected?.literacy === cell.literacy;
                return (
                  <button
                    key={`${cell.age}-${cell.literacy}`}
                    type="button"
                    aria-pressed={pressed}
                    data-has-value={cell.value != null}
                    aria-label={`${ageLabel(cell.age)} 금융지식 ${literacyLabel(cell.literacy)} ${cell.value ?? '값 없음'}${unit}, ${cell.people.length}명`}
                    onClick={() =>
                      setSelected(pressed ? null : { age: cell.age, literacy: cell.literacy })
                    }
                    className="report-segment-cell grid content-center justify-items-center gap-px rounded-[calc(10*var(--r))] px-[calc(6*var(--r))] py-[calc(17.5*var(--r))] leading-tight focus-visible:outline-2 focus-visible:-outline-offset-5 focus-visible:outline-(--color-text)"
                    style={heat(cell.value, bands, countMetric)}
                  >
                    <span className="text-[length:calc(max(16px,calc(20*var(--r)))*var(--sona-font-scale))] font-bold tabular-nums">
                      {cell.value ?? '–'}
                      <small className="text-[length:calc(max(11px,calc(13*var(--r)))*var(--sona-font-scale))] font-medium">
                        {cell.value != null ? unit : ''}
                      </small>
                    </span>
                    <span className="text-[length:calc(max(11px,calc(12*var(--r)))*var(--sona-font-scale))]">
                      {cell.people.length}명
                    </span>
                  </button>
                );
              }),
            ])}
          </div>
        </div>
        <p className={`text-[length:calc(13*var(--r)*var(--sona-font-scale))] ${muted}`}>
          셀 선택 시 고객군별 상세 정보가 표시됩니다. 셀별 표본 수가 적어 결과 해석에 유의해 주세요.
          읽기 규칙에는 연령과 금융지식 수준만 반영됩니다.
        </p>
      </section>
      {selectedCell && (
        <section className="report-segment-personas grid min-w-0 gap-[calc(12*var(--r))] py-[calc(10*var(--r))]">
          <div className="flex flex-wrap items-center gap-x-[calc(12*var(--r))] gap-y-[calc(6*var(--r))]">
            <h2 className={cardTitle}>
              {ageLabel(selectedCell.age)} · 금융지식 {literacyLabel(selectedCell.literacy)}
              {household && ` · ${HOUSEHOLDS.find(([k]) => k === household)[1]}`}
            </h2>
            <div className="ml-auto min-w-0 text-[#48647d]">
              <PersonaResultLegend />
            </div>
          </div>
          <div className="report-persona-grid">
            {selectedCell.people.map((p) => (
              <PersonaCard
                key={p.reviewPersonaId}
                persona={p}
                portraitSize={64}
                questions={report.questions}
                to={paths.segmentPersona(p.reviewPersonaId, segmentReturnSearch(search))}
              />
            ))}
          </div>
        </section>
      )}
      <div className="grid gap-[calc(10*var(--r))] lg:grid-cols-3">
        {[
          ['나이대별 평균 정답률', 'ageGroup', AGE_GROUPS],
          [
            '금융지식별 평균 정답률',
            'financialLiteracy',
            LITERACY.map(([k, l]) => [k, `금융지식 ${l}`]),
          ],
          ['가구 형태별 평균 정답률', 'household', HOUSEHOLDS],
        ].map(([label, field, pairs]) => (
          <section
            key={field}
            className={`${panel} grid content-start gap-[calc(9*var(--r))] px-[calc(18*var(--r))] py-[calc(13*var(--r))]`}
          >
            <h2 className="text-[length:calc(15*var(--r)*var(--sona-font-scale))] font-semibold">
              {label}
            </h2>
            {axisAverages(report.personas, field, pairs).map((row) => (
              <div
                key={row.key}
                className="grid grid-cols-[calc(120*var(--r))_minmax(0,1fr)_calc(48*var(--r))] items-center gap-[calc(10*var(--r))] text-[length:calc(13.5*var(--r)*var(--sona-font-scale))]"
              >
                <span>{row.label}</span>
                <Bar
                  value={row.value}
                  color="#6f96c6"
                  label={`${row.label} ${row.value ?? '값 없음'}`}
                />
                <span className="tabular-nums">{row.value ?? '–'}</span>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
