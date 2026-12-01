import { describe, expect, it, vi, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router';
import {
  aggregateRows,
  createExperiment,
  defaultConditions,
  makePersonas,
  personaOptions,
  validatePdf,
  validateQuestion,
} from './showcaseModel';
import { sampleQuestions } from './studioData';
import DesignPreviewPage from './DesignPreviewPage';

const people = makePersonas(defaultConditions);
afterEach(() => vi.unstubAllGlobals());
describe('showcase experiment snapshots', () => {
  it('creates all selected characteristic combinations with stable unique identifiers', () => {
    const all = makePersonas(personaOptions);
    expect(all).toHaveLength(30);
    expect(new Set(all.map((person) => person.id)).size).toBe(30);
    expect(makePersonas({ ...defaultConditions, genders: [] })).toEqual([]);
  });
  it('uses the exact approved answer, and one response for each question and persona', () => {
    const experiment = createExperiment(sampleQuestions.slice(0, 3), people, {
      1: 'YES',
      2: 'NO',
      3: 'YES',
    });
    expect(experiment.total).toBe(9);
    expect(experiment.correct + experiment.incorrect + experiment.uncertain).toBe(9);
    expect(new Set(experiment.rows.map((row) => row.id)).size).toBe(9);
    expect(experiment.questions[0].answer).toBe('YES');
    expect(experiment.rows[0].answer).toBe('YES');
    expect(experiment).toMatchObject({ correct: 6, incorrect: 1, uncertain: 2, rate: 33 });
  });
  it('keeps old snapshot data when editable question and persona data change', () => {
    const questions = structuredClone(sampleQuestions.slice(0, 2)),
      persons = structuredClone(people);
    const saved = createExperiment(questions, persons, { 1: 'NO', 2: 'YES' });
    questions[0].title = 'Changed';
    persons[0].name = 'Changed';
    expect(saved.questions[0].title).not.toBe('Changed');
    expect(saved.people[0].name).not.toBe('Changed');
  });
  it('keeps the original denominator and identities in the revised simulation', () => {
    const base = createExperiment(sampleQuestions.slice(0, 3), people, {
      1: 'YES',
      2: 'NO',
      3: 'NO',
    });
    const revised = createExperiment(
      base.questions,
      base.people,
      Object.fromEntries(base.questions.map((q) => [q.id, q.answer])),
      true,
      base.threshold,
    );
    expect(revised.total).toBe(base.total);
    expect(revised.rows.map((row) => row.id)).toEqual(base.rows.map((row) => row.id));
    expect(revised).toMatchObject({ correct: 9, incorrect: 0, uncertain: 0, rate: 0 });
    expect(base.rate).toBe(33);
  });
  it('aggregates filtered responses without counting undecided responses as incorrect', () => {
    expect(
      aggregateRows([{ grade: 'incorrect' }, { grade: 'uncertain' }, { grade: 'correct' }]),
    ).toEqual({ total: 3, correct: 1, incorrect: 1, uncertain: 1, rate: 67 });
    expect(aggregateRows([]).rate).toBe(0);
  });
});
describe('showcase input rules', () => {
  it('enforces PDF count, type, exact byte boundary and duplicates', () => {
    const file = { name: 'example.pdf', size: 20 * 1024 * 1024 };
    expect(validatePdf([file])).toBe('');
    expect(validatePdf([{ ...file, size: file.size + 1 }])).not.toBe('');
    expect(validatePdf([{ name: 'example.txt', size: 1 }])).not.toBe('');
    expect(validatePdf([file, file])).not.toBe('');
    expect(validatePdf([file], file)).not.toBe('');
  });
  it('uses existing Korean yes/no validation and normalizes duplicate punctuation', () => {
    const title = '암 진단을 받으면 보험금을 지급하나요?';
    expect(validateQuestion(title, [])).toBe('');
    expect(
      validateQuestion('  암 진단을 받으면 보험금을 지급하나요？ ', [{ id: 1, title }]),
    ).toContain('이미');
    expect(validateQuestion(title, [{ id: 1, title }], 1)).toBe('');
    expect(validateQuestion('무슨 음식을 먹을까요?', [])).not.toBe('');
    expect(validateQuestion('보험료는 얼마인가요?', [])).not.toBe('');
    expect(validateQuestion('가'.repeat(151), [])).toContain('150');
  });
});
describe('showcase screen rendering', () => {
  it('opens the dedicated mock login without authenticating against the server', () => {
    vi.stubGlobal('sessionStorage', { getItem: () => null });
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ['/design-preview'] },
        createElement(DesignPreviewPage),
      ),
    );
    expect(html).toContain('예시 계정 채우기');
    expect(html).toContain('type="password"');
  });
  it.each([
    'home',
    'documents',
    'analysis',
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
  ])('renders %s with the connected completed example', (view) => {
    vi.stubGlobal('sessionStorage', { getItem: () => 'demo' });
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: [`/design-preview?view=${view}&review=driver`] },
        createElement(DesignPreviewPage),
      ),
    );
    expect(html).toContain('id="studio-main"');
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('undefined%');
    expect(html).toContain('가상 데이터 미리보기');
  });
});
