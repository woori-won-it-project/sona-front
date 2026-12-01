// 08 개편 리포트 공통 스타일과 작은 부품 (이슈 #43). 크기는 기존 화면처럼 --r(1280×780 배율)로 맞춘다.
import femaleAvatar from '@/assets/analysis-report/avatar-female.png';
import maleAvatar from '@/assets/analysis-report/avatar-male.png';
import { COLORS, resultLabel } from './styles';

const tones = {
  ok: 'bg-[#f0fdf4] text-[#15803d]',
  wrong: 'bg-[#fef2f2] text-[#b91c1c]',
  crit: 'bg-[#fee2e2] text-[#991b1b]',
  warn: 'bg-[#fdf1df] text-[#d97706]',
  blue: 'bg-[#eaf5fc] text-[#0067ac]',
  gray: 'bg-[#eef2f6] text-[#64748b]',
};
const resultTone = { correct: 'ok', wrong: 'wrong', critical: 'crit' };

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
      className="block h-[calc(8*var(--r))] overflow-hidden rounded-full bg-[#e2e8f0]"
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

/** 정답 · 오답 · 치명적 오답 쌓인 막대 */
export function ResultStack({ correct, wrong, critical, thin = false }) {
  const total = correct + wrong + critical || 1;
  return (
    <span
      role="img"
      aria-label={`정답 ${correct}명, 일반 오답 ${wrong}명, 치명적 오답 ${critical}명`}
      className={`flex overflow-hidden rounded-full bg-[#e2e8f0] ${thin ? 'h-[calc(8*var(--r))]' : 'h-[calc(12*var(--r))]'}`}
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
    <span className="flex flex-wrap gap-x-[calc(14*var(--r))] gap-y-1 text-[length:calc(12*var(--r))] text-[#64748b]">
      {[
        ['정답', COLORS.correct],
        [resultLabel.wrong, COLORS.wrong],
        [compact ? '치명적 오답' : '치명적 오답 (보장을 실제보다 크게 믿음)', COLORS.critical],
      ].map(([label, color]) => (
        <span key={label} className="inline-flex items-center gap-[calc(5*var(--r))]">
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

/** Q1~Qn 결과 네모 (페르소나 카드·상세) */
export function ResultDots({ answers, questions }) {
  return (
    <span className="flex gap-[calc(4*var(--r))]">
      {questions.map((q) => {
        const a = answers.find((x) => String(x.questionId) === String(q.questionId));
        const result = !a
          ? null
          : a.gradingResult === 'CORRECT'
            ? 'correct'
            : a.critical
              ? 'critical'
              : 'wrong';
        return (
          <span
            key={q.questionId}
            title={`Q${q.number} ${q.title ?? ''}: ${result ? resultLabel[result] : '응답 없음'}`}
            className="grid size-[calc(20*var(--r))] place-items-center rounded-[calc(6*var(--r))] text-[length:calc(11*var(--r))] font-bold text-white"
            style={{
              background: result ? COLORS[result] : '#cbd5e1',
              color: result === 'wrong' ? '#172b4d' : undefined,
            }}
          >
            {q.number}
          </span>
        );
      })}
    </span>
  );
}

export function Avatar({ sex, size = 44 }) {
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#eaf5fc]"
      style={{ width: `calc(${size}*var(--r))`, height: `calc(${size}*var(--r))` }}
    >
      <img
        src={sex === '여자' ? femaleAvatar : maleAvatar}
        alt=""
        className="size-[78%] opacity-85 mix-blend-multiply"
      />
    </span>
  );
}
