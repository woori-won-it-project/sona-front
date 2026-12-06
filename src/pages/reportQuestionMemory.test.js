import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  readReportQuestion,
  rememberReportQuestion,
  reportQuestionMemoryKey,
} from './reportQuestionMemory';

beforeEach(() => {
  const values = new Map();
  vi.stubGlobal('sessionStorage', {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

it('restores the last opened question and preserves an explicitly collapsed list', () => {
  const questions = [{ questionId: 101 }, { questionId: 205 }];
  rememberReportQuestion('report', 101);
  rememberReportQuestion('report', 205);
  expect(readReportQuestion('report', questions)).toBe('205');
  rememberReportQuestion('report', null);
  expect(readReportQuestion('report', questions)).toBeNull();
});

it('isolates reviews, experiments and mock scenarios', () => {
  const context = { reviewId: '1', experimentId: '2', mock: false, scenario: null };
  const key = reportQuestionMemoryKey(context);
  rememberReportQuestion(key, 101);
  for (const difference of [
    { reviewId: '2' },
    { experimentId: '3' },
    { mock: true },
    { scenario: 'versions' },
  ]) {
    expect(
      readReportQuestion(reportQuestionMemoryKey({ ...context, ...difference }), [
        { questionId: 101 },
      ]),
    ).toBeNull();
  }
});

it('ignores removed questions and tolerates blocked storage', () => {
  rememberReportQuestion('report', 999);
  expect(readReportQuestion('report', [{ questionId: 101 }])).toBeNull();
  vi.stubGlobal('sessionStorage', {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
    removeItem() {
      throw new Error('blocked');
    },
  });
  expect(readReportQuestion('report', [])).toBeNull();
  expect(() => rememberReportQuestion('report', 101)).not.toThrow();
  expect(() => rememberReportQuestion('report', null)).not.toThrow();
});
