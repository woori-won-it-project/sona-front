import { mockQuestionValidationIssue } from './questionValidation';
import { getNumericReview, numericQuestions, updateNumericReview } from './numericReview';

const recommendations = [
  {
    questionId: 1,
    sourceType: 'CASE_BASED',
    questionText: '보장 개시일부터 보험금을 청구할 수 있나요?',
    status: 'DRAFT',
  },
  {
    questionId: 2,
    sourceType: 'MISUNDERSTANDING',
    questionText: '통원 치료에도 같은 보장 한도가 적용되나요?',
    status: 'DRAFT',
  },
];

const extraQuestions = Array.from({ length: 9 }, (_, index) => ({
  questionId: index + 3,
  sourceType: 'MISUNDERSTANDING',
  questionText: '예시 조건 ' + (index + 1) + '에 해당하면 보장 대상인가요?',
  status: 'DRAFT',
}));

const sampleEvidence = {
  evidenceId: 11,
  clauseId: 7,
  documentId: 5,
  filename: '예시 보험약관.pdf',
  clauseNumber: '제11조',
  clauseTitle: '보험금 지급사유',
  sourcePage: 32,
  evidenceText: '예시 약관에서 보장 개시일과 보험금 지급 조건을 확인합니다.',
  caseChunkId: null,
  disputeCaseId: null,
  caseTitle: null,
  sourceUrl: null,
  docKind: null,
  sourceKey: null,
  registeredAt: null,
};

const sampleCase = {
  evidenceId: 12,
  clauseId: null,
  documentId: null,
  filename: null,
  clauseNumber: null,
  clauseTitle: null,
  sourcePage: null,
  evidenceText: '지급 조건을 다르게 이해한 가상의 사례입니다.',
  caseChunkId: 21,
  disputeCaseId: 8,
  caseTitle: '보험금 지급 조건 관련 가상 사례',
  sourceUrl: null,
  docKind: 'CASE',
  sourceKey: null,
  registeredAt: '2024-01-15',
};

function wait(signal, ms = 550) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    function abort() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, ms);
    signal.addEventListener('abort', abort, { once: true });
  });
}

const reviews = new Map();
const reviewKey = (reviewId, scenario) => JSON.stringify([scenario, String(reviewId)]);

export function getMockQuestionReview(reviewId, scenario = null) {
  return reviews.get(reviewKey(reviewId, scenario));
}

export function setMockQuestionReview(reviewId, review, scenario = null) {
  reviews.set(reviewKey(reviewId, scenario), review);
}

export function getMockQuestionStep(reviewId) {
  return getMockQuestionReview(reviewId)?.currentStep;
}

export function removeMockQuestionReview(reviewId) {
  reviews.delete(reviewKey(reviewId, null));
  reviews.delete(reviewKey(reviewId, 'numeric'));
}

export function createMockQuestionSelectionApi(scenario) {
  const failed = new Set();

  function getOrCreateReview(id) {
    const key = reviewKey(id, scenario);
    if (!reviews.has(key)) {
      const numeric = scenario === 'numeric';
      const saved = numeric ? getNumericReview(id) : null;
      const questions = numeric
        ? numericQuestions.map(({ questionId, questionText, sourceType }) => ({
            questionId,
            questionText,
            sourceType: sourceType === 'CASE_BASED' ? sourceType : 'MISUNDERSTANDING',
            status: saved.approvedIds.includes(questionId)
              ? 'APPROVED'
              : saved.selection?.includes(questionId)
                ? 'SELECTED'
                : 'DRAFT',
          }))
        : scenario === 'empty'
          ? []
          : [...recommendations];
      if (scenario === 'many') questions.push(...extraQuestions);
      if (scenario === 'restored') {
        questions[0] = { ...questions[0], status: 'SELECTED' };
        questions.push({
          questionId: 3,
          sourceType: 'MANUAL',
          questionText: '가상의 예시 조건에서도 신청할 수 있나요?',
          status: 'APPROVED',
        });
      }
      reviews.set(key, { questions, currentStep: 'QUESTION_SELECT', nextId: 12 });
    }
    return reviews.get(key);
  }

  function failOnce(step, error) {
    if (
      (scenario === step + '-error' || (step === 'create' && scenario === 'validation-error')) &&
      !failed.has(step)
    ) {
      failed.add(step);
      throw error;
    }
  }

  function findQuestion(review, questionId) {
    const question = review.questions.find((item) => item.questionId === questionId);
    if (!question) throw { status: 404, code: 'NOT_FOUND' };
    return question;
  }

  function findEditable(review, questionId) {
    const question = findQuestion(review, questionId);
    if (question.sourceType !== 'MANUAL' || !['DRAFT', 'SELECTED'].includes(question.status)) {
      throw { status: 409, code: 'INVALID_QUESTION_STATUS' };
    }
    return question;
  }

  // manual-slow: 직접 작성 처리 중 화면 확인용. 대기 → 실행 상태를 알리고 90초 걸린다
  async function slowManualJob(signal, onStatus) {
    if (scenario !== 'manual-slow') return;
    onStatus?.('QUEUED');
    await wait(signal, 2_000);
    onStatus?.('RUNNING');
    await wait(signal, 88_000);
  }

  function validateCustomQuestion(questionText, acceptAdvisory) {
    const mockQuestionIssue = import.meta.env.DEV
      ? mockQuestionValidationIssue(questionText, acceptAdvisory)
      : null;
    if (mockQuestionIssue) throw { status: 400, code: 'INVALID_INPUT', mockQuestionIssue };
  }

  return {
    async list({ reviewId, signal }) {
      await wait(signal);
      failOnce('list', { status: 500, code: 'INTERNAL_ERROR' });
      return [...getOrCreateReview(reviewId).questions];
    },
    async evidence({ reviewId, questionId, signal }) {
      await wait(signal);
      failOnce('evidence', { status: 500, code: 'INTERNAL_ERROR' });
      const question = findQuestion(getOrCreateReview(reviewId), questionId);
      if (scenario === 'numeric') {
        const item = numericQuestions.find((row) => row.questionId === questionId);
        return {
          ...question,
          mock: true,
          generationReason: item
            ? item.caseTitle
              ? item.evidence
              : item.misconception + ' ' + item.evidence
            : '직접 작성한 문항의 근거는 확인이 필요해요.',
          evidences: item
            ? [
                {
                  evidenceId: questionId,
                  filename: item.source,
                  clauseNumber: item.clause,
                  clauseTitle: item.clauseTitle,
                  sourcePage: item.page,
                  documentId: 1,
                  evidenceText: item.original,
                },
                ...(item.caseTitle
                  ? [{ caseTitle: item.caseTitle, evidenceText: item.misconception }]
                  : []),
              ]
            : [],
        };
      }
      const evidences =
        scenario === 'long-evidence'
          ? Array.from({ length: 8 }, (_, i) => ({
              ...sampleEvidence,
              evidenceId: 30 + i,
              sourcePage: 32 + i,
            }))
          : question.sourceType === 'CASE_BASED'
            ? [sampleEvidence, sampleCase]
            : [sampleEvidence];
      return {
        ...question,
        generationReason: '예시 지급 조건을 다르게 이해할 가능성을 살펴봅니다.',
        evidences,
        mock: true,
      };
    },
    async create({ reviewId, questionText, signal, acceptAdvisory, onStatus }) {
      await wait(signal);
      await slowManualJob(signal, onStatus);
      failOnce('create', { status: 400, code: 'INVALID_INPUT' });
      validateCustomQuestion(questionText, acceptAdvisory);
      const review = getOrCreateReview(reviewId);
      const question = {
        questionId: review.nextId++,
        sourceType: 'MANUAL',
        questionText,
        status: 'DRAFT',
      };
      review.questions.push(question);
      return question;
    },
    async update({ reviewId, questionId, questionText, signal, acceptAdvisory, onStatus }) {
      await wait(signal);
      await slowManualJob(signal, onStatus);
      failOnce('update', { status: 400, code: 'INVALID_INPUT' });
      const review = getOrCreateReview(reviewId);
      const question = findEditable(review, questionId);
      validateCustomQuestion(questionText, acceptAdvisory);
      const updated = { ...question, questionText };
      review.questions = review.questions.map((item) =>
        item.questionId === questionId ? updated : item,
      );
      return updated;
    },
    async remove({ reviewId, questionId, signal }) {
      await wait(signal);
      failOnce('remove', { status: 500, code: 'INTERNAL_ERROR' });
      const review = getOrCreateReview(reviewId);
      findEditable(review, questionId);
      review.questions = review.questions.filter((item) => item.questionId !== questionId);
    },
    async confirm({ reviewId, questionIds, signal }) {
      await wait(signal);
      failOnce('save', { status: 502, code: 'AI_CALL_FAILED' });
      const review = getOrCreateReview(reviewId);
      if (scenario === 'numeric') {
        if (
          !questionIds.length ||
          questionIds.some((id) => !review.questions.some((question) => question.questionId === id))
        ) {
          throw { status: 400, code: 'INVALID_INPUT' };
        }
        const previous = getNumericReview(reviewId);
        if (previous.runs[1]) throw { status: 409, code: 'INVALID_REVIEW_STATUS' };
        const approvedIds = previous.approvedIds.filter((id) => questionIds.includes(id));
        updateNumericReview(reviewId, { selection: [...questionIds], approvedIds });
        review.questions = review.questions.map((question) => ({
          ...question,
          status: approvedIds.includes(question.questionId)
            ? 'APPROVED'
            : questionIds.includes(question.questionId)
              ? 'SELECTED'
              : 'DRAFT',
        }));
        review.currentStep = 'ANSWER_APPROVE';
        return { reviewId, currentStep: review.currentStep, selectedCount: questionIds.length };
      }
      if (review.currentStep !== 'QUESTION_SELECT')
        throw { status: 409, code: 'INVALID_REVIEW_STATUS' };
      review.questions = review.questions.map((question) => ({
        ...question,
        referenceAnswer: questionIds.includes(question.questionId)
          ? (question.referenceAnswer ?? (question.sourceType === 'CASE_BASED' ? 'NO' : 'YES'))
          : null,
        aiReferenceAnswer: questionIds.includes(question.questionId)
          ? (question.aiReferenceAnswer ?? (question.sourceType === 'CASE_BASED' ? 'NO' : 'YES'))
          : null,
        status: questionIds.includes(question.questionId)
          ? question.status === 'APPROVED'
            ? 'APPROVED'
            : 'SELECTED'
          : 'DRAFT',
      }));
      review.currentStep = 'ANSWER_APPROVE';
      if (scenario === 'response-lost') throw { status: null, code: 'ERR_NETWORK' };
      return { reviewId, currentStep: review.currentStep, selectedCount: questionIds.length };
    },
    async getReview({ reviewId, signal }) {
      await wait(signal);
      return { reviewId, currentStep: getOrCreateReview(reviewId).currentStep };
    },
  };
}
