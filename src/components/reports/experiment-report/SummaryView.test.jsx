import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import SummaryView from './SummaryView';

function summaryMarkup(overrides) {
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
  };
  const paths = { view: (view) => '/' + view, question: (id) => '/questions/' + id };
  return renderToStaticMarkup(
    <MemoryRouter>
      <SummaryView report={report} paths={paths} />
    </MemoryRouter>,
  );
}

describe('report question summary', () => {
  it('uses per-question counts and reports the most selected critical option', () => {
    const markup = summaryMarkup();
    expect(markup).toContain('6/10명</b>이 틀림 · 정답 120일 · ');
    expect(markup).toContain('3명이 가입 즉시 보장으로 이해');
    expect(markup).toContain('정답 4명, 일반 오답 2명, 치명적 오답 4명');
    expect(markup).not.toContain('원인 ·');
    expect(markup).toContain('href="/questions/42"');
  });

  it('omits unprovided answer and misunderstanding text', () => {
    const markup = summaryMarkup({ correctAnswer: null, options: [{ count: 4, critical: true }] });
    expect(markup).toContain('6/10명</b>이 틀림</span>');
    expect(markup).not.toContain(' · 정답 ');
    expect(markup).not.toContain('명이 undefined');
  });
});
