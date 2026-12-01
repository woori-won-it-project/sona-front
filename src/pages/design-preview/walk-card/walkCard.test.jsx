import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { readFileSync } from 'node:fs';
import WalkCardPage from './WalkCardPage';
import atlas from '@/assets/walk-report/portraitCrops.json';

describe('WALK CARD 전체 검수 흐름', () => {
  it.each([
    ['home', '설명의 끝에,'],
    ['documents', '예시 문서로 체험'],
    ['analysis', '문서 등록하기'],
    ['questions', '질문'],
    ['approval', '승인'],
    ['personas', '이번 실험에 참여할 페르소나'],
    ['report', '전체 응답 분석'],
    ['revision', '생성'],
    ['upload', '수정한 상품설명서를 등록'],
    ['rerun', '동일 조건으로 재실험'],
    ['retest', '전체 응답 분석'],
    ['comparison', '오답·판단 불가 비율,'],
    ['final', '가상 보고서 내려받기'],
  ])('%s 화면이 홈부터 같은 디자인과 검수 맥락으로 열린다', (view, expected) => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={[`/design-preview/walk-card?view=${view}&review=driver`]}>
        <WalkCardPage />
      </MemoryRouter>,
    );
    expect(html).toContain('walk-card-studio');
    expect(html).toContain('id="studio-main"');
    expect(html).toContain(expected);
    expect(html).not.toContain('NaN');
  });
  it('81개 캐릭터의 실제 영역이 이미지 안에 있고 투명 PNG를 사용한다', () => {
    expect(atlas.crops).toHaveLength(81);
    for (const c of atlas.crops) {
      expect(c.width).toBeGreaterThan(0);
      expect(c.height).toBeGreaterThan(0);
      expect(c.x + c.width).toBeLessThanOrEqual(atlas.width);
      expect(c.y + c.height).toBeLessThanOrEqual(atlas.height);
    }
    const png = readFileSync(
      new URL('../../../assets/walk-report/personas-transparent.png', import.meta.url),
    );
    expect(png[25]).toBe(6); // PNG RGBA, including a real alpha channel.
  });
});
