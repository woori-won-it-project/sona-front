import client from './client';
import { documentRegistrationApi } from './documentRegistration';

/** 직접 작성 질문은 서버가 AI 로 검증하고 보기를 만들어 일반 요청보다 오래 걸린다 */
const WRITE_TIMEOUT = 120_000;
const writeOptions = (signal) => ({
  signal,
  timeout: WRITE_TIMEOUT,
  headers: { Prefer: 'respond-async' },
});
const reviewQuestions = (id) => '/reviews/' + encodeURIComponent(id) + '/questions';
const questionPath = (id) => '/questions/' + encodeURIComponent(id);

export const questionSelectionApi = {
  async prepareSelection({ reviewId, signal }) {
    const review = await documentRegistrationApi.getReview({ reviewId, signal });
    if (review?.reviewId !== Number(reviewId)) throw { code: 'INVALID_REVIEW_STATUS' };
    if (review.currentStep === 'QUESTION_SELECT') return false;
    if (!['ANSWER_APPROVE', 'PERSONA_SELECT'].includes(review.currentStep))
      throw { code: 'INVALID_REVIEW_STATUS' };
    try {
      const { data } = await client.post(reviewQuestions(reviewId) + '/back', undefined, {
        signal,
      });
      if (data?.data?.reviewId !== Number(reviewId) || data.data.currentStep !== 'QUESTION_SELECT')
        throw { code: 'SELECTION_RETURN_UNCONFIRMED' };
    } catch (error) {
      if (error.status && error.code !== 'REVIEW_PROCESSING') throw error;
      const latest = await documentRegistrationApi.getReview({ reviewId, signal });
      if (latest?.reviewId !== Number(reviewId) || latest.currentStep !== 'QUESTION_SELECT')
        throw error;
    }
    return true;
  },
  async list({ reviewId, signal }) {
    const { data } = await client.get(reviewQuestions(reviewId), { signal });
    return data.data;
  },
  async evidence({ questionId, signal }) {
    const { data } = await client.get(questionPath(questionId), { signal });
    return data.data;
  },
  async create({ reviewId, questionText, signal }) {
    const { data, status } = await client.post(
      reviewQuestions(reviewId),
      { questionText },
      writeOptions(signal),
    );
    return status === 202 ? { jobId: data?.data?.jobId ?? null } : data?.data;
  },
  async update({ questionId, questionText, signal }) {
    const { data, status } = await client.patch(
      questionPath(questionId),
      { questionText },
      writeOptions(signal),
    );
    return status === 202 ? { jobId: data?.data?.jobId ?? null } : data?.data;
  },
  async getJob({ jobId, signal }) {
    const { data } = await client.get('/questions/jobs/' + encodeURIComponent(jobId), { signal });
    return data?.data;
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
