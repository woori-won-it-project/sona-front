import { canDeleteReview } from '@/pages/reviewHomeState';
import { createMockDocumentRegistrationApi } from './documentRegistration';
import { getMockQuestionStep, removeMockQuestionReview } from './questionSelection';
import { getMockAnalysis, removeMockAnalysis } from './analysisProgress';
import { getMockApprovalPreviewStep } from './questionApproval';
import {
  getNumericReview,
  listNumericRegistrations,
  numericRunStage,
  removeNumericReview,
} from './numericReview';

function sample(reviewId, filename, currentStep, status = 'IN_PROGRESS', progress) {
  return { reviewId, filename, documentType: 'PRODUCT_GUIDE', currentStep, status, progress };
}

const completed = Array.from({ length: 8 }, (_, index) =>
  sample(201 + index, `예시 상품설명서_${index + 1}.pdf`, 'REPORT', 'COMPLETED'),
);
const active = [
  sample(1, '예시 상품설명서.pdf', 'DOC_UPLOAD', 'IN_PROGRESS', 50),
  sample(102, '예시 암치료 안내장.pdf', 'ANSWER_APPROVE', 'IN_PROGRESS', 75),
  sample(103, '예시 검증 문서.pdf', 'QUESTION_SELECT', 'IN_PROGRESS'),
];
const persona = sample(104, '예시 페르소나 검수.pdf', 'PERSONA_SELECT');
const analyzing = sample(10005, '예시 자동차보험_상품설명서.pdf', 'ANALYZING', 'IN_PROGRESS', 35);
const experimenting = sample(
  10006,
  '예시 여행보험_상품설명서.pdf',
  'EXPERIMENT',
  'IN_PROGRESS',
  90,
);
const completedExperiment = {
  ...experimenting,
  status: 'COMPLETED',
  currentStep: 'REPORT',
  progress: 100,
};
const completedPolicy = {
  ...sample(10007, '예시 여행보험_약관.pdf', 'REPORT', 'COMPLETED'),
  documentType: 'TERMS',
};
const removedByScenario = new Map();

export function isMockReviewRemoved(reviewId, scenario) {
  return removedByScenario.get(scenario)?.has(Number(reviewId)) ?? false;
}

export function createMockReviewHomeApi(scenario) {
  const documents = createMockDocumentRegistrationApi();
  const removed = removedByScenario.get(scenario) ?? new Set();
  removedByScenario.set(scenario, removed);
  let fail = scenario === 'list-error';

  async function list({ signal } = {}) {
    await new Promise((resolve) => setTimeout(resolve, 180));
    signal?.throwIfAborted();
    if (fail) {
      fail = false;
      throw { message: '검수 목록을 불러오지 못했습니다.' };
    }
    const saved = [
      ...new Map(
        [...listNumericRegistrations(), ...documents.listReviews()].map((review) => [
          review.reviewId,
          review,
        ]),
      ).values(),
    ];
    const registered = saved
      .filter((review) => review.reviewId !== 1)
      .map((review) => {
        const guide = review.documents?.find(
          (document) => document.documentType === 'PRODUCT_GUIDE' && document.version === 1,
        );
        return sample(
          review.reviewId,
          guide?.filename ?? null,
          review.currentStep,
          'IN_PROGRESS',
          50,
        );
      });
    const examples =
      scenario === 'empty'
        ? []
        : active.filter(
            (review) =>
              review.reviewId !== 1 || saved.some((entry) => entry.reviewId === review.reviewId),
          );
    const recheck = scenario === 'recheck' || scenario === 'recheck-completed';
    const additional = recheck ? [persona, analyzing] : scenario === 'persona' ? [persona] : [];
    if (scenario === 'recheck') additional.push(experimenting);
    const history = recheck
      ? [completedPolicy, ...completed]
      : scenario === 'delete-last'
        ? completed.slice(0, 1)
        : completed;
    const rows = [...examples, ...registered, ...additional].map((review) => {
      const snapshot = getMockAnalysis(review.reviewId);
      const current = snapshot ? { ...review, ...snapshot, progress: snapshot.progress } : review;
      const numeric = getNumericReview(review.reviewId);
      if (numeric.registered) {
        const currentStep = numericRunStage(numeric) ?? current.currentStep;
        return {
          ...current,
          currentStep,
          numeric: true,
          status: currentStep === 'REPORT' ? 'COMPLETED' : 'IN_PROGRESS',
        };
      }
      if (!['QUESTION_SELECT', 'ANSWER_APPROVE'].includes(current.currentStep)) return current;
      const currentStep =
        getMockQuestionStep(current.reviewId) ??
        getMockApprovalPreviewStep(current.reviewId) ??
        current.currentStep;
      return {
        ...current,
        currentStep,
        progress: currentStep === 'ANSWER_APPROVE' ? 75 : undefined,
      };
    });
    const finished = scenario === 'recheck-completed' ? [completedExperiment, ...history] : history;
    return [...rows, ...finished].filter((review) => !removed.has(review.reviewId));
  }

  async function getReview({ reviewId }) {
    const review = (await list()).find((item) => item.reviewId === reviewId);
    if (!review) throw { status: 404, code: 'NOT_FOUND' };
    return scenario === 'delete-active-experiment' && review.status === 'COMPLETED'
      ? { ...review, activeExperiment: { experimentId: 2, experimentType: 'RERUN' } }
      : review;
  }

  return {
    list,
    getReview,
    async remove(reviewId) {
      const review = await getReview({ reviewId });
      if (!canDeleteReview(review) || scenario === 'delete-error') {
        throw { status: 409, message: '진행 중인 작업이 있어 검수를 삭제할 수 없습니다.' };
      }
      if (scenario === 'delete-network-error')
        throw { status: null, message: '서버에 연결할 수 없습니다.' };
      removed.add(reviewId);
      documents.removeReview(reviewId);
      removeMockQuestionReview(reviewId);
      removeMockAnalysis(reviewId);
      removeNumericReview(reviewId);
      if (scenario === 'delete-not-found') throw { status: 404 };
      if (scenario === 'delete-response-lost') throw { status: null };
    },
    async logout() {},
  };
}
