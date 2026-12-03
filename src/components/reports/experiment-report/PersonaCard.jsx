import { Link } from 'react-router';
import { householdLabel, literacyLabel } from '@/pages/experimentReportState';
import { Avatar, ResultDots } from './ui';
import { muted } from './styles';

/** 가상 고객 카드 (페르소나 목록 · 고객 유형별 칸 선택) */
export default function PersonaCard({ persona: p, questions, to, showProfileAction = false }) {
  if (showProfileAction) {
    const demographics = [p.age != null ? `${p.age}세` : null, p.sex].filter(Boolean).join(' · ');
    return (
      <Link to={to} className="report-persona-card" aria-label={`${p.name} 프로필 보기`}>
        <div className="report-persona-identity">
          <Avatar persona={p} size={56} lazy />
          <div className="report-persona-info">
            <div className="report-persona-name">
              <strong>{p.name}</strong>
              {demographics && <span>{demographics}</span>}
            </div>
            <p>
              {householdLabel(p.household)} · 금융지식 {literacyLabel(p.financialLiteracy)}
            </p>
            {p.occupation && <p>{p.occupation}</p>}
          </div>
        </div>
        <div className="report-persona-outcomes">
          <p>문항별 결과</p>
          <ResultDots answers={p.answers} questions={questions} withSymbols />
        </div>
        <div className="report-persona-footer">
          <p>
            이해도 <strong>{p.score}점</strong>
          </p>
          <span className="report-profile-action sona-clay">
            프로필 보기 <span aria-hidden="true">↗</span>
          </span>
        </div>
      </Link>
    );
  }

  return (
    <Link
      to={to}
      className="grid grid-cols-[calc(50*var(--r))_minmax(0,1fr)] items-center gap-x-[calc(12*var(--r))] gap-y-[calc(4*var(--r))] rounded-[calc(14*var(--r))] border border-(--color-border) bg-(--color-surface) p-[calc(14*var(--r))] text-left hover:border-(--color-primary) hover:bg-(--color-surface-hover) focus-visible:outline-2 focus-visible:outline-(--color-primary)"
    >
      <Avatar persona={p} lazy />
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
