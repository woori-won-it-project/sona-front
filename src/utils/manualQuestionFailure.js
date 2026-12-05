import { validationErrors } from './questionValidation';

// 직접 작성 질문의 서버 실패 사유(details.reason)를 짧은 사용자 문구로 바꾼다.
// 서버: PdfManualQuestionValidator(검증), PdfManualQuestionOptionGenerator(보기 생성),
//       ManualQuestionService·ManualQuestionValidationConfiguration
// 표에 없는 사유와 사유가 없는 실패(INTERNAL_ERROR 등)는 서버 문구를 그대로 쓴다.
const slow = 'AI 응답이 늦어졌어요. 잠시 후 다시 시도해 주세요.';
const unverified = 'AI가 약관에서 근거를 확인하지 못했어요. 질문을 조금 더 구체적으로 써 주세요.';
const notFound = '약관에서 이 질문의 근거를 찾지 못했어요.';
const unreadable = '약관 파일을 읽지 못했어요. 잠시 후 다시 시도해 주세요.';

const messages = {
  AI_CALL_FAILED: {
    UPSTREAM_TIMEOUT: slow,
    UPSTREAM_TRANSPORT: slow,
    UPSTREAM_INTERRUPTED: slow,
    UPSTREAM_HTTP_ERROR: slow,
    SOURCE_CITATION_UNVERIFIED: unverified,
    ANSWER_EVIDENCE_UNVERIFIED: unverified,
    ANSWER_EVIDENCE_NOT_FOUND: notFound,
    MODEL_RESPONSE_INVALID: 'AI가 답을 정리하지 못했어요. 다시 시도해 주세요.',
    UPSTREAM_INCOMPLETE: 'AI가 답을 정리하지 못했어요. 다시 시도해 주세요.',
    UPSTREAM_REFUSED: 'AI가 답을 정리하지 못했어요. 다시 시도해 주세요.',
    UPSTREAM_INVALID_RESPONSE: 'AI가 답을 정리하지 못했어요. 다시 시도해 주세요.',
    UPSTREAM_RESPONSE_FAILED: 'AI가 답을 정리하지 못했어요. 다시 시도해 주세요.',
    INVALID_OPTION_RESPONSE: 'AI가 보기를 만들지 못했어요. 다시 시도해 주세요.',
    UPSTREAM_OPTION_RESPONSE_INVALID: 'AI가 보기를 만들지 못했어요. 다시 시도해 주세요.',
    INVALID_NUMERIC_OPTIONS: 'AI가 보기를 만들지 못했어요. 다시 시도해 주세요.',
    OPTION_GENERATION_FAILED: 'AI가 보기를 만들지 못했어요. 다시 시도해 주세요.',
    TERMS_READ_FAILED: unreadable,
    ANSWER_DOCUMENT_UNREADABLE: unreadable,
    MANUAL_QUESTION_AI_UNAVAILABLE: '지금은 AI 검증을 쓸 수 없어요. 관리자에게 문의해 주세요.',
  },
  QUESTION_VALIDATION_CONTEXT_UNAVAILABLE: {
    REQUIRED_TERMS_MISSING: notFound,
    UNREADABLE_TERMS: '약관 파일을 읽지 못해 검증할 수 없어요.',
    TERMS_OBJECT_MISSING: '약관 파일을 읽지 못해 검증할 수 없어요.',
    TERMS_SIZE_LIMIT: '약관 파일을 읽지 못해 검증할 수 없어요.',
    TERMS_DOCUMENT_MISSING: '약관 파일을 읽지 못해 검증할 수 없어요.',
  },
  // 서버 규칙 검사(RuleBasedManualQuestionValidator)와 AI 검증의 막는 사유. 프론트 검사와 같은 문구를 쓴다
  QUESTION_VALIDATION_FAILED: {
    INSUFFICIENT_TERMS_BASIS: notFound,
    AMBIGUOUS_WORDING: validationErrors.vague,
    EMPTY_QUESTION: validationErrors.empty,
    QUESTION_TOO_LONG: validationErrors.length,
    MEANINGLESS_INPUT: validationErrors.unsuitable,
    DUPLICATE_QUESTION: validationErrors.duplicate,
    PRODUCT_UNRELATED: validationErrors.unrelated,
    SUBJECTIVE_QUESTION: validationErrors.subjective,
    MULTIPLE_NUMERIC_ANSWERS: validationErrors.compound,
    INSTRUCTION_LIKE_INPUT: validationErrors.instruction,
    YES_NO_ANSWER: validationErrors.format,
    NOT_NUMERIC_ANSWERABLE: validationErrors.format,
    DESCRIPTIVE_ANSWER: validationErrors.format,
  },
};

/** 서버 실패({ code, details: { reason } })에 맞는 사용자 문구. 없으면 undefined */
export function manualQuestionFailureMessage(failure) {
  const reason = failure?.details?.reason;
  if (typeof failure?.code !== 'string' || typeof reason !== 'string') return undefined;
  const byReason = messages[failure.code];
  return byReason && Object.hasOwn(byReason, reason) ? byReason[reason] : undefined;
}
