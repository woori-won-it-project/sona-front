import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import NodeWebPage from './NodeWebPage';
import { startLetterScene } from './letterScene';

afterEach(() => vi.unstubAllGlobals());
describe('NODEWEB 참고 SONA 시안', () => {
  it('첫 화면에 SONA·3D 캔버스·메뉴·작업 버튼·81명 페르소나를 표시한다', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <NodeWebPage />
      </MemoryRouter>,
    );
    expect(html).toContain('id="node-title"');
    expect(html).toContain('class="node-canvas"');
    expect(html).toContain('81명 분석 리포트 보기');
    expect(html).toContain('전체 메뉴 열기');
    expect(html).toContain('프로필과 응답 보기');
    expect(html).not.toContain('node-action-grid');
    expect(html).toContain('node-atmosphere');
    expect(html).not.toContain('HELLO, SONA.');
    expect(html).not.toContain('nodeweb.co.kr@gmail.com');
  });
  it.each([
    'documents',
    'questions',
    'approval',
    'personas',
    'report',
    'revision',
    'upload',
    'rerun',
    'retest',
    'comparison',
    'final',
  ])('%s 작업 화면이 새 테마에서 열린다', (view) => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={[`/?view=${view}&review=driver`]}>
        <NodeWebPage />
      </MemoryRouter>,
    );
    expect(html).toContain('node-studio');
    expect(html).toContain('id="studio-main"');
    expect(html).not.toContain('NaN');
  });
  it('WebGL 미지원 시 오류 없이 타이포그래피 대체 화면을 유지한다', () => {
    const ready = vi.fn();
    const cleanup = startLetterScene(
      { getContext: () => null },
      { paused: { current: false }, onReady: ready },
    );
    expect(ready).not.toHaveBeenCalled();
    expect(() => cleanup()).not.toThrow();
  });
});
