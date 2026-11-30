// These topics model the synthetic Korean policy and product guide used in the 05 preview.
// They do not read uploaded PDFs or replace document-grounded server validation.
const sampleClauses = [
  {
    topic: /보장\s*개시|면책\s*기간|대기\s*기간|보험금|계약\s*일|가입\s*일/,
    context: /청구|지급|언제|\d+\s*일|지금|즉시|부터|시작|조건|기한|신청|서류|주말/,
  },
  {
    topic: /통원|입원|치료|진단|수술|약제|외래/,
    context: /보장|한도|횟수|보험금|대상|적용|자기\s*부담|제외|청구|지급/,
  },
  {
    topic: /기왕증|기존\s*질환|고지|면책|제외\s*조건/,
    context: /보장|보험금|청구|지급|알려|가입|신청|적용|제외/,
  },
  {
    topic: /해지|철회|갱신/,
    context: /계약|보험료|환급|기간|가입|언제|유지/,
  },
];

const openQuestion = /(?:^|\s)(?:무엇|뭐|어떤|어느|어떻|왜|얼마|몇|언제(?!든)|어디|누구)/;
const alternativeQuestion = /(?:나요|가요|까요|니까|죠|인지|는지)[,，]?\s+(?:아니면|또는)\s/;
const yesNoEnding = /(?:나요|가요|까요|니까|죠|인가|는가|는지|인지|돼요?|맞아|맞아요)$/;

// Explicit development fixtures exercise the editor without judging unknown insurance terms.
const misspelledWord = /(?<![\p{L}\p{N}])보헙금(?:을|은|이|도|만|과|으로)?(?![\p{L}\p{N}])/u;
const misspelledEnding = /(?:청구|지급)할 수 잇나요[?？]*$/u;
const spacingExample = /(?<![\p{L}\p{N}])청구할수(?=\s|있|없|$)/u;

export function mockQuestionValidationIssue(value, acceptAdvisory = false) {
  const text = value.normalize('NFKC').trim().replace(/\s+/g, ' ');
  const characters = text.replace(/[^\p{L}\p{N}]/gu, '');
  if (!characters || /^(.)\1{2,}$/u.test(characters) || !/[가-힣]/u.test(text)) {
    return { reason: 'unsuitable' };
  }
  if (misspelledWord.test(text)) {
    return { reason: 'spelling', message: "'보헙금'을 '보험금'으로 수정해 주세요." };
  }
  if (misspelledEnding.test(text)) return { reason: 'spelling' };
  if (!sampleClauses.some(({ topic, context }) => topic.test(text) && context.test(text))) {
    return { reason: 'unrelated' };
  }
  const question = text.replace(/[?!。.!？]+$/u, '').trim();
  if (
    openQuestion.test(question) ||
    alternativeQuestion.test(question) ||
    /[?？]/u.test(question) ||
    !yesNoEnding.test(question)
  ) {
    return { reason: 'format' };
  }
  if (!acceptAdvisory && spacingExample.test(text)) return { reason: 'spellingAdvisory' };
  return null;
}
