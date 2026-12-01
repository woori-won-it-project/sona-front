import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import DesignPreviewPage from '../DesignPreviewPage';
import WalkPeople from '../walk-card/WalkPeople';
import { panelExample } from '../walk-card/panelExample';
import { startLetterScene } from './letterScene';
import './nodeWeb.css';

const actions = [
  ['documents', '문서 등록', '보험약관과 상품설명서를 준비합니다.'],
  ['questions', '검증 질문', '오해가 생길 수 있는 질문을 선택합니다.'],
  ['approval', '기준답안 승인', '근거를 확인하고 판단의 기준을 확정합니다.'],
  ['personas', '페르소나 실험', '서로 다른 소비자의 시선으로 읽습니다.'],
  ['report', '분석 리포트', '문항과 고객 유형별 이해의 차이를 확인합니다.'],
  ['revision', '설명문 개선', '발견한 오해를 더 명확한 표현으로 바꿉니다.'],
  ['upload', '수정 문서 등록', '개선한 상품설명서를 등록합니다.'],
  ['rerun', '동일 조건 재실험', '최초 실험과 같은 조건으로 확인합니다.'],
  ['retest', '재실험 리포트', '새 문서의 응답을 확인합니다.'],
  ['comparison', '결과 비교', '최초 버전과 개선 버전을 나란히 봅니다.'],
  ['final', '최종 보고서', '검수 결과를 확인하고 기록합니다.'],
];

export function NodeHome({ onOpen }) {
  const canvas = useRef(null),
    paused = useRef(false),
    menu = useRef(null),
    opener = useRef(null);
  const [isPaused, setPaused] = useState(false),
    [ready, setReady] = useState(false),
    [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => startLetterScene(canvas.current, { paused, onReady: () => setReady(true) }), []);
  useEffect(() => {
    if (menuOpen) menu.current.showModal();
    else if (menu.current.open) menu.current.close();
  }, [menuOpen]);
  function open(view) {
    setMenuOpen(false);
    onOpen(view);
  }
  return (
    <div className={`node-landing ${isPaused ? 'motion-paused' : ''}`}>
      <header className="node-header">
        <button
          className="node-logo"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="SONA 맨 위로"
        >
          SONA
          <i />
        </button>
        <button
          ref={opener}
          className={`node-menu-toggle ${menuOpen ? 'open' : ''}`}
          aria-label="전체 메뉴 열기"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
        >
          <span />
          <span />
        </button>
      </header>
      <section className={`node-visual ${ready ? 'scene-ready' : ''}`} aria-labelledby="node-title">
        <div className="node-atmosphere" aria-hidden="true" />
        <div className="node-outline node-outline-top" aria-hidden="true">
          SONA
        </div>
        <div className="node-outline node-outline-bottom" aria-hidden="true">
          SONA
        </div>
        <h1 id="node-title" className="node-giant">
          SONA
        </h1>
        <div className="node-letter-shadow" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="node-type-fallback" aria-hidden="true">
          {[...'SONA'].map((c, i) => (
            <span key={i}>{c}</span>
          ))}
        </div>
        <canvas ref={canvas} className="node-canvas" aria-hidden="true" />
        <div className="node-visual-bottom">
          <a className="node-scroll" href="#node-workspace">
            <span />
            SCROLL DOWN
          </a>
          <button
            className="node-motion"
            aria-pressed={isPaused}
            onClick={() => {
              paused.current = !paused.current;
              setPaused(paused.current);
            }}
          >
            {isPaused ? '움직임 재생' : '움직임 멈춤'}
          </button>
          <button className="node-primary" onClick={() => open('documents')}>
            검수 시작하기
          </button>
        </div>
      </section>
      <section id="node-workspace" className="node-workspace">
        <div className="node-introduction">
          <p className="node-overline">SONA WORKSPACE</p>
          <h2>
            설명과 이해 사이의
            <br />
            <span>차이를 발견합니다.</span>
          </h2>
          <div>
            <p>
              문서의 문장을 살피고, 가상 고객의 시선으로 검증합니다.
              <br />
              분석부터 개선과 재실험까지 하나의 흐름으로 이어집니다.
            </p>
            <button className="node-primary" onClick={() => open('report')}>
              81명 분석 리포트 보기
            </button>
            {import.meta.env.DEV && (
              <Link className="node-source-link" to="/reviews/201/experiments/1/report?mock=1">
                와이어프레임 리포트 열기
              </Link>
            )}
          </div>
        </div>
      </section>
      <section className="node-readers">
        <div className="node-readers-heading">
          <p className="node-overline">DIFFERENT PEOPLE. DIFFERENT UNDERSTANDING.</p>
          <h2>같은 문장, 81개의 시선.</h2>
          <p>캐릭터를 선택하면 각 페르소나의 프로필과 실제 목업 응답을 확인할 수 있습니다.</p>
        </div>
        <WalkPeople
          people={panelExample({}).people}
          experiment={panelExample({}).result}
          heading="참여 페르소나"
        />
      </section>
      <section className="node-final-cta">
        <h2>SONA</h2>
        <button onClick={() => open('documents')}>새 검수 시작하기</button>
        <button onClick={() => open('final')}>최종 보고서 살펴보기</button>
      </section>
      <dialog
        ref={menu}
        className="node-menu"
        aria-labelledby="node-menu-title"
        onCancel={() => setMenuOpen(false)}
        onClose={() => {
          setMenuOpen(false);
          opener.current?.focus();
        }}
      >
        <div className="node-menu-heading">
          <h2 id="node-menu-title">SONA</h2>
          <button onClick={() => setMenuOpen(false)}>메뉴 닫기</button>
        </div>
        <nav aria-label="검수 화면 메뉴">
          {actions.map(([view, title]) => (
            <button key={view} onClick={() => open(view)}>
              {title}
            </button>
          ))}
        </nav>
        <p>보험 문서 검수 · 페르소나 실험 · 분석 리포트</p>
      </dialog>
    </div>
  );
}

export default function NodeWebPage() {
  return (
    <DesignPreviewPage
      theme="node-studio"
      Gallery={NodeHome}
      startAtHome
      People={WalkPeople}
      sampleFactory={panelExample}
    />
  );
}
