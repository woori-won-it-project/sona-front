import { Link } from 'react-router';
import { householdLabel, literacyLabel } from '@/pages/experimentReportState';
import { Avatar, ResultDots } from './ui';

/** 가상 고객 카드 (페르소나 목록 · 고객 유형별 칸 선택) */
export default function PersonaCard({ persona: p, questions, to, compact = false }) {
  const demographics = [p.age != null ? `${p.age}세` : null, p.sex].filter(Boolean).join(' · ');
  return (
    <Link
      to={to}
      className={
        compact ? 'report-persona-card report-persona-card-compact' : 'report-persona-card'
      }
      aria-label={`${p.name} 프로필 보기`}
    >
      <div className="report-persona-identity">
        <Avatar persona={p} size={compact ? 44 : 64} lazy />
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
