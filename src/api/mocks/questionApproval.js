import { approvalTargets, isReferenceAnswer } from '@/pages/questionApprovalState';
import { mockPersonaApprovalQuestions } from './personaExperiment';
import {
  createMockQuestionSelectionApi,
  getMockQuestionReview,
  setMockQuestionReview,
} from './questionSelection';

const fixtures = [
  {
    questionId: 1,
    title: '암주요치료비 지급 조건',
    sourceType: 'CASE_BASED',
    questionText: '암 진단만으로 암주요치료비를 받을 수 있나요?',
    aiReferenceAnswer: 'NO',
    referenceAnswerReason: '가상 약관에서는 진단 외에 정해진 주요치료가 필요합니다.',
  },
  {
    questionId: 2,
    title: '면역력 강화 치료의 제외',
    sourceType: 'MISUNDERSTANDING',
    questionText: '면역력 강화 치료는 암 주요치료에서 제외되나요?',
    aiReferenceAnswer: 'YES',
    referenceAnswerReason: '가상 약관에서는 예시 면역력 강화 치료가 제외됩니다.',
  },
  {
    questionId: 3,
    title: '직접 작성 질문',
    sourceType: 'MANUAL',
    questionText: '전액본인부담 항암방사선치료도 비급여 암 주요치료에 포함되나요?',
    aiReferenceAnswer: 'YES',
    referenceAnswerReason: '가상 문서에서는 두 비용 항목을 예시 보장 범위에 포함합니다.',
  },
];

const preview = new Map();
const previewKey = (id, scenario) => JSON.stringify([String(id), scenario]);
const storageKey = (key) => 'sona:mock-question-approval:' + key;

export function getMockApprovalPreviewStep(reviewId, scenario = null) {
  const key = previewKey(reviewId, scenario);
  const inMemory = preview.get(key)?.currentStep;
  if (inMemory) return inMemory;
  try {
    return JSON.parse(globalThis.sessionStorage?.getItem(storageKey(key)) ?? 'null')?.currentStep;
  } catch {
    return undefined;
  }
}

function previewReview(id, scenario) {
  const key = previewKey(id, scenario);
  if (preview.has(key)) return preview.get(key);
  const questions = scenario === 'empty' ? [] : [...fixtures];
  if (scenario === 'many') {
    for (let i = 4; i <= 10; i++) {
      questions.push({ ...fixtures[1], questionId: i, title: '가상 검토 조건 ' + i });
    }
  }
  let stored;
  try {
    stored = JSON.parse(globalThis.sessionStorage?.getItem(storageKey(key)) ?? 'null');
  } catch {
    // The preview also works with memory only.
  }
  const review = {
    currentStep: stored?.currentStep ?? 'ANSWER_APPROVE',
    questions: questions.map((question) => {
      const answer = stored?.answers?.[question.questionId];
      return {
        ...question,
        status: answer?.status ?? (scenario === 'complete' ? 'APPROVED' : 'SELECTED'),
        referenceAnswer: answer?.referenceAnswer ?? question.aiReferenceAnswer,
      };
    }),
  };
  preview.set(key, review);
  return review;
}

function persistPreview(id, scenario, review) {
  try {
    globalThis.sessionStorage?.setItem(
      storageKey(previewKey(id, scenario)),
      JSON.stringify({
        currentStep: review.currentStep,
        answers: Object.fromEntries(
          review.questions.map(({ questionId, status, referenceAnswer }) => [
            questionId,
            { status, referenceAnswer },
          ]),
        ),
      }),
    );
  } catch {
    // Only synthetic fixture state is persisted.
  }
}

export function questionApprovalMockContext(search, reviewId) {
  const params = new URLSearchParams(search);
  const questionScenario = params.get('questionScenario');
  const source =
    params.get('approvalSource') ??
    (getMockQuestionReview(reviewId, questionScenario) ? 'questions' : 'preview');
  return {
    source,
    questionScenario,
    scenario: params.get('approvalScenario') ?? params.get('scenario'),
  };
}

export function createMockQuestionApprovalApi({ source, questionScenario, scenario } = {}) {
  const selection = createMockQuestionSelectionApi(questionScenario ?? null);
  const errors = new Set();
  const shared = source === 'questions';
  // Direct 07 demos share their saved answers with the read-only 06 view.
  const personaQuestions =
    source === 'persona'
      ? mockPersonaApprovalQuestions(scenario).map((question, index) => ({
          ...fixtures[index % fixtures.length],
          ...question,
          title: undefined,
        }))
      : null;
  function get(reviewId) {
    if (personaQuestions) {
      const key = previewKey(reviewId, 'persona:' + scenario);
      if (!preview.has(key))
        preview.set(key, { currentStep: 'PERSONA_SELECT', questions: personaQuestions });
      return preview.get(key);
    }
    if (!shared) return previewReview(reviewId, scenario);
    const review = getMockQuestionReview(reviewId, questionScenario);
    if (!review) throw { status: 404, code: 'NOT_FOUND' };
    return review;
  }

  async function wait(action, signal) {
    await new Promise((resolve) => setTimeout(resolve, 160));
    signal?.throwIfAborted();
    if (scenario === action + '-error' && !errors.has(action)) {
      errors.add(action);
      throw { status: 500, code: 'INTERNAL_ERROR' };
    }
  }

  function store(reviewId, review) {
    if (personaQuestions) {
      preview.set(previewKey(reviewId, 'persona:' + scenario), review);
      return;
    }
    if (!shared) persistPreview(reviewId, scenario, review);
  }

  function selectedQuestion(review, questionId) {
    const question = approvalTargets(review.questions).find(
      (item) => item.questionId === questionId,
    );
    if (!question) throw { status: 404, code: 'NOT_FOUND' };
    return question;
  }

  async function approve({ reviewId, questionId, referenceAnswer }) {
    await wait('approve');
    const review = get(reviewId);
    const question = selectedQuestion(review, questionId);
    if (!['ANSWER_APPROVE', 'PERSONA_SELECT'].includes(review.currentStep)) {
      throw { status: 409, code: 'INVALID_REVIEW_STATUS' };
    }
    if (!isReferenceAnswer(referenceAnswer)) {
      throw { status: 400, code: 'INVALID_INPUT' };
    }
    const updated = {
      ...question,
      referenceAnswer,
      status: 'APPROVED',
    };
    review.questions = review.questions.map((row) =>
      row.questionId === questionId ? updated : row,
    );
    store(reviewId, review);
    return updated;
  }

  return {
    async getReview({ reviewId, signal }) {
      await wait('review', signal);
      return {
        reviewId: Number(reviewId),
        status: 'IN_PROGRESS',
        currentStep: get(reviewId).currentStep,
      };
    },
    async list({ reviewId, signal }) {
      await wait('list', signal);
      return [...get(reviewId).questions];
    },
    async detail({ reviewId, questionId, signal }) {
      await wait('detail', signal);
      const question = selectedQuestion(get(reviewId), questionId);
      if (shared) {
        return selection.evidence({ reviewId, questionId, signal });
      }
      return {
        ...question,
        evidences: [
          {
            evidenceId: questionId,
            documentId: 1,
            filename: '가상 보험약관.pdf',
            clauseNumber: '예시 조항 ' + questionId,
            sourcePage: 30 + questionId,
          },
        ],
      };
    },
    approve,
    async complete({ reviewId }) {
      await wait('complete');
      const review = get(reviewId);
      if (personaQuestions) throw { status: 409, code: 'INVALID_REVIEW_STATUS' };
      const selected = approvalTargets(review.questions);
      const missing = selected.filter(({ status }) => status !== 'APPROVED');
      if (!selected.length || missing.length) {
        throw {
          status: 409,
          code: 'QUESTION_NOT_APPROVED',
          details: { questionIds: missing.map(({ questionId }) => questionId) },
        };
      }
      review.currentStep = 'PERSONA_SELECT';
      store(reviewId, review);
      return {
        reviewId: Number(reviewId),
        currentStep: review.currentStep,
        approvedCount: selected.length,
      };
    },
    async back({ reviewId }) {
      await wait('back');
      const review = get(reviewId);
      if (personaQuestions) throw { status: 409, code: 'INVALID_REVIEW_STATUS' };
      review.currentStep = 'QUESTION_SELECT';
      if (!shared)
        setMockQuestionReview(
          reviewId,
          { ...review, questions: [...review.questions], nextId: 12 },
          questionScenario,
        );
      store(reviewId, review);
      return { reviewId: Number(reviewId), currentStep: review.currentStep };
    },
  };
}
