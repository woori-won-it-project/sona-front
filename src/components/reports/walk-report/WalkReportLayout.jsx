import { useState } from 'react';
import { Link } from 'react-router';
import Portrait from './Portrait';
import { PortraitContext } from './portraitContext';
import './walkReport.css';

export default function WalkReportLayout({ children, homePath, report, paths }) {
  const [paused, setPaused] = useState(false);
  const people = report?.personas ?? [];
  return (
    <PortraitContext value={people}>
      <div className="walk-report" style={{ '--r': '1px', '--review-pixel': '1px' }}>
        <a href="#walk-analysis" className="walk-skip">
          분석 내용으로 이동
        </a>
        <header className="walk-header">
          <Link to={paths.view('')} className="walk-logo">
            sona<span>소비자를 이해하는 검수</span>
          </Link>
          <nav aria-label="페이지 메뉴">
            <a href="#walk-people">참여 페르소나</a>
            <a href="#walk-analysis">분석 살펴보기</a>
            <Link to={homePath}>검수 홈</Link>
          </nav>
        </header>
        <section className="walk-hero">
          <div className="walk-kicker">SAME WORDS. DIFFERENT MINDS.</div>
          <h1>
            같은 문장,
            <br />
            서로 다른 <em>이해.</em>
          </h1>
          <div className="walk-intro">
            <p>
              설명서를 읽은 가상 고객의 시선으로
              <br />
              오해가 시작되는 지점을 살펴보세요.
            </p>
            <a href="#walk-analysis" className="walk-cta">
              분석 리포트 살펴보기
            </a>
          </div>
          <div className="walk-word" aria-hidden="true">
            HELLO, PERSONA.
          </div>
        </section>
        <section id="walk-people" className="walk-people" aria-label="참여 페르소나">
          <div className="walk-section-head">
            <div>
              <p className="walk-kicker">MEET YOUR READERS</p>
              <h2>한 사람씩, 더 가까이.</h2>
              <p>캐릭터를 선택해 프로필, 읽기 메모와 문항별 답변을 확인하세요.</p>
            </div>
            <button type="button" aria-pressed={paused} onClick={() => setPaused(!paused)}>
              {paused ? '움직임 재생' : '움직임 멈춤'}
            </button>
          </div>
          <div className={`walk-cast ${paused ? 'is-paused' : ''}`}>
            {people.map((p, index) => (
              <Link
                key={p.reviewPersonaId}
                to={paths.persona(p.reviewPersonaId)}
                className="walk-person"
                style={{ '--delay': `${index * -0.35}s` }}
              >
                <Portrait persona={p} size={138} />
                <strong>{p.name}</strong>
                <span>
                  {[p.age != null && `${p.age}세`, p.occupation].filter(Boolean).join(' · ')}
                </span>
                <span className="walk-score">{p.score}점 · 응답 확인</span>
              </Link>
            ))}
            {!people.length && (
              <p role="status">리포트의 참여 페르소나를 불러오면 여기에 표시합니다.</p>
            )}
          </div>
          <p className="walk-disclaimer">
            캐릭터는 가상 고객을 구분하기 위한 일러스트입니다. AI 실험은 실제 소비자 조사나 법적
            판단을 대체하지 않습니다.
          </p>
        </section>
        <main id="walk-analysis" className="walk-analysis" tabIndex={-1}>
          {children}
        </main>
        <footer className="walk-footer">
          <b>sona</b>
          <span>더 명확한 설명, 더 나은 이해.</span>
          <a href="#">맨 위로</a>
        </footer>
      </div>
    </PortraitContext>
  );
}
