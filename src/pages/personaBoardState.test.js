import { describe, expect, it } from 'vitest';
import { boardSummary, spotlightOrder } from './personaBoardState';

const catalog = [
  { personaId: 3, name: '박' },
  { personaId: 1, name: '석' },
  { personaId: 2, name: '김' },
];

describe('07 실험 진행 중 페르소나 카드', () => {
  it('이 실험의 페르소나를 ID 순으로 돌려 보고 목록에 없는 ID 는 뺀다', () => {
    expect(spotlightOrder(catalog, [3, 1, 404, 3]).map((p) => p.name)).toEqual(['석', '박']);
    expect(spotlightOrder(catalog, [])).toEqual([]);
  });

  it('선택한 사람 중 풀이를 마친 사람 수를 센다', () => {
    expect(boardSummary([1, 2, 3], [3, 3, 99])).toEqual({ total: 3, finished: 1 });
  });
});
