import client from './client';
import { documentRegistrationApi } from './documentRegistration';
import { questionSelectionApi } from './questionSelection';
import { toApprovalDetail } from './questionApproval';
import { isReferenceAnswer } from '@/pages/questionApprovalState';

export function hasApprovedSelection(questions) {
  const selected = questions.filter(({ status }) => status !== 'DRAFT');
  return selected.length > 0 && selected.every(({ status }) => status === 'APPROVED');
}

export async function readApprovedQuestions(api, { reviewId, questions, signal }) {
  return Promise.all(
    questions
      .filter(({ status }) => status === 'APPROVED')
      .map(async (question) => {
        const detail = await api.getQuestion({ reviewId, questionId: question.questionId, signal });
        if (
          detail?.questionId !== question.questionId ||
          detail.status !== 'APPROVED' ||
          !isReferenceAnswer(detail.referenceAnswer)
        ) {
          throw { code: 'APPROVED_ANSWER_UNAVAILABLE' };
        }
        return { ...question, referenceAnswer: detail.referenceAnswer };
      }),
  );
}

export function createInitialExperimentConditions({ selection, personaIds, questions, documents }) {
  const versionedDocuments = documents.map(({ documentId, documentType, version }) => ({
    documentId,
    documentType,
    version,
  }));
  const originalDocuments = versionedDocuments.filter(({ version }) => version === 1);
  return {
    ...(personaIds
      ? { personaIds: [...new Set(personaIds)] }
      : {
          selection: Object.fromEntries(
            Object.entries(selection).map(([key, values]) => [key, [...values]]),
          ),
        }),
    questions: questions.map(({ questionId, questionText, referenceAnswer }) => ({
      questionId,
      questionText,
      referenceAnswer,
    })),
    originalDocuments,
    revisedDocuments: versionedDocuments.filter(({ version }) => version > 1),
    targetDocuments: originalDocuments,
    settings: { experimentType: 'INITIAL' },
  };
}

// Live API for issue #13. Persona writes and experiment start depend on a server contract.
export const personaExperimentApi = {
  async listPersonas({ signal }) {
    const { data } = await client.get('/personas', { signal });
    if (!Array.isArray(data?.data)) throw { code: 'PERSONA_CATALOG_UNAVAILABLE' };
    return data.data;
  },
  getReview: documentRegistrationApi.getReview,
  listQuestions: questionSelectionApi.list,
  // 서버 문항은 숫자형 3지선다라 승인된 답이 보기 키(A·B·C)다. 06 승인 화면과 같은 방식으로 읽는다 (이슈 #59)
  async getQuestion(input) {
    return toApprovalDetail(await questionSelectionApi.evidence(input));
  },
  async getExperiment({ experimentId, signal }) {
    const { data } = await client.get('/experiments/' + encodeURIComponent(experimentId), {
      signal,
    });
    const { status, completedResponses, totalResponses } = data.data;
    // The current read contract does not confirm that the report is ready.
    return { status, completedResponses, totalResponses, resultsSaved: null };
  },
};
