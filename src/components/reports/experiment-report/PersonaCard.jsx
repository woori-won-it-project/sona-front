import { Link } from 'react-router';
import { householdLabel, literacyLabel } from '@/pages/experimentReportState';
import { Avatar, ResultDots } from './ui';
import { muted } from './styles';

/** 가상 고객 카드 (페르소나 목록 · 고객 유형별 칸 선택) */
export default function PersonaCard({ persona: p, questions, to }) {
  return (
    <Link
      to={to}
      className="grid grid-cols-[calc(50*var(--r))_minmax(0,1fr)] items-center gap-x-[calc(12*var(--r))] gap-y-[calc(4*var(--r))] rounded-[calc(14*var(--r))] border border-(--color-border) bg-(--color-surface) p-[calc(14*var(--r))] text-left hover:border-(--color-primary) hover:bg-(--color-surface-hover) focus-visible:outline-2 focus-visible:outline-(--color-primary)"
    >
      <Avatar persona={p} size={44} lazy />
      <span className="flex min-w-0 justify-between gap-[calc(6*var(--r))] font-bold">
        <span className="truncate">{p.name}</span>
        <span className={`shrink-0 text-[length:calc(13*var(--r))] font-medium ${muted}`}>
          {p.age != null ? `${p.age}세` : ''} {p.sex ?? ''}
        </span>
      </span>
      <span className={`col-start-2 truncate text-[length:calc(12.5*var(--r))] ${muted}`}>
        {householdLabel(p.household)} · 금융지식 {literacyLabel(p.financialLiteracy)}
        {p.occupation && ` · ${p.occupation}`}
      </span>
      <span className="col-span-full mt-[calc(6*var(--r))] flex items-center justify-between">
        <ResultDots answers={p.answers} questions={questions} />
        <span className="font-bold tabular-nums">{p.score}점</span>
      </span>
    </Link>
  );
}
