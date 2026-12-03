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

describe('07 실험 진행 표 화면 (이슈 #149)', () => {
  it('선택한 사람을 칸에 동그라미로 놓고 풀이를 마친 사람은 채운다', () => {
    const markup = render({ personaIds: [1, 2, 3], completedPersonaIds: [2] });
    expect(markup).toContain('1 / 3명 풀이 완료');
    expect(markup.match(/class="persona-board-dot"/g)).toHaveLength(5); // 동그라미 3 + 범례 2
    expect(markup).toContain('aria-label="김소례 풀이 완료 · 카드 열기"');
    expect(markup).toContain('aria-label="석주연 아직 · 카드 열기"');
    expect(markup).toContain('선택 안 함');
  });

  it('서버가 페르소나 목록을 주지 않으면 아무것도 그리지 않는다', () => {
    expect(render({ personaIds: [], completedPersonaIds: [] })).toBe('');
  });
});
