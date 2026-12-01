import { numericUnit } from './numericQuestion';

const numberWithUnit = /^([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|[+-]?\.\d+)\s*(.*)$/u;
const moneyScale = { 천원: 3, 만원: 4, 억원: 8 };

export function normalizeNumericChoice(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && Math.abs(raw) <= Number.MAX_SAFE_INTEGER
      ? { type: null, unit: null, value: raw }
      : null;
  }
  if (typeof raw !== 'string') return null;
  const match = String(raw).normalize('NFKC').replace(/^\s*−/u, '-').trim().match(numberWithUnit);
  if (!match) return null;
  const [, amount, suffix] = match;
  const number = amount.replace(/,/gu, '');
  const unit = suffix.replace(/\s+/gu, '');
  const normalizedUnit = unit ? numericUnit(unit) : { type: null, unit: null };
  if (!normalizedUnit) return null;
  const scale = Object.hasOwn(moneyScale, unit) ? moneyScale[unit] : null;
  const value = Number(scale == null ? number : `${number}e${scale}`);
  return Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER
    ? { ...normalizedUnit, value }
    : null;
}

// Independent of any future API schema. This validates structure and membership only.
export function validateNumericChoices(options, referenceAnswer, question = {}) {
  if (!Array.isArray(options) || options.length !== 3) return { status: 'BLOCK', reason: 'count' };
  const choices = Array.from(options, normalizeNumericChoice);
  if (choices.some((choice) => choice == null)) return { status: 'BLOCK', reason: 'number' };
  const [first] = choices;
  if (choices.some(({ unit }) => unit !== first.unit)) return { status: 'BLOCK', reason: 'units' };
  if (
    (question.type && question.type !== first.type) ||
    (question.unit && question.unit !== first.unit)
  ) {
    return { status: 'BLOCK', reason: 'questionUnit' };
  }
  const wholeNumber = ['frequency', 'age', 'quantity'].includes(first.type) || first.unit === '일';
  if (
    choices.some(
      ({ value }) =>
        (wholeNumber && !Number.isInteger(value)) ||
        (first.type && value < 0 && !question.allowNegative) ||
        (question.min != null && value < question.min) ||
        (question.max != null && value > question.max),
    )
  ) {
    return { status: 'BLOCK', reason: 'range' };
  }
  if (new Set(choices.map(({ value }) => value)).size !== 3) {
    return { status: 'BLOCK', reason: 'duplicateChoice' };
  }
  const answer = normalizeNumericChoice(referenceAnswer);
  const referenceIndex = answer
    ? choices.findIndex(({ unit, value }) => unit === answer.unit && value === answer.value)
    : -1;
  return referenceIndex < 0
    ? { status: 'BLOCK', reason: 'reference' }
    : { status: 'PASS', referenceIndex };
}
