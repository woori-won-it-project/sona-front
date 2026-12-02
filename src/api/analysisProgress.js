import client from './client';
import { documentRegistrationApi } from './documentRegistration';
import { questionSelectionApi } from './questionSelection';
import { isAcceptedAnalysis } from '@/pages/analysisProgressState';

export const analysisProgressApi = {
  getReview: documentRegistrationApi.getReview,
  listQuestions: questionSelectionApi.list,
  /**
   * 문서 분석 접수 (sona-server #95·#108): 202 { reviewId, currentStep: 'ANALYZING' }.
   * 완료(QUESTION_SELECT)·실패(DOC_UPLOAD)는 검수 상세 GET /reviews/{id} 를 폴링해 확인한다.
   */
  async start({ reviewId }) {
    const { data, status } = await client.post(
      '/reviews/' + encodeURIComponent(reviewId) + '/analysis',
    );
    const result = data?.data;
    if (!isAcceptedAnalysis(status, result, reviewId)) {
      throw { code: 'ANALYSIS_RESPONSE_UNCONFIRMED' };
    }
    return result;
  },
};
