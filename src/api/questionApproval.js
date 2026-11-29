import client from './client';
import { questionSelectionApi } from './questionSelection';

const questionsPath = (id) => '/reviews/' + encodeURIComponent(id) + '/questions';

export const questionApprovalApi = {
  getReview: questionSelectionApi.getReview,
  list: questionSelectionApi.list,
  detail: questionSelectionApi.evidence,
  async approve({ questionId, referenceAnswer }) {
    const { data } = await client.post(
      '/questions/' + encodeURIComponent(questionId) + '/approve',
      {
        referenceAnswer,
      },
    );
    return data.data;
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
