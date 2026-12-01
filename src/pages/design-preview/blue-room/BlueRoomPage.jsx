import { useState } from 'react';
import DesignPreviewPage from '../DesignPreviewPage';
import { ShowcaseGallery } from '../ShowcaseFeatures';
import './blueRoom.css';

const stories = [
  {
    title: (
      <>
        명확한 설명이
        <br />
        시작되는 곳.
      </>
    ),
    description: '보험의 문장을 살피고, 소비자의 이해를 확인합니다.',
    action: '새 문서로 검수 시작',
    view: 'documents',
    word: 'DOCUMENT',
    number: '01',
    caption: '한 문장에서 시작하는 더 나은 이해',
  },
  {
    title: (
      <>
        같은 문장,
        <br />
        다양한 시선.
      </>
    ),
    description: '나이와 금융 이해도가 다른 페르소나로 설명을 검증합니다.',
    action: '페르소나 실험 살펴보기',
    view: 'personas',
    word: 'PERSPECTIVE',
    number: '02',
    caption: '다양한 시선으로 발견하는 이해의 차이',
  },
  {
    title: (
      <>
        이해의 차이를,
        <br />
        변화의 근거로.
      </>
    ),
    description: '분석에서 개선, 재실험까지. 설명의 변화를 확인합니다.',
    action: '분석 리포트 살펴보기',
    view: 'report',
    word: 'INSIGHT',
    number: '03',
    caption: '검수의 결과를 다음 설명의 기준으로',
  },
];

export function BlueRoomGallery({ onOpen }) {
  const [index, setIndex] = useState(0);
  const story = stories[index];
  return (
    <>
      <section className="blue-room-hero" aria-label="Sona 검수 안내" aria-roledescription="캐러셀">
        <div className="blue-room-orbit" aria-hidden="true" />
        <div className="blue-room-story" aria-live="polite" aria-atomic="true">
          <p className="blue-room-eyebrow">SONA · A ROOM FOR UNDERSTANDING</p>
          <h1>{story.title}</h1>
          <p className="blue-room-description">{story.description}</p>
          <button className="blue-room-cta" onClick={() => onOpen(story.view)}>
            {story.action}
            <span aria-hidden="true">↗</span>
          </button>
        </div>
        <div className={`blue-room-scene scene-${index}`} aria-hidden="true">
          <div className="blue-room-halo" />
          <div className="blue-room-plinth" />
          <div className="blue-room-sheet sheet-back">
            <span>SONA REVIEW</span>
            <i />
            <i />
            <i />
          </div>
          <div className="blue-room-sheet sheet-front">
            <span>sona.</span>
            <small>{story.word}</small>
            <b>{story.number}</b>
            <i />
            <i />
            <i />
            <em>설명과 이해 사이.</em>
          </div>
          <div className="blue-room-seal">✓</div>
          <div className="blue-room-float">
            {index === 0 ? '약관 · 설명서' : index === 1 ? '소비자의 시선' : '개선 · 재실험'}
            <span>↗</span>
          </div>
        </div>
        <div className="blue-room-hero-bottom">
          <span>{story.caption}</span>
          <div className="blue-room-pagination">
            <button aria-label="이전 안내" onClick={() => setIndex((index + 2) % 3)}>
              ←
            </button>
            <span>
              <b>0{index + 1}</b> / 03
            </span>
            <button aria-label="다음 안내" onClick={() => setIndex((index + 1) % 3)}>
              →
            </button>
          </div>
        </div>
        <div className="blue-room-track" aria-hidden="true">
          <i style={{ width: `${((index + 1) / 3) * 100}%` }} />
        </div>
      </section>
      <div className="blue-room-intro">
        <span>FROM WORDS TO UNDERSTANDING</span>
        <h2>
          좋은 설명을 만드는,
          <br />
          <strong>하나로 이어진 검수.</strong>
        </h2>
        <p>문서 등록부터 최종 비교까지, 필요한 단계에서 시작하세요.</p>
      </div>
      <ShowcaseGallery onOpen={onOpen} />
    </>
  );
}

export default function BlueRoomPage() {
  return <DesignPreviewPage theme="blue-room" Gallery={BlueRoomGallery} />;
}
