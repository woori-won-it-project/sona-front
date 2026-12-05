export const maxSelectedQuestions = 10;
export const selectionLimitMessage = '질문은 최대 10개까지 선택할 수 있어요.';

export const questionTypes = {
  CASE_BASED: '실제 사례 기반',
  MISUNDERSTANDING: '사례 미매칭 · AI 예상 분쟁',
  MANUAL: '직접 작성',
};

export function toQuestion({ questionId, sourceType, questionText, status }) {
  return { id: questionId, type: sourceType, text: questionText, status };
}

export function canManageQuestion(question) {
  return question?.type === 'MANUAL' && ['DRAFT', 'SELECTED'].includes(question.status);
}

export function storedQuestionIds(questions) {
  return questions
    .filter(({ status }) => ['SELECTED', 'APPROVED'].includes(status))
    .map(({ id }) => id);
}

export function toggleQuestionSelection(ids, id) {
  if (ids.includes(id)) return ids.filter((selectedId) => selectedId !== id);
  return ids.length < maxSelectedQuestions ? [...ids, id] : ids;
}

export function selectAllQuestions(questions, selectedIds = []) {
  const ids = [...new Set(questions.map(({ id }) => id))];
  const selected = new Set(selectedIds);
  if (ids.every((id) => selected.has(id))) return [];
  return ids.length <= maxSelectedQuestions ? ids : null;
}

export function getSelectedQuestions(questions, selectedIds) {
  const byId = new Map(questions.map((question) => [question.id, question]));
  return selectedIds.map((id) => byId.get(id)).filter(Boolean);
}

const disputeKinds = { CASE: '분쟁사례', DECISION: '분쟁조정결정례', STANDARD: '분쟁처리기준' };

/** "금융감독원 · 분쟁조정결정례 · 2006.09.01 게시". 종류나 게시일이 없으면 null (출처 줄을 숨긴다) */
export function disputeSourceLine({ docKind, registeredAt }) {
  const kind = disputeKinds[docKind];
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(registeredAt ?? '');
  if (!kind || !date) return null;
  return `금융감독원 · ${kind} · ${date[1]}.${date[2]}.${date[3]} 게시`;
}

const guideEvidencePrefix = '[상품설명서 근거]';

export function toEvidence({ generationReason, evidences, mock }) {
  const sections = new Map();
  // 같은 URL 은 한 번만, API 순서대로. 사례 제목은 근거 카드에 있으므로 URL 만 둔다
  const references = new Map();
  for (const item of evidences ?? []) {
    const isCase =
      item.disputeCaseId != null || item.caseChunkId != null || Boolean(item.caseTitle);
    const title = [
      isCase ? item.caseTitle : item.filename,
      item.clauseNumber,
      item.clauseTitle,
      item.sourcePage == null ? null : 'PDF p.' + item.sourcePage,
    ]
      .filter(Boolean)
      .join(' · ');
    const url = typeof item.sourceUrl === 'string' ? item.sourceUrl.trim() : '';
    if (url && !references.has(url)) references.set(url, { url });
    if (!title && !item.evidenceText) continue;
    const label = isCase ? '관련 분쟁사례' : '관련 문서';
    const source = isCase
      ? disputeSourceLine(item)
      : item.evidenceText?.startsWith(guideEvidencePrefix)
        ? '출처: 업로드한 상품설명서'
        : null;
    if (!sections.has(label)) sections.set(label, []);
    sections.get(label).push({
      id: item.evidenceId,
      title,
      text: item.evidenceText,
      ...(source ? { source } : {}),
      ...(isCase
        ? {}
        : {
            metadata: [
              ['파일명', item.filename],
              ['조항 번호', [item.clauseNumber, item.clauseTitle].filter(Boolean).join(' · ')],
              ['페이지', item.sourcePage == null ? null : 'PDF p.' + item.sourcePage],
            ].filter(([, value]) => value),
          }),
    });
  }
  if (!generationReason && !sections.size && !references.size) return null;
  return {
    reason: generationReason,
    sections: ['관련 문서', '관련 분쟁사례']
      .filter((label) => sections.has(label))
      .map((label) => ({ label, entries: sections.get(label) })),
    references: [...references.values()],
    mock,
  };
}

function matchingStage(review, reviewId, step) {
  return (
    review?.reviewId != null &&
    String(review.reviewId) === String(reviewId) &&
    review.currentStep === step
  );
}

export function selectionAttempt(scope, reviewId) {
  return pendingReviewWrite(scope, 'question-selection', String(reviewId));
}

export async function verifyQuestionSelection({ api, reviewId, signal, scope = 'server' }) {
  try {
    const review = await api.getReview({ reviewId, signal });
    signal.throwIfAborted();
    if (matchingStage(review, reviewId, 'ANSWER_APPROVE')) {
      selectionAttempt(scope, reviewId).clear();
      return { status: 'saved', reviewId: review.reviewId };
    }
  } catch {
    signal.throwIfAborted();
  }
  return { status: 'unconfirmed' };
}

export async function confirmQuestionSelection({
  api,
  reviewId,
  questionIds,
  signal,
  scope = 'server',
}) {
  const attempt = selectionAttempt(scope, reviewId);
  if (attempt.isPending()) return verifyQuestionSelection({ api, reviewId, signal, scope });
  signal.throwIfAborted();
  attempt.mark();
  try {
    const result = await api.confirm({ reviewId, questionIds, signal });
    signal.throwIfAborted();
    if (matchingStage(result, reviewId, 'ANSWER_APPROVE')) {
      attempt.clear();
      return { status: 'saved', reviewId: result.reviewId };
    }
  } catch (error) {
    signal.throwIfAborted();
    const rejected = {
      INVALID_INPUT: 400,
      AI_CALL_FAILED: 502,
      UNAUTHORIZED: 401,
      INVALID_CSRF_TOKEN: 403,
      NOT_FOUND: 404,
      INVALID_REVIEW_STATUS: 409,
      REVIEW_LOCKED: 409,
      INVALID_QUESTION_STATUS: 409,
    };
    if (Object.hasOwn(rejected, error?.code) && rejected[error.code] === error.status) {
      attempt.clear();
      return { status: 'retry' };
    }
  }
  // QUESTION_SELECT can still be visible while answer generation is running.
  return verifyQuestionSelection({ api, reviewId, signal, scope });
}
import { pendingReviewWrite } from '@/hooks/pendingReviewWrites';

// 처리 시작 후 이 시간이 지나면 오래 걸린다고 안내한다
export const slowProcessingMs = 60_000;

/**
 * 처리 중 팝업 안내 문구. 처리 중(RUNNING)이면 하는 일을 알려 주고,
 * 그 전 단계(작업 번호를 받기 전·PENDING·QUEUED)는 처리 문구를 쓴다.
 */
export function processingMessage(jobStatus, slow) {
  // 작업 상태 조회가 일시 오류로 끊긴 동안 (manualQuestionJobs RECONNECTING)
  if (jobStatus === 'RECONNECTING') return '서버와 다시 연결하고 있어요';
  if (slow) return '평소보다 오래 걸리고 있어요. 조금만 더 기다려 주세요';
  return jobStatus === 'RUNNING'
    ? '약관에서 근거를 찾고 보기를 만들고 있어요'
    : '질문을 처리하고 있습니다';
}
