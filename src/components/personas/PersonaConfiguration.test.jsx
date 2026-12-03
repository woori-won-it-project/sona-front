import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { mockPersonaCatalog } from '@/api/mocks/personaCatalog';
import { PersonaConfirmation, PersonaOptionsPanel } from './PersonaConfiguration';

describe('07 persona selection controls', () => {
  it('shows the 81 profile cards with real catalog counts and disables starting without selection', () => {
    const markup = renderToStaticMarkup(
      <PersonaOptionsPanel personas={mockPersonaCatalog} selected={new Set()} />,
    );
    expect(markup.match(/<details/g)).toHaveLength(3);
    expect(markup.match(/data-persona-id=/g)).toHaveLength(81);
    expect(markup).toMatch(/disabled="">실험 진행/);
    expect(markup).toContain('검색 결과 81명');
    expect(markup).not.toContain('개발 목업');
    expect(markup).toContain(mockPersonaCatalog[0].name);
    expect(new Set(mockPersonaCatalog.map(({ personaId }) => personaId)).size).toBe(81);
    expect(markup).not.toContain('예시 페르소나');
  });

  it.each([0, 1, 3])('displays the actual count and live name with %s profiles', (count) => {
    const personas = mockPersonaCatalog.slice(0, count).map((p) => ({ ...p, name: '한지민' }));
    const markup = renderToStaticMarkup(
      <PersonaOptionsPanel personas={personas} selected={new Set()} />,
    );
    expect(markup).toContain('검색 결과 ' + count + '명');
    expect(markup).toMatch(count ? /persona-button-wide">전체 선택/ : /disabled="">전체 선택/);
    expect(markup.match(/data-persona-id=/g) ?? []).toHaveLength(count);
    expect(markup).not.toContain('개발 목업');
    expect(markup).toContain(count ? '한지민' : '선택한 조건에 해당하는 페르소나가 없어요.');
  });

  it('shows the response estimate while requesting a run and disables confirmation controls', () => {
    const markup = renderToStaticMarkup(
      <PersonaConfirmation open count={3} questionCount={4} answers={{}} busy ready />,
    );
    expect(markup).toContain('12개');
    expect(markup).toMatch(/disabled="">실험 요청 중…/);
    expect(markup).toMatch(/disabled="">취소/);
  });

  it('switches the header action when the last visible profile is selected', () => {
    const personas = mockPersonaCatalog.slice(0, 2);
    const render = (count) =>
      renderToStaticMarkup(
        <PersonaOptionsPanel
          personas={personas}
          selected={new Set(personas.slice(0, count).map(({ personaId }) => personaId))}
        />,
      );
    expect(render(1)).toMatch(/persona-button-wide">전체 선택/);
    const markup = render(2);
    expect(markup.match(/>전체 해제</g)).toHaveLength(1);
    expect(markup).toMatch(/persona-catalog-header.*persona-button-wide">전체 해제/);
    expect(markup).not.toMatch(/persona-selection-footer.*>전체 해제</);
    expect(markup).not.toContain('>전체 선택</');
  });
});
