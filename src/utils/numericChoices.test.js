import { expect, it } from 'vitest';
import { normalizeNumericChoice, validateNumericChoices } from './numericChoices';

it.each([
  ['10,000원', { type: 'amount', unit: '원', value: 10000 }],
  ['１만 원', { type: 'amount', unit: '원', value: 10000 }],
  ['0.15만원', { type: 'amount', unit: '원', value: 1500 }],
  ['90일', { type: 'duration', unit: '일', value: 90 }],
  ['−2.50퍼센트', { type: 'rate', unit: '%', value: -2.5 }],
  ['2번', { type: 'frequency', unit: '회', value: 2 }],
  [1.5, { type: null, unit: null, value: 1.5 }],
  [1e-7, { type: null, unit: null, value: 1e-7 }],
])('normalizes %s', (raw, value) => expect(normalizeNumericChoice(raw)).toEqual(value));

it.each([
  NaN,
  Infinity,
  '-Infinity',
  'NaN',
  '30~90일',
  '10,00원',
  '1..5%',
  '30일 이상',
  null,
  '1constructor',
])('rejects invalid choice %s', (raw) => expect(normalizeNumericChoice(raw)).toBeNull());

it.each([
  [['30일', '90일'], '90일', {}, 'count'],
  [['30일', '90일', '180일', '365일'], '90일', {}, 'count'],
  [['30일', 'Infinity', '180일'], '180일', {}, 'number'],
  [Array(3), '90일', {}, 'number'],
  [['30일', '50%', '100원'], '30일', {}, 'units'],
  [['30일', '1개월', '90일'], '30일', {}, 'units'],
  [['30일', '030일', '90일'], '90일', {}, 'duplicateChoice'],
  [['10,000원', '1만 원', '30,000원'], '30,000원', {}, 'duplicateChoice'],
  [['2.50%', '2.5퍼센트', '3.2%'], '3.2%', {}, 'duplicateChoice'],
  [['30일', '90일', '180일'], '90일', { type: 'amount' }, 'questionUnit'],
  [['30일', '90일', '180일'], '90일', { type: 'duration', unit: '개월' }, 'questionUnit'],
  [['30일', '90일', '180일'], '91일', {}, 'reference'],
  [['30일', '90일', '180일'], '90%', {}, 'reference'],
])('blocks invalid choices %j for %s', (options, reference, question, reason) => {
  expect(validateNumericChoices(options, reference, question)).toEqual({ status: 'BLOCK', reason });
});

it('matches one normalized reference answer without judging document accuracy', () => {
  expect(
    validateNumericChoices(['30일', '90일', '180일'], '90일', { type: 'duration', unit: '일' }),
  ).toEqual({
    status: 'PASS',
    referenceIndex: 1,
  });
  expect(
    validateNumericChoices(['1만원', '20,000원', '3.25만 원'], '32,500원', { type: 'amount' }),
  ).toEqual({
    status: 'PASS',
    referenceIndex: 2,
  });
});

it('handles zero, integer-only counts and explicit document-specific ranges', () => {
  expect(validateNumericChoices(['0회', '1회', '2회'], '0회', { type: 'frequency' })).toEqual({
    status: 'PASS',
    referenceIndex: 0,
  });
  expect(validateNumericChoices(['1회', '2.5회', '3회'], '1회')).toEqual({
    status: 'BLOCK',
    reason: 'range',
  });
  expect(validateNumericChoices(['0%', '50.5%', '101%'], '0%', { type: 'rate', max: 100 })).toEqual(
    {
      status: 'BLOCK',
      reason: 'range',
    },
  );
  expect(
    validateNumericChoices(['0%', '50.5%', '100%'], '50.5%', { type: 'rate', max: 100 }),
  ).toEqual({
    status: 'PASS',
    referenceIndex: 1,
  });
});
