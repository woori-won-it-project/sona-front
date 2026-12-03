import { useState } from 'react';
import Crowd from './Crowd';
import { Link } from 'react-router';
import Portrait from '@/components/reports/walk-report/Portrait';
import { PortraitContext } from '@/components/reports/walk-report/portraitContext';
import './uxCrunch.css';

const report = import.meta.env.DEV ? '/reviews/201/experiments/1/report?mock=1' : '/login';
const people = ['20대', '40대', '60대 이상'].flatMap((age) =>
  ['여', '남'].flatMap((gender) =>
    ['낮음', '중간', '높음'].map((level) => ({
      reviewPersonaId: `${age}-${gender}-${level}`,
      age,
      gender,
      level,
    })),
  ),
);
const steps = [
  [
    '문서를 준비하고',
    '보험약관과 상품설명서를 등록하면, 분쟁 사례에 비추어 검증할 질문을 확인합니다.',
    '/documents?mock=1',
  ],
  [
    '소비자의 시선으로',
    '연령, 성별, 금융 이해도가 다른 페르소나가 같은 문서를 읽고 질문에 답합니다.',
    '/personas/201?mock=1',
  ],
  [
    '오해를 발견합니다.',
    '문항별 응답과 판단 근거를 살펴보고, 설명문을 개선한 뒤 다시 검증합니다.',
    '/reviews/201/experiments/1/report?mock=1',
  ],
];

function SolidLogo() {
  return (
    <div className="crunch-scene-logo" aria-hidden="true">
      <span>
        <svg viewBox="0 0 320 240" fill="none" focusable="false">
          <defs>
            <linearGradient
              id="sona-solid-side"
              x1="80"
              y1="100"
              x2="235"
              y2="180"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#004c80" />
              <stop offset="0.28" stopColor="#0083ca" />
              <stop offset="0.52" stopColor="#20c4f4" />
              <stop offset="0.72" stopColor="#0067ac" />
              <stop offset="1" stopColor="#004c80" />
            </linearGradient>
            <linearGradient
              id="sona-solid-top"
              x1="100"
              y1="55"
              x2="220"
              y2="145"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#263e56" />
              <stop offset="0.55" stopColor="#172b4d" />
              <stop offset="1" stopColor="#101c2d" />
            </linearGradient>
            <g id="sona-solid-mark" transform="matrix(2.55 -0.22 1.12 1.55 28 39)">
              <g transform="rotate(-20 36 40)">
                <rect x="4" y="29" width="12" height="30" rx="6" />
                <rect x="21" y="19" width="12" height="46" rx="6" />
                <rect x="38" y="13" width="12" height="57" rx="6" />
                <rect x="55" y="24" width="12" height="37" rx="6" />
              </g>
            </g>
          </defs>
          <g className="crunch-logo-body">
            {Array.from({ length: 36 }, (_, layer) => (
              <use
                key={layer}
                href="#sona-solid-mark"
                transform={'translate(0 ' + (36 - layer) + ')'}
                fill="url(#sona-solid-side)"
              />
            ))}
            <use
              href="#sona-solid-mark"
              fill="url(#sona-solid-top)"
              stroke="#94dcf0"
              strokeOpacity="0.35"
              strokeWidth="0.45"
            />
          </g>
        </svg>
      </span>
    </div>
  );
}

export default function UxCrunchPage() {
  const [paused, setPaused] = useState(false);
  const [selected, setSelected] = useState(1);
  return (
    <div className={`crunch-page ${paused ? 'crunch-paused' : ''}`}>
      <a className="crunch-skip" href="#crunch-content">
        본문으로 이동
      </a>
      <header className="crunch-header">
        <a href="#" className="crunch-brand" aria-label="SONA 처음으로">
          S<span>•</span>
        </a>
        <nav aria-label="서비스 소개">
          <a href="#idea">서비스 소개</a>
          <a href="#process">검수 과정</a>
          <a href="#people">페르소나</a>
          <a href="#report">리포트</a>
        </nav>
        <Link className="crunch-start" to={report}>
          검수 시작하기
        </Link>
      </header>
      <main id="crunch-content">
        <section className="crunch-hero" aria-labelledby="crunch-title">
          <div className="crunch-hero-copy">
            <p className="crunch-eyebrow">SONA · INSURANCE UNDERSTANDING</p>
            <h1 id="crunch-title">
              설명과 이해가 <em>만나는 곳.</em>
            </h1>
            <p className="crunch-intro">
              같은 문서, 서로 다른 이해.
              <br />
              다양한 소비자의 시선으로 보험 문서 속 오해를 발견합니다.
            </p>
            <Link className="crunch-hero-cta" to={report}>
              검수 시작하기 <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <div className="crunch-scene">
            <Crowd paused={paused} />
            <SolidLogo />
            <div className="crunch-scene-caption">서로 다른 시선이 모여, 더 명확한 설명으로.</div>
          </div>
          <button
            className="crunch-motion"
            onClick={() => setPaused(!paused)}
            aria-pressed={paused}
          >
            {paused ? '모션 재생' : '모션 멈춤'}
          </button>
        </section>
        <section id="idea" className="crunch-idea">
          <p className="crunch-eyebrow">THE IDEA</p>
          <h2>
            잘 쓴 설명도,
            <br />
            다르게 읽힐 수 있으니까.
          </h2>
          <p>
            SONA는 보험약관과 상품설명서를 분쟁 사례와 대조하고,
            <br className="hidden md:block" /> AI 페르소나 실험으로 소비자의 오해 가능성을
            살펴봅니다.
          </p>
        </section>
        <section id="process" className="crunch-process">
          <div className="crunch-section-heading">
            <p className="crunch-eyebrow">HOW IT WORKS</p>
            <h2>더 명확한 설명을 만드는 과정.</h2>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {steps.map(([title, text, path], i) => (
              <Link className="crunch-step" key={title} to={import.meta.env.DEV ? path : '/login'}>
                <span className="crunch-step-icon" aria-hidden="true">
                  {['≋', '✳', '◉'][i]}
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
                <span className="crunch-step-link">
                  {['문서 등록', '페르소나 설정', '분석 리포트'][i]} 살펴보기 ↗
                </span>
              </Link>
            ))}
          </div>
        </section>
        <section id="people" className="crunch-people">
          <div className="crunch-section-heading">
            <p className="crunch-eyebrow">DIFFERENT PEOPLE. DIFFERENT PERSPECTIVES.</p>
            <h2>당신의 문서를 읽을 사람들.</h2>
            <p>연령도, 경험도, 금융 이해도도 다른 소비자의 시선.</p>
          </div>
          <PortraitContext value={people}>
            <div className="crunch-persona-strip">
              {people.map((p, i) => (
                <button
                  key={p.reviewPersonaId}
                  onClick={() => setSelected(i)}
                  aria-pressed={selected === i}
                  className="crunch-persona"
                >
                  <Portrait persona={p} size={142} />
                  <strong>
                    {p.age} {p.gender}
                  </strong>
                  <span>금융 이해도 {p.level}</span>
                </button>
              ))}
            </div>
            <div className="crunch-persona-selected" aria-live="polite">
              <Portrait persona={people[selected]} size={92} />
              <div>
                <h3>
                  {people[selected].age} · {people[selected].gender} · 금융 이해도{' '}
                  {people[selected].level}
                </h3>
                <p>같은 질문에 어떻게 답했는지, 응답과 판단 근거를 확인해 보세요.</p>
              </div>
              <Link
                to={
                  import.meta.env.DEV
                    ? `${report.replace('?mock=1', '')}/personas?mock=1`
                    : '/login'
                }
              >
                페르소나 응답 보기 ↗
              </Link>
            </div>
          </PortraitContext>
        </section>
        <section id="report" className="crunch-report">
          <p className="crunch-eyebrow">FROM INSIGHT TO CLARITY</p>
          <h2>
            오해의 발견에서,
            <br />
            <em>설명의 개선까지.</em>
          </h2>
          <p>
            문항별 분석, 페르소나 응답, 설명문 개선과 재실험.
            <br />
            검수의 다음 단계로 이어집니다.
          </p>
          <Link to={report}>검수 시작하기 ↗</Link>
          <span>개발 환경에서는 가상 데이터 리포트로 연결됩니다.</span>
        </section>
      </main>
      <footer className="crunch-footer">
        <a href="#">
          SONA<span>•</span>
        </a>
        <p>더 명확한 설명. 더 나은 이해.</p>
        <small>AI 실험은 실제 소비자 조사나 법적 판단을 대체하지 않습니다.</small>
      </footer>
    </div>
  );
}
