import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import PersonaProgressBoard from './PersonaProgressBoard';

const catalog = [
  { personaId: 1, name: '석주연', age: 27, ageGroup: 'TWENTIES', financialLiteracy: 'HIGH' },
  { personaId: 2, name: '김소례', age: 48, ageGroup: 'FORTIES', financialLiteracy: 'HIGH' },
  { personaId: 3, name: '김명일', age: 67, ageGroup: 'SIXTIES', financialLiteracy: 'LOW' },
];

function render(props) {
  const client = new QueryClient();
  client.setQueryData(['persona-catalog'], catalog);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <PersonaProgressBoard {...props} />
    </QueryClientProvider>,
  );
}

describe('07 실험 진행 중 페르소나 카드 (이슈 #149)', () => {
  it('한 번에 한 명만 카드로 보여 주고 프로필은 닫혀 있다', () => {
    const markup = render({ personaIds: [3, 1, 2], completedPersonaIds: [2] });
    expect(markup).toContain('1 / 3명 풀이 완료');
    expect(markup.match(/class="persona-spotlight-card"/g)).toHaveLength(1);
    expect(markup).toContain('석주연'); // ID 순 첫 번째
    expect(markup).not.toContain('김명일');
    expect(markup).toContain('곧 풀어요');
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).toContain('1 / 3');
    expect(markup).not.toContain('persona-spotlight-facts');
  });

  it('서버가 페르소나 목록을 주지 않으면 아무것도 그리지 않는다', () => {
    expect(render({ personaIds: [], completedPersonaIds: [] })).toBe('');
  });
});
