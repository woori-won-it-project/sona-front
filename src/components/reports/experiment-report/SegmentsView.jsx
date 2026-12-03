import { useState } from 'react';
import {
  AGE_GROUPS,
  HOUSEHOLDS,
  LITERACY,
  ageLabel,
  axisAverages,
  literacyLabel,
  segmentGrid,
} from '@/pages/experimentReportState';
import { Bar } from './ui';
import { COLORS, cardTitle, muted, panel, select } from './styles';
import PersonaCard from './PersonaCard';

// 값이 높을수록 이 지표의 응답 결과 색을 진하게 표시한다.
function heat(value, low, high, color) {
  if (value == null) return { background: '#e8eff6', color: 'var(--color-sub-text)' };
  const t = high > low ? Math.max(0, Math.min(1, (value - low) / (high - low))) : 0.5;
  return {
    background: `color-mix(in srgb, ${color} ${((Math.round(t * 5) + 1) * 100) / 6}%, white)`,
    color: 'var(--report-result-ink)',
  };
}

export default function SegmentsView({ report, paths }) {
  const [metric, setMetric] = useState('average');
  const [household, setHousehold] = useState(null);
  const [selected, setSelected] = useState(null);
  const grid = segmentGrid(report.personas, { metric, household });
  const values = grid.flatMap((row) => row.cells.map((c) => c.value)).filter((v) => v != null);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const unit = metric === 'critical' ? '건' : metric === 'average' ? '점' : '%';
  const selectedCell = grid
    .flatMap((row) => row.cells)
    .find((c) => selected && c.age === selected.age && c.literacy === selected.literacy);
  // 칸 인원은 패널 구성에 따라 다르다 (81명 패널이면 9명, 가구로 거르면 3명)
  const perCell = Math.max(0, ...grid.flatMap((row) => row.cells.map((c) => c.people.length)));
  return (
    <div className="mt-[calc(10*var(--r))] grid gap-[calc(10*var(--r))]">
      <section
        className={`${panel} grid gap-[calc(8*var(--r))] px-[calc(18*var(--r))] py-[calc(12*var(--r))]`}
      >
        <div className="flex flex-wrap items-center gap-[calc(8*var(--r))]">
          <label className={`text-[length:calc(13*var(--r))] ${muted}`} htmlFor="segment-metric">
            보는 값
          </label>
          <select
            id="segment-metric"
            className={select}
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
          <span className={`ml-[calc(8*var(--r))] text-[length:calc(13*var(--r))] ${muted}`}>
            가구 형태
          </span>
          <div
            className="flex flex-wrap gap-[calc(6*var(--r))]"
            role="group"
            aria-label="가구 형태"
          >
            {[[null, '전체'], ...HOUSEHOLDS].map(([key, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={household === key}
                onClick={() => setHousehold(key)}
                className={`rounded-full border px-[calc(12*var(--r))] py-[calc(5*var(--r))] text-[length:calc(13*var(--r))] focus-visible:outline-2 focus-visible:outline-(--color-primary) ${household === key ? 'border-(--color-primary) bg-(--color-selected) text-(color:--color-text)' : 'border-(--color-border) bg-(--color-surface)'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="-mx-[calc(6*var(--r))] overflow-x-auto">
          <div className="grid min-w-[calc(420*var(--r))] grid-cols-[calc(58*var(--r))_repeat(3,minmax(0,1fr))] gap-x-[calc(6*var(--r))] gap-y-[calc(5*var(--r))] p-[calc(3*var(--r))]">
            <span />
            {LITERACY.map(([, label]) => (
              <span
                key={label}
                className={`text-center text-[length:calc(13*var(--r))] font-semibold ${muted}`}
              >
                금융지식 {label}
              </span>
            ))}
            {grid.map((row) => [
              <span
                key={row.age}
                className={`flex items-center justify-center text-[length:calc(13*var(--r))] font-semibold ${muted}`}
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
                    aria-label={`${ageLabel(cell.age)} 금융지식 ${literacyLabel(cell.literacy)} ${cell.value ?? '값 없음'}${unit}, ${cell.people.length}명`}
                    onClick={() =>
                      setSelected(pressed ? null : { age: cell.age, literacy: cell.literacy })
                    }
                    className="report-segment-cell grid content-center justify-items-center gap-px rounded-[calc(10*var(--r))] px-[calc(6*var(--r))] py-[calc(13*var(--r))] leading-tight focus-visible:outline-2 focus-visible:-outline-offset-5 focus-visible:outline-(--color-text)"
                    style={heat(
                      cell.value,
                      low,
                      high,
                      metric === 'critical' ? COLORS.critical : COLORS.correct,
                    )}
                  >
                    <span className="text-[length:max(16px,calc(20*var(--r)))] font-bold tabular-nums">
                      {cell.value ?? '–'}
                      <small className="text-[length:max(11px,calc(13*var(--r)))] font-medium">
                        {cell.value != null ? unit : ''}
                      </small>
                    </span>
                    <span className="text-[length:max(11px,calc(12*var(--r)))]">
                      {cell.people.length}명
                    </span>
                  </button>
                );
              }),
            ])}
          </div>
        </div>
        <p className={`text-[length:calc(13*var(--r))] ${muted}`}>
          칸을 누르면 그 칸의 사람이 아래에 나와요.{' '}
          {report.hasReadingTrace === false
            ? '각 칸의 참여 인원을 함께 확인해 주세요.'
            : `칸마다 ${perCell}명이라 1~2명 차이로도 숫자가 크게 움직여요. 나이·금융지식 차이는 읽기 규칙에 넣은 가정이고, 가구 형태는 규칙에 쓰지 않았어요.`}
        </p>
      </section>
      {selectedCell && (
        <section className={`${panel} grid gap-[calc(12*var(--r))] p-[calc(18*var(--r))]`}>
          <h2 className={cardTitle}>
            {ageLabel(selectedCell.age)} · 금융지식 {literacyLabel(selectedCell.literacy)}
            {household && ` · ${HOUSEHOLDS.find(([k]) => k === household)[1]}`}
          </h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(calc(250*var(--r)),1fr))] gap-[calc(10*var(--r))]">
            {selectedCell.people.map((p) => (
              <PersonaCard
                key={p.reviewPersonaId}
                persona={p}
                questions={report.questions}
                to={paths.persona(p.reviewPersonaId)}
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
            className={`${panel} grid gap-[calc(5*var(--r))] px-[calc(18*var(--r))] py-[calc(12*var(--r))]`}
          >
            <h2 className="text-[length:calc(15*var(--r))] font-semibold">{label}</h2>
            {axisAverages(report.personas, field, pairs).map((row) => (
              <div
                key={row.key}
                className="grid grid-cols-[calc(120*var(--r))_minmax(0,1fr)_calc(48*var(--r))] items-center gap-[calc(10*var(--r))] text-[length:calc(13.5*var(--r))]"
              >
                <span>{row.label}</span>
                <Bar
                  value={row.value}
                  color={COLORS.correct}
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
