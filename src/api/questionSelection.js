import client from './client';
import { documentRegistrationApi } from './documentRegistration';

/** 직접 작성 질문은 서버가 AI 로 검증하고 보기를 만들어 일반 요청보다 오래 걸린다 */
const WRITE_TIMEOUT = 120_000;
const reviewQuestions = (id) => '/reviews/' + encodeURIComponent(id) + '/questions';
const questionPath = (id) => '/questions/' + encodeURIComponent(id);

export const questionSelectionApi = {
  async list({ reviewId, signal }) {
    const { data } = await client.get(reviewQuestions(reviewId), { signal });
    return data.data;
  },
  async evidence({ questionId, signal }) {
    const { data } = await client.get(questionPath(questionId), { signal });
    return data.data;
  },
  async create({ reviewId, questionText, signal }) {
    const { data } = await client.post(
      reviewQuestions(reviewId),
      { questionText },
      { signal, timeout: WRITE_TIMEOUT },
    );
    return data.data;
  },
  async update({ questionId, questionText, signal }) {
    const { data } = await client.patch(
      questionPath(questionId),
      { questionText },
      { signal, timeout: WRITE_TIMEOUT },
    );
    return data.data;
  },
  async remove({ questionId, signal }) {
    await client.delete(questionPath(questionId), { signal });
  },
  async confirm({ reviewId, questionIds, signal }) {
    const { data } = await client.put(
      reviewQuestions(reviewId) + '/selection',
      { questionIds },
      { signal },
    );
    return data.data;
  },
  getReview: documentRegistrationApi.getReview,
};
