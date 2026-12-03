import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { personaExperimentApi } from '@/api/personaExperiment';
import {
  AGE_GROUPS,
  LITERACY,
  ageLabel,
  householdLabel,
  literacyLabel,
} from '@/pages/experimentReportState';
import { boardSummary, buildPersonaBoard } from '@/pages/personaBoardState';
import './personaProgressBoard.css';

function PersonaCard({ persona, done }) {
  const details = [
    [
      '고객 유형',
      `${ageLabel(persona.ageGroup)} · 금융지식 ${literacyLabel(persona.financialLiteracy)}`,
    ],
    ['읽는 습관', persona.readingBehavior],
  ].filter(([, value]) => typeof value === 'string' && value.trim());
  const profile = [persona.education, persona.occupation, householdLabel(persona.household)]
    .filter((value) => value && value !== '알 수 없음')
    .join(' · ');
  return (
    <article className="persona-board-card" aria-live="polite">
      <header className="persona-board-card-head">
        <span aria-hidden="true" className="persona-board-avatar">
          {persona.name?.[0] ?? '?'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {persona.name}
            {Number.isInteger(persona.age) ? ` · ${persona.age}세` : ''}
            {persona.sex ? ` · ${persona.sex}` : ''}
          </p>
          {profile && <p className="text-(color:--color-sub-text)">{profile}</p>}
        </div>
        <span className="persona-board-badge" data-done={done || undefined}>
          {done ? '풀이 완료' : '곧 풀어요'}
        </span>
      </header>
      {details.length > 0 && (
        <dl className="persona-board-details">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {persona.description && <p className="persona-board-description">{persona.description}</p>}
    </article>
  );
}

/**
 * 실험 진행 중 "81명 진행 표" (이슈 #149). 선택한 페르소나를 실제 나이대 × 금융지식 칸에 놓고,
 * 서버가 알려 준 풀이 완료(completedPersonaIds)는 채운다. 지금 처리 중인지는 서버가 저장하지 않아 '아직'으로 묶는다.
 */
export default function PersonaProgressBoard({ personaIds, completedPersonaIds }) {
  const catalog = useQuery({
    queryKey: ['persona-catalog'],
    queryFn: ({ signal }) => personaExperimentApi.listPersonas({ signal }),
    staleTime: Infinity,
    retry: 1,
  });
  const [selectedId, setSelectedId] = useState(null);
  if (!personaIds?.length || !catalog.data) return null;
  const cells = buildPersonaBoard(catalog.data, personaIds, completedPersonaIds);
  if (!Object.keys(cells).length) return null;
  const { total, finished } = boardSummary(personaIds, completedPersonaIds);
  const selected = Object.values(cells)
    .flat()
    .find((cell) => cell.persona.personaId === selectedId);

  return (
    <section className="persona-board" aria-label="실험에 참여한 페르소나">
      <div className="persona-board-top">
        <p className="font-semibold">지금 내 설명서를 읽고 있는 고객</p>
        <p className="text-(color:--color-sub-text) tabular-nums">
          {finished} / {total}명 풀이 완료
        </p>
      </div>
      <div className="persona-board-grid">
        <span />
        {LITERACY.map(([key, label]) => (
          <span key={key} className="persona-board-axis text-center">
            금융지식 {label}
          </span>
        ))}
        {AGE_GROUPS.map(([age, ageText]) => (
          <div key={age} className="contents">
            <span className="persona-board-axis">{ageText}</span>
            {LITERACY.map(([level]) => {
              const people = cells[`${age}-${level}`] ?? [];
              return (
                <div
                  key={level}
                  className="persona-board-cell"
                  data-empty={!people.length || undefined}
                >
                  {people.length === 0 ? (
                    <span className="text-(color:--color-sub-text)">선택 안 함</span>
                  ) : (
                    people.map(({ persona, done }) => (
                      <button
                        key={persona.personaId}
                        type="button"
                        className="persona-board-dot"
                        data-done={done || undefined}
                        aria-pressed={persona.personaId === selectedId}
                        aria-label={`${persona.name} ${done ? '풀이 완료' : '아직'} · 카드 열기`}
                        onClick={() => setSelectedId(persona.personaId)}
                      />
                    ))
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="persona-board-legend">
        <span>
          <span aria-hidden="true" className="persona-board-dot" /> 아직
        </span>
        <span>
          <span aria-hidden="true" className="persona-board-dot" data-done /> 풀이 완료
        </span>
      </p>
      {selected ? (
        <PersonaCard persona={selected.persona} done={selected.done} />
      ) : (
        <p className="persona-board-hint">동그라미를 누르면 그 고객의 프로필을 볼 수 있어요.</p>
      )}
    </section>
  );
}
