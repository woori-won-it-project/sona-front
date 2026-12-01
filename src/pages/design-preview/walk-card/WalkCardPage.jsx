import { useState } from 'react';
import DesignPreviewPage from '../DesignPreviewPage';
import { makePersonas, defaultConditions } from '../showcaseModel';
import WalkPeople from './WalkPeople';
import { panelExample } from './panelExample';
import './walkCard.css';

const steps = [
  ['documents', '문서 등록', '약관과 상품설명서 준비'],
  ['analysis', '문서 분석', '사례와 문구의 맥락 확인'],
  ['questions', '질문 선택', '소비자가 궁금해할 질문'],
  ['approval', '기준답안 승인', '근거를 확인하고 답안 확정'],
  ['personas', '페르소나 실험', '다양한 시선으로 읽기'],
  ['report', '분석 리포트', '문항·유형·개별 응답 분석'],
  ['revision', '설명문 개선', '오해가 생긴 표현 다듬기'],
  ['upload', '수정 문서 등록', '새 상품설명서 준비'],
  ['rerun', '재실험', '처음과 같은 조건으로 확인'],
  ['retest', '재실험 리포트', '새 버전의 결과 살펴보기'],
  ['comparison', '버전 비교', '이전과 이후의 차이 확인'],
  ['final', '최종 보고서', '검수 결과 기록과 내려받기'],
];

export function WalkHomeGallery({ onOpen }) {
  const [paused, setPaused] = useState(false);
  return (
    <>
      <section className="walk-home-hero">
        <p className="walk-eyebrow">WORDS TO UNDERSTANDING</p>
        <h1>
          설명의 끝에,
          <br />
          이해가 <em>남도록.</em>
        </h1>
        <div className="walk-home-intro">
          <p>
            문장을 읽는 다양한 시선.
            <br />
            문서 검수부터 개선의 확인까지, 한 걸음씩.
          </p>
          <button className="studio-button" onClick={() => onOpen('documents')}>
            새 검수 시작하기
          </button>
        </div>
        <div className="walk-home-word" aria-hidden="true">
          HELLO, SONA.
        </div>
        <div className={`walk-home-readers ${paused ? 'paused' : ''}`}>
          <WalkPeople
            people={makePersonas(defaultConditions)}
            heading="같은 설명을 읽는, 서로 다른 사람들."
          />
          <button
            className="studio-text-button"
            aria-pressed={paused}
            onClick={() => setPaused(!paused)}
          >
            {paused ? '캐릭터 움직임 재생' : '캐릭터 움직임 멈춤'}
          </button>
        </div>
      </section>
      <section className="walk-flow" aria-label="전체 검수 순서">
        <div className="studio-section-title">
          <div>
            <p className="walk-eyebrow">YOUR REVIEW, STEP BY STEP</p>
            <h2>처음부터 끝까지, 하나의 흐름.</h2>
          </div>
          <p>
            새 검수는 문서 등록부터 진행합니다.
            <br />
            아래 단계는 예시 검수로 미리 살펴볼 수 있어요.
          </p>
        </div>
        <ol>
          {steps.map(([view, title, text], i) => (
            <li key={view}>
              <button onClick={() => onOpen(view)}>
                <span className="walk-step-no">{String(i + 1).padStart(2, '0')}</span>
                <strong>{title}</strong>
                <span>{text}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

export default function WalkCardPage() {
  return (
    <DesignPreviewPage
      theme="walk-card-studio"
      Gallery={WalkHomeGallery}
      startAtHome
      People={WalkPeople}
      sampleFactory={panelExample}
    />
  );
}
