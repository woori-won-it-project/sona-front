import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import SummaryView from './SummaryView';

function summaryMarkup(overrides, reportOverrides) {
  const question = {
    questionId: 42,
    number: 1,
    title: '보장 기간',
    level: 'RISK',
    accuracy: 40,
    correctCount: 4,
    wrongCount: 1,
    criticalCount: 4,
    undeterminedCount: 1,
    correctAnswer: '120일',
    options: [
      { text: '가입 즉시 보장', count: 3, critical: true },
      { text: '180일', count: 1, critical: true },
    ],
    causes: { notSeen: 3 },
    ...overrides,
  };
  const report = {
    questions: [question],
    personas: [],
    summary: { personaCount: 12, questionCount: 1, averageScore: 40 },
    ...reportOverrides,
  };
  const paths = { view: (view) => '/' + view, question: (id) => '/questions/' + id };
  return renderToStaticMarkup(
    <MemoryRouter>
      <SummaryView report={report} paths={paths} />
    </MemoryRouter>,
  );
}

describe('report question summary', () => {
  it.each([1, 2, 3, 10])(
    'shows V%s report counts including undetermined responses',
    (roundNumber) => {
      const markup = summaryMarkup({}, { roundNumber });
      expect(markup).toContain('승인 문항');
      expect(markup).toContain('전체 응답');
      expect(markup).toContain('참여 페르소나');
      expect(markup).toMatch(/>10<small/);
      expect(markup).toMatch(/>12<small/);
      expect(markup).toContain('href="/questions"');
      expect(markup).toContain('href="/personas"');
    },
  );

  it('uses per-question counts and reports the most selected critical option', () => {
    const markup = summaryMarkup();
    expect(markup).toContain('10명 중 6명</b>이 틀림 · 정답 120일 · ');
    expect(markup).toContain('3명이 가입 즉시 보장으로 이해');
    expect(markup).toContain('정답 4명, 일반 오답 1명, 치명적 오답 4명, 판단 불가 1명');
    expect(markup).toContain('width:20%;background:var(--report-result-wrong)');
    expect(markup).not.toContain('원인 ·');
    expect(markup).toContain('href="/questions/42"');
  });

  it('uses the selected report’s question, response and persona counts', () => {
    const markup = summaryMarkup(
      { correctCount: 20 },
      { roundNumber: 3, summary: { personaCount: 28, averageScore: 71 } },
    );
    expect(markup).toMatch(/>1<small/);
    expect(markup).toMatch(/>26<small/);
    expect(markup).toMatch(/>28<small/);
  });

  it.each([42, 101, 309])(
    'opens the detail using question ID %s rather than its display number',
    (questionId) => {
      const markup = summaryMarkup({ questionId, number: 2 });
      expect(markup).toContain(`href="/questions/${questionId}"`);
      expect(markup).not.toContain('href="/questions/2"');
    },
  );

  it('omits unprovided answer and misunderstanding text', () => {
    const markup = summaryMarkup({ correctAnswer: null, options: [{ count: 4, critical: true }] });
    expect(markup).toContain('10명 중 6명</b>이 틀림</span>');
    expect(markup).not.toContain(' · 정답 ');
    expect(markup).not.toContain('명이 undefined');
  });
});
