// 08 개편 리포트 공통 스타일과 작은 부품 (이슈 #43). 크기는 기존 화면처럼 --r(1280×780 배율)로 맞춘다.
import PersonaPortrait from '@/components/personas/PersonaPortrait';
import { COLORS, resultLabel } from './styles';

const tones = {
  ok: 'bg-(--color-correct-bg) text-(color:--color-correct-text)',
  crit: 'bg-(--color-critical-bg) text-(color:--color-critical-text)',
  'result-correct':
    'bg-[color-mix(in_srgb,var(--report-result-correct)_16%,white)] text-(color:--report-result-correct-text)',
  'result-wrong':
    'bg-[color-mix(in_srgb,var(--report-result-wrong)_16%,white)] text-(color:--report-result-wrong-text)',
  'result-critical':
    'bg-[color-mix(in_srgb,var(--report-result-critical)_16%,white)] text-(color:--report-result-critical-text)',
  warn: 'bg-[#fdf1df] text-[#d97706]',
  blue: 'bg-(--color-selected) text-(color:--color-link)',
  gray: 'bg-(--color-disabled-bg) text-(color:--color-sub-text)',
};
const resultTone = {
  correct: 'result-correct',
  wrong: 'result-wrong',
  critical: 'result-critical',
};

export function Pill({ tone = 'gray', children }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-[calc(9*var(--r))] py-[calc(2*var(--r))] text-[length:calc(12*var(--r))] leading-tight font-semibold whitespace-nowrap ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function ResultPill({ result }) {
  return <Pill tone={resultTone[result]}>{resultLabel[result]}</Pill>;
}

export function Bar({ value, color = COLORS.blue, label }) {
  const width = Math.max(0, Math.min(100, value ?? 0));
  return (
    <span
      className="block h-[calc(8*var(--r))] overflow-hidden rounded-full bg-(--color-progress-track)"
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={width}
    >
      <span
        className="block h-full rounded-full"
        style={{ width: `${width}%`, background: color }}
      />
    </span>
  );
}

/** 정답 · 일반 오답 · 치명적 오답 쌓인 막대 */
export function ResultStack({ correct, wrong, critical, undetermined = 0, thin = false }) {
  const total = correct + wrong + critical || 1;
  const undeterminedLabel = undetermined > 0 ? `, 판단 불가 ${undetermined}명` : '';
  return (
    <span
      role="img"
      aria-label={`정답 ${correct}명, 일반 오답 ${wrong - undetermined}명, 치명적 오답 ${critical}명${undeterminedLabel}`}
      className={`flex overflow-hidden rounded-full bg-(--color-progress-track) ${thin ? 'h-[calc(8*var(--r))]' : 'h-[calc(12*var(--r))]'}`}
    >
      {[
        [correct, COLORS.correct],
        [wrong, COLORS.wrong],
        [critical, COLORS.critical],
      ].map(([count, color]) => (
        <span key={color} style={{ width: `${(count / total) * 100}%`, background: color }} />
      ))}
    </span>
  );
}

export function ResultLegend({ compact = false }) {
  return (
    <span className="flex flex-wrap gap-x-[calc(14*var(--r))] gap-y-1 text-[length:calc(12*var(--r))] text-(color:--color-sub-text)">
      {[
        [resultLabel.correct, COLORS.correct],
        [resultLabel.wrong, COLORS.wrong],
        [
          compact
            ? resultLabel.critical
            : `${resultLabel.critical} (보험 보장 내용을 실제보다 유리하게 오해함)`,
          COLORS.critical,
        ],
      ].map(([label, color]) => (
        <span key={label} className="inline-flex items-center gap-[calc(5*var(--r))] break-keep">
          <i
            className="inline-block size-[calc(9*var(--r))] rounded-full"
            style={{ background: color }}
          />
          {label}
        </span>
      ))}
    </span>
  );
}

const resultSymbol = { correct: '✓', wrong: '−', critical: '!', missing: '–' };

export function PersonaResultLegend() {
  return (
    <ul className="report-persona-legend" aria-label="문항별 결과 범례">
      {Object.entries(resultLabel).map(([result, label]) => (
        <li key={result}>
          <span className="report-persona-result" data-result={result} aria-hidden="true">
            {resultSymbol[result]}
          </span>
          {label}
        </li>
      ))}
    </ul>
  );
}

/** Q1~Qn 결과 네모 (페르소나 카드·상세) */
export function ResultDots({ answers, questions, withSymbols = false }) {
  return (
    <span className={withSymbols ? 'report-persona-dots' : 'flex flex-wrap gap-[calc(4*var(--r))]'}>
      {questions.map((q) => {
        const a = answers.find((x) => String(x.questionId) === String(q.questionId));
        const result = !a
          ? null
          : a.gradingResult === 'CORRECT'
            ? 'correct'
            : a.critical
              ? 'critical'
              : 'wrong';
        const description = `Q${q.number} ${q.title ?? ''}: ${result ? resultLabel[result] : '응답 없음'}`;
        if (withSymbols) {
          return (
            <span
              key={q.questionId}
              className="report-persona-result"
              data-result={result ?? 'missing'}
              title={description}
            >
              <span className="sr-only">{description}</span>
              <span aria-hidden="true">
                {q.number} {resultSymbol[result ?? 'missing']}
              </span>
            </span>
          );
        }
        return (
          <span
            key={q.questionId}
            title={description}
            className="grid size-[calc(20*var(--r))] place-items-center rounded-[calc(6*var(--r))] text-[length:calc(11*var(--r))] font-bold text-(color:--report-result-ink)"
            style={{
              background: result ? COLORS[result] : '#cbd5e1',
            }}
          >
            {q.number}
          </span>
        );
      })}
    </span>
  );
}

export function Avatar({ persona, size = 50, lazy }) {
  return (
    <PersonaPortrait
      persona={persona}
      lazy={lazy}
      style={{ width: `calc(${size}*var(--r))`, height: `calc(${size}*var(--r))` }}
    />
  );
}
