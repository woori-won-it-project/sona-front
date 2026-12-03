import { validateQuestion } from '@/utils/questionValidation';

// These cases model the synthetic health policy and spelling feedback used in the 05 preview.
const otherProduct = /여행자보험에서\s*항공권\s*취소\s*보장금액은?\s*얼마/u;
const misspelledWord = /(?<![\p{L}\p{N}])보헙금(?:을|은|이|도|만|과|으로)?(?![\p{L}\p{N}])/u;
const misspelledEnding = /(?:청구|지급)할 수 잇나요[?？]*$/u;
const spacingExample = /최대몇\s*(?:회|번)/u;

export function mockQuestionValidationIssue(value, acceptAdvisory = false) {
  const text = value.normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (misspelledWord.test(text)) {
    return { reason: 'spelling', message: "'보헙금'을 '보험금'으로 수정해 주세요." };
  }
  if (misspelledEnding.test(text)) return { reason: 'spelling' };
  if (otherProduct.test(text)) return { reason: 'unrelated' };
  const result = validateQuestion(value);
  if (result.status === 'BLOCK') return { reason: result.reason };
  if (!acceptAdvisory && spacingExample.test(text)) return { reason: 'spellingAdvisory' };
  return null;
}
