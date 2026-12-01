import { useState } from 'react';
import Portrait from '@/components/reports/walk-report/Portrait';
import { PortraitContext } from '@/components/reports/walk-report/portraitContext';
import { aggregateRows, makePersonas, personaOptions } from '../showcaseModel';

export default function WalkPeople({ people, experiment, heading = '한 사람씩, 더 가까이.' }) {
  const [selected, setSelected] = useState(null);
  const [text, setText] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [literacy, setLiteracy] = useState('');
  const mapped = (
    people.some((p) => /^\d+$/.test(p.id)) ? people : makePersonas(personaOptions)
  ).map((p) => ({ ...p, reviewPersonaId: p.id }));
  const person = people.find((p) => p.id === selected);
  const rows = experiment?.rows.filter((r) => r.personaId === selected) ?? [];
  const stats = aggregateRows(rows);
  const filtered = people.filter(
    (p) =>
      (!text || p.name.includes(text)) &&
      (!age || p.age === age) &&
      (!gender || p.gender === gender) &&
      (!literacy || p.literacy === literacy),
  );
  return (
    <PortraitContext value={mapped}>
      <section className="walk-people-panel">
        <div className="studio-section-title">
          <div>
            <p className="walk-eyebrow">MEET YOUR READERS</p>
            <h2>{heading}</h2>
          </div>
          <span aria-live="polite">
            {filtered.length} / {people.length}명
          </span>
        </div>
        {people.length > 3 && (
          <div className="walk-people-filters">
            <label>
              페르소나 검색
              <input
                type="search"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="이름·특성 검색"
              />
            </label>
            {[
              [age, setAge, '나이', 'age'],
              [gender, setGender, '성별', 'gender'],
              [literacy, setLiteracy, '금융 이해도', 'literacy'],
            ].map(([value, setter, label, key]) => (
              <label key={key}>
                {label}
                <select value={value} onChange={(e) => setter(e.target.value)}>
                  <option value="">전체</option>
                  {[...new Set(people.map((p) => p[key]))].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ))}
            <button
              className="studio-text-button"
              onClick={() => {
                setText('');
                setAge('');
                setGender('');
                setLiteracy('');
              }}
            >
              필터 초기화
            </button>
          </div>
        )}
        <div className="walk-person-grid">
          {filtered.map((p) => (
            <button
              key={p.id}
              className="walk-person-tile"
              aria-expanded={selected === p.id}
              onClick={() => setSelected(selected === p.id ? null : p.id)}
            >
              <Portrait persona={{ reviewPersonaId: p.id }} size={144} />
              <strong>{p.name}</strong>
              <span>
                {p.age} · {p.gender} · 금융 이해도 {p.literacy}
              </span>
              <span className="walk-person-link">
                {selected === p.id ? '프로필 닫기' : '프로필과 응답 보기'}
              </span>
            </button>
          ))}
        </div>
        {!filtered.length && (
          <p role="status" className="studio-empty">
            조건에 맞는 페르소나가 없어요. 필터를 변경해 주세요.
          </p>
        )}
        {person && (
          <section className="walk-person-detail" aria-label={`${person.name} 상세`}>
            <div className="walk-detail-heading">
              <Portrait persona={{ reviewPersonaId: person.id }} size={176} />
              <div>
                <p className="walk-eyebrow">PERSONA PROFILE</p>
                <h3>{person.name}</h3>
                <p>
                  {person.age} · {person.gender} · 금융 이해도 {person.literacy}
                </p>
                {person.occupation && (
                  <p>
                    {person.occupation} · {person.household}
                  </p>
                )}
                {person.memo && <p className="whitespace-pre-line">읽기 메모: {person.memo}</p>}
                <p>
                  {experiment
                    ? `총 ${stats.total}응답 · 정답 ${stats.correct} · 오답 ${stats.incorrect} · 판단 불가 ${stats.uncertain}`
                    : '아직 실험 전입니다. 승인한 문항으로 실험하면 개별 응답을 확인할 수 있어요.'}
                </p>
              </div>
              <button className="studio-text-button" onClick={() => setSelected(null)}>
                상세 닫기
              </button>
            </div>
            {rows.map((row) => {
              const q = experiment.questions.find((item) => item.id === row.questionId);
              return (
                <article key={row.id}>
                  <h4>{q?.title}</h4>
                  <p>
                    기준답안: {q?.answer === 'YES' ? '예' : '아니요'} · 응답:{' '}
                    {row.answer === 'YES' ? '예' : row.answer === 'NO' ? '아니요' : row.answer}
                  </p>
                  <p>응답 이유: {row.reason}</p>
                  <p>채점 근거: {row.gradingReason}</p>
                </article>
              );
            })}
          </section>
        )}
        <p className="showcase-small-note">
          캐릭터는 가상 고객을 구분하는 일러스트입니다. AI 실험은 실제 소비자 조사나 법적 판단을
          대체하지 않습니다.
        </p>
      </section>
    </PortraitContext>
  );
}
