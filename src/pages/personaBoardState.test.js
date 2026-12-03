import { describe, expect, it } from 'vitest';
import { boardSummary, buildPersonaBoard } from './personaBoardState';

const catalog = [
  { personaId: 3, name: '박', ageGroup: 'TWENTIES', financialLiteracy: 'HIGH' },
  { personaId: 1, name: '석', ageGroup: 'TWENTIES', financialLiteracy: 'HIGH' },
  { personaId: 2, name: '김', ageGroup: 'SIXTIES', financialLiteracy: 'LOW' },
  { personaId: 9, name: '옛 카탈로그', ageGroup: null, financialLiteracy: 'LOW' },
];

describe('07 실험 진행 표', () => {
  it('선택한 페르소나를 실제 나이대 × 금융지식 칸에 ID 순으로 놓고 완료 여부를 붙인다', () => {
    const cells = buildPersonaBoard(catalog, [3, 1, 2], [3]);
    expect(cells['TWENTIES-HIGH'].map((c) => [c.persona.personaId, c.done])).toEqual([
      [1, false],
      [3, true],
    ]);
    expect(cells['SIXTIES-LOW'].map((c) => c.persona.name)).toEqual(['김']);
    expect(cells['FORTIES-MEDIUM']).toBeUndefined();
  });

  it('목록에 없거나 칸을 알 수 없는 페르소나는 넣지 않는다', () => {
    const cells = buildPersonaBoard(catalog, [9, 404], []);
    expect(Object.keys(cells)).toEqual([]);
  });

  it('선택한 사람 중 풀이를 마친 사람 수를 센다', () => {
    expect(boardSummary([1, 2, 3], [3, 3, 99])).toEqual({ total: 3, finished: 1 });
  });
});
