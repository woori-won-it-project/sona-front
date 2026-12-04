import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import SegmentsView from './SegmentsView';

describe('평균 정답률 히트맵', () => {
  it.each([
    [0, '#e7eaec'],
    [19.9, '#e7eaec'],
    [20, '#f4bbb3'],
    [49.9, '#f4bbb3'],
    [50, '#f7e6a8'],
    [74.9, '#f7e6a8'],
    [75, '#a9dfc4'],
    [100, '#a9dfc4'],
  ])('%s점에 해당하는 구간의 색상을 표시한다', (score, color) => {
    const report = {
      questions: [],
      personas: [{ ageGroup: 'TWENTIES', financialLiteracy: 'HIGH', score }],
    };
    const markup = renderToStaticMarkup(<SegmentsView report={report} />);
    const filled = markup.match(/<button[^>]*aria-label="20·30대 금융지식 상[^>]*>/)?.[0];
    const empty = markup.match(/<button[^>]*aria-label="20·30대 금융지식 중[^>]*>/)?.[0];

    expect(filled).toContain(`--report-segment-cell-bg:${color}`);
    expect(filled).toContain('data-has-value="true"');
    expect(empty).toContain('값 없음');
    expect(empty).toContain('--report-segment-cell-bg:#e8eff6');
    expect(empty).toContain('data-has-value="false"');
    expect(markup).toContain('aria-label="평균 정답률 색상 범례"');
  });
});
