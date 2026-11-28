import client from './client';
import { documentRegistrationApi } from './documentRegistration';
import { questionSelectionApi } from './questionSelection';

export const analysisProgressApi = {
  getReview: documentRegistrationApi.getReview,
  listQuestions: questionSelectionApi.list,
  async start({ reviewId }) {
    const { data, status } = await client.post(
      '/reviews/' + encodeURIComponent(reviewId) + '/analysis',
    );
    const result = data?.data;
    if (
      status !== 200 ||
      result?.reviewId !== Number(reviewId) ||
      result.currentStep !== 'QUESTION_SELECT'
    ) {
      throw { code: 'ANALYSIS_RESPONSE_UNCONFIRMED' };
    }
    return result;
  },
};
