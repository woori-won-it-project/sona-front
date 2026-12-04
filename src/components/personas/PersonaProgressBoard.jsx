import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { personaExperimentApi } from '@/api/personaExperiment';
import profiles from '@/assets/persona-portraits/persona-profiles.json';
import { ageLabel, householdLabel, literacyLabel } from '@/pages/experimentReportState';
import { boardSummary, spotlightOrder } from '@/pages/personaBoardState';
import PersonaPortrait from './PersonaPortrait';
import './personaProgressBoard.css';

/** 카드가 바뀌는 간격 */
export const SPOTLIGHT_INTERVAL_MS = 5000;

const stories = [
  ['한 줄 소개', 'summary'],
  ['일과 직업', 'work'],
  ['가족과 생활', 'family'],
  ['취미', 'hobbies'],
];

function PersonaDetail({ persona, done, onClose }) {
  const profile = profiles.personas[String(persona.personaId)] ?? {};
  const facts = [
    ['나이·성별', [Number.isInteger(persona.age) ? `${persona.age}세` : null, persona.sex]],
    ['학력', [persona.education]],
    ['직업', [persona.occupation]],
    ['가구', [householdLabel(persona.household), profile.marital]],
    ['사는 곳', [profile.region]],
    [
      '고객 유형',
      [ageLabel(persona.ageGroup), `금융지식 ${literacyLabel(persona.financialLiteracy)}`],
    ],
    ['읽는 습관', [persona.readingBehavior]],
  ]
    .map(([label, parts]) => [
      label,
      parts.filter((part) => part && part !== '알 수 없음').join(' · '),
    ])
    .filter(([, value]) => value);
  return (
    <div className="persona-spotlight-detail-inner">
      <div className="persona-spotlight-detail-head">
        <p className="font-semibold">프로필</p>
        <p className="persona-spotlight-source">출처: {profiles.source}</p>
        <button type="button" className="persona-spotlight-close" onClick={onClose}>
          <span aria-hidden="true">✕</span>
          닫기
        </button>
      </div>
      <dl className="persona-spotlight-facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd title={value}>{value}</dd>
          </div>
        ))}
        <div>
          <dt>실험</dt>
          <dd>{done ? '풀이 완료' : '곧 풀어요'}</dd>
        </div>
      </dl>
      {stories.some(([, key]) => profile[key]) && (
        <div className="persona-spotlight-stories">
          {stories.map(([label, key]) =>
            profile[key] ? (
              <p key={key} title={profile[key]}>
                <strong>{label}</strong>
                {profile[key]}
              </p>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 실험 진행 중 페르소나 카드 (이슈 #149). 선택한 사람을 한 명씩 5초마다 바꿔 보여 주고,
 * 카드를 누르면 카드가 왼쪽으로 가고 오른쪽에 프로필·서술형 설정(NVIDIA Nemotron-Personas-Korea)이 나온다.
 * 풀이 완료(completedPersonaIds)는 서버가 알려 준다. 지금 처리 중인지는 저장되지 않아 '곧 풀어요'로 묶는다.
 */
export default function PersonaProgressBoard({ personaIds, completedPersonaIds }) {
  const catalog = useQuery({
    queryKey: ['persona-catalog'],
    queryFn: ({ signal }) => personaExperimentApi.listPersonas({ signal }),
    staleTime: Infinity,
    retry: 1,
  });
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const stageRef = useRef(null);
  const people = catalog.data ? spotlightOrder(catalog.data, personaIds) : [];
  const count = people.length;

  useEffect(() => {
    if (open || count < 2) return undefined;
    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % count),
      SPOTLIGHT_INTERVAL_MS,
    );
    return () => window.clearInterval(timer);
  }, [open, count]);

  if (!count) return null;
  const persona = people[index % count];
  const done = (completedPersonaIds ?? []).includes(persona.personaId);
  const { total, finished } = boardSummary(personaIds, completedPersonaIds);

  return (
    <section className="persona-spotlight" aria-label="실험에 참여한 페르소나">
      <div className="persona-spotlight-top">
        <p className="font-semibold">지금 내 설명서를 읽고 있는 고객</p>
        <p className="text-(color:--color-sub-text) tabular-nums">
          {finished} / {total}명 풀이 완료
        </p>
      </div>
      <div ref={stageRef} className="persona-spotlight-stage" data-open={open || undefined}>
        <button
          key={persona.personaId}
          type="button"
          className="persona-spotlight-card"
          aria-expanded={open}
          aria-label={`${persona.name} 프로필 ${open ? '닫기' : '열기'}`}
          onClick={(event) => {
            // 카드가 가운데에서 왼쪽 자리로 미끄러지도록 출발 거리를 잰다
            const stage = stageRef.current;
            if (!open && stage) {
              const slide = (stage.clientWidth - event.currentTarget.offsetWidth) / 2;
              stage.style.setProperty('--spotlight-slide', `${Math.max(0, slide)}px`);
            }
            setOpen((value) => !value);
          }}
        >
          <PersonaPortrait persona={persona} className="persona-spotlight-portrait" />
          <span className="persona-spotlight-name">{persona.name}</span>
          <span className="persona-spotlight-meta">
            {[Number.isInteger(persona.age) ? `${persona.age}세` : null, persona.occupation]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <span className="persona-spotlight-meta">
            {ageLabel(persona.ageGroup)} · 금융지식 {literacyLabel(persona.financialLiteracy)}
          </span>
          <span className="persona-spotlight-badge" data-done={done || undefined}>
            {done ? '풀이 완료' : '곧 풀어요'}
          </span>
        </button>
        <div className="persona-spotlight-detail" aria-hidden={!open}>
          {open && <PersonaDetail persona={persona} done={done} onClose={() => setOpen(false)} />}
        </div>
      </div>
      {/* 프로필이 열리면 안내 줄을 빼 한 화면에 들어오게 한다 */}
      {!open && (
        <p className="persona-spotlight-hint" aria-live="polite">
          카드를 누르면 프로필을 볼 수 있어요 · {(index % count) + 1} / {count}
        </p>
      )}
    </section>
  );
}
