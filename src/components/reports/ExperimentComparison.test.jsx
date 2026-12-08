import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ClauseComparison, ComparisonSummary } from './ExperimentComparison';

function renderResult(result) {
  return renderToStaticMarkup(
    <ClauseComparison
      baseline={{ roundNumber: 2 }}
      target={{ roundNumber: 3 }}
      rows={[{ questionId: 1, clauseId: 'clause-1', result }]}
    />,
  );
}

describe('조항별 비교의 결과 배지', () => {
  it.each([
    [100, 0, 'resolved', '개선 완료'],
    [60, 10, 'improved', '일부 개선'],
    [30, 30, 'unchanged', '개선 없음'],
    [0, 0, 'unchanged', '개선 없음'],
    [0, 100, 'worse', '오해 증가'],
    [50, 60, 'worse', '오해 증가'],
    [66.7, 69.1, 'unchanged', '변동 적음'],
    [50, 59.9, 'unchanged', '변동 적음'],
  ])('%s%% → %s%%의 배지를 표시한다', (before, after, tone, text) => {
    const result = Object.freeze({ before, after, label: '오해 해소' });
    const markup = renderResult(result);
    expect(markup).toContain(`data-result="${tone}"`);
    expect(markup).toContain(`>${text}</p>`);
    expect(markup).toContain(`${before}% → ${after}%`);
    expect(markup).not.toContain(result.label);
  });

  it.each([
    [undefined, 0],
    [50, null],
    [NaN, 0],
    [50, Infinity],
    ['0', 0],
  ])('유효하지 않은 비율 %s와 %s에는 배지를 표시하지 않는다', (before, after) => {
    const markup = renderResult({ before, after, label: '일부 남음' });
    expect(markup).toContain('비율을 확인할 수 없어요.');
    expect(markup).not.toContain('data-result=');
  });

  it.each([
    [-1, 0],
    [0, 101],
  ])('범위 밖 수치 %s와 %s는 수치만 유지하고 배지는 표시하지 않는다', (before, after) => {
    const markup = renderResult({ before, after, label: '일부 남음' });
    expect(markup).toContain(`${before}% → ${after}%`);
    expect(markup).not.toContain('data-result=');
  });

  it('수정본에서 바뀐 곳을 못 찾은 제안 문항도 오답률과 함께 표시한다', () => {
    const markup = renderToStaticMarkup(
      <ClauseComparison
        baseline={{ roundNumber: 1 }}
        target={{ roundNumber: 2 }}
        rows={[
          {
            questionId: 4,
            before: '입원 1일당 지급합니다.',
            after: '입원 1일당 지급합니다.',
            revised: false,
            result: { before: 22.2, after: 55.6 },
          },
        ]}
      />,
    );
    expect(markup).toContain('수정본에서 바뀐 곳을 찾지 못했어요.');
    expect(markup).toContain('22.2% → 55.6%');
  });

  it('조항 결과가 없으면 기존 안내를 표시한다', () => {
    const markup = renderResult(null);
    expect(markup).toContain('비교 결과를 확인할 수 없어요.');
    expect(markup).not.toContain('data-result=');
  });
});

it('전체 오답 카드는 일반·치명적 오답을 합산하고 판단 불가는 따로 둔다', () => {
  const markup = renderToStaticMarkup(
    <ComparisonSummary
      baseline={{
        roundNumber: 1,
        incorrectCount: 57,
        criticalCount: 4,
        undeterminedCount: 3,
        rates: {},
      }}
      target={{
        roundNumber: 2,
        incorrectCount: 47,
        criticalCount: 2,
        undeterminedCount: 4,
        rates: {},
      }}
    />,
  );
  expect(markup).toContain('전체 오답 변화');
  expect(markup).toContain('>61개<');
  expect(markup).toContain('>49개<');
  expect(markup).toContain('>-12건<');
});
