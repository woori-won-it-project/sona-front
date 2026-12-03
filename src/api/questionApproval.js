import client from './client';
import { questionSelectionApi } from './questionSelection';
import { correctOptionKey } from '@/pages/questionApprovalState';

const questionsPath = (id) => '/reviews/' + encodeURIComponent(id) + '/questions';

/**
 * 서버 문항은 숫자형 3지선다다. 답은 보기 키(A·B·C)이고, 정답 표시된 보기가 승인 전에는 AI 답, 승인 후에는 확정 답이다.
 * 화면은 기존처럼 referenceAnswer 하나로 다루도록 보기 키를 넣어 준다.
 */
export function toApprovalDetail(detail) {
  if (!detail || !Array.isArray(detail.options) || detail.options.length === 0) return detail;
  return { ...detail, referenceAnswer: correctOptionKey(detail) ?? detail.referenceAnswer };
}

export const questionApprovalApi = {
  getReview: questionSelectionApi.getReview,
  list: questionSelectionApi.list,
  async detail(input) {
    return toApprovalDetail(await questionSelectionApi.evidence(input));
  },
  /** POST /questions/{id}/approve {correctOptionKey} → {questionId, correctOptionKey, status, ...} */
  async approve({ questionId, referenceAnswer }) {
    // 서버 승인은 보기 키만 받는다 (예/아니요는 개발 목업 전용)
    if (!['A', 'B', 'C'].includes(referenceAnswer)) throw { code: 'INVALID_INPUT' };
    const { data } = await client.post(
      '/questions/' + encodeURIComponent(questionId) + '/approve',
      { correctOptionKey: referenceAnswer },
    );
    const result = data.data;
    return result && { ...result, referenceAnswer: result.correctOptionKey };
  },
  async complete({ reviewId }) {
    const { data } = await client.post(questionsPath(reviewId) + '/approval');
    return data.data;
  },
  async back({ reviewId }) {
    const { data } = await client.post(questionsPath(reviewId) + '/back');
    return data.data;
  },
};
