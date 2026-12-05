import { describe, expect, it } from 'vitest';
import { manualQuestionFailureMessage } from './manualQuestionFailure';
import { validateQuestion, validationErrors } from './questionValidation';

const numberWords = "알고 싶은 값을 '몇 %인가요?', '얼마인가요?'처럼 물어봐 주세요.";

describe('questions without a number word', () => {
  it.each([
    ['가입 후 1년 이내에 암 진단을 받으면 15% 낮은 금액으로 지급받나요?', 'format'],
    ['같은 암으로 진단받으면 진단비를 두 번 지급 받을 수 있나요?', 'binary'],
  ])('keeps the check order and shows one message: %s', (text, reason) => {
    const result = validateQuestion(text);
    expect(result).toMatchObject({ status: 'BLOCK', reason });
    expect(validationErrors[result.reason]).toBe(numberWords);
  });
});

describe('manual question failure messages', () => {
  const slow = 'AI 응답이 늦어졌어요. 잠시 후 다시 시도해 주세요.';
  const unverified = 'AI가 약관에서 근거를 확인하지 못했어요. 질문을 조금 더 구체적으로 써 주세요.';
  const notFound = '약관에서 이 질문의 근거를 찾지 못했어요.';

  it.each([
    ['AI_CALL_FAILED', 'UPSTREAM_TIMEOUT', slow],
    ['AI_CALL_FAILED', 'UPSTREAM_TRANSPORT', slow],
    ['AI_CALL_FAILED', 'UPSTREAM_INTERRUPTED', slow],
    ['AI_CALL_FAILED', 'UPSTREAM_HTTP_ERROR', slow],
    ['AI_CALL_FAILED', 'SOURCE_CITATION_UNVERIFIED', unverified],
    ['AI_CALL_FAILED', 'ANSWER_EVIDENCE_UNVERIFIED', unverified],
    ['AI_CALL_FAILED', 'ANSWER_EVIDENCE_NOT_FOUND', notFound],
    [
      'AI_CALL_FAILED',
      'MODEL_RESPONSE_INVALID',
      'AI가 답을 정리하지 못했어요. 다시 시도해 주세요.',
    ],
    ['AI_CALL_FAILED', 'UPSTREAM_REFUSED', 'AI가 답을 정리하지 못했어요. 다시 시도해 주세요.'],
    [
      'AI_CALL_FAILED',
      'INVALID_NUMERIC_OPTIONS',
      'AI가 보기를 만들지 못했어요. 다시 시도해 주세요.',
    ],
    [
      'AI_CALL_FAILED',
      'OPTION_GENERATION_FAILED',
      'AI가 보기를 만들지 못했어요. 다시 시도해 주세요.',
    ],
    [
      'AI_CALL_FAILED',
      'TERMS_READ_FAILED',
      '약관 파일을 읽지 못했어요. 잠시 후 다시 시도해 주세요.',
    ],
    [
      'AI_CALL_FAILED',
      'MANUAL_QUESTION_AI_UNAVAILABLE',
      '지금은 AI 검증을 쓸 수 없어요. 관리자에게 문의해 주세요.',
    ],
    ['QUESTION_VALIDATION_CONTEXT_UNAVAILABLE', 'REQUIRED_TERMS_MISSING', notFound],
    [
      'QUESTION_VALIDATION_CONTEXT_UNAVAILABLE',
      'TERMS_SIZE_LIMIT',
      '약관 파일을 읽지 못해 검증할 수 없어요.',
    ],
    ['QUESTION_VALIDATION_FAILED', 'INSUFFICIENT_TERMS_BASIS', notFound],
    ['QUESTION_VALIDATION_FAILED', 'NOT_NUMERIC_ANSWERABLE', numberWords],
    ['QUESTION_VALIDATION_FAILED', 'AMBIGUOUS_WORDING', validationErrors.vague],
    // 서버 규칙 검사 사유는 프론트 검사와 같은 문구
    ['QUESTION_VALIDATION_FAILED', 'EMPTY_QUESTION', validationErrors.empty],
    ['QUESTION_VALIDATION_FAILED', 'QUESTION_TOO_LONG', validationErrors.length],
    ['QUESTION_VALIDATION_FAILED', 'MEANINGLESS_INPUT', validationErrors.unsuitable],
    ['QUESTION_VALIDATION_FAILED', 'DUPLICATE_QUESTION', validationErrors.duplicate],
    ['QUESTION_VALIDATION_FAILED', 'PRODUCT_UNRELATED', validationErrors.unrelated],
    ['QUESTION_VALIDATION_FAILED', 'SUBJECTIVE_QUESTION', validationErrors.subjective],
    ['QUESTION_VALIDATION_FAILED', 'MULTIPLE_NUMERIC_ANSWERS', validationErrors.compound],
    ['QUESTION_VALIDATION_FAILED', 'INSTRUCTION_LIKE_INPUT', validationErrors.instruction],
    ['QUESTION_VALIDATION_FAILED', 'YES_NO_ANSWER', numberWords],
    ['QUESTION_VALIDATION_FAILED', 'DESCRIPTIVE_ANSWER', numberWords],
  ])('%s / %s', (code, reason, message) => {
    expect(manualQuestionFailureMessage({ code, message: '서버 문구', details: { reason } })).toBe(
      message,
    );
  });

  it('leaves server-worded and reasonless failures to the server message', () => {
    for (const failure of [
      { code: 'QUESTION_VALIDATION_FAILED', details: { reason: 'SOMETHING_NEW' } },
      { code: 'QUESTION_VALIDATION_CONFLICT', details: { reason: 'TERMS_CHANGED' } },
      { code: 'AI_CALL_FAILED', details: { reason: 'SOMETHING_NEW' } },
      { code: 'AI_CALL_FAILED', details: { reason: 'toString' } },
      { code: 'INTERNAL_ERROR' },
      {},
      null,
    ]) {
      expect(manualQuestionFailureMessage(failure)).toBeUndefined();
    }
  });
});
