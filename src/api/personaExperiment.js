import client from './client';
import { documentRegistrationApi } from './documentRegistration';
import { questionSelectionApi } from './questionSelection';
import { toApprovalDetail } from './questionApproval';
import { isReferenceAnswer } from '@/pages/questionApprovalState';

const START_TIMEOUT = 120_000;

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
    const { status, completedResponses, totalResponses, personaIds, completedPersonaIds } =
      data.data;
    // The current read contract does not confirm that the report is ready.
    return {
      status,
      completedResponses,
      totalResponses,
      // 진행 표 (이슈 #149): 이 실험의 페르소나와 풀이를 마친 페르소나 (sona-server #151)
      personaIds: Array.isArray(personaIds) ? personaIds : [],
      completedPersonaIds: Array.isArray(completedPersonaIds) ? completedPersonaIds : [],
      resultsSaved: null,
    };
  },
  /** 07 첫 실험 상태: COMPLETED 면 리포트 조회로 결과 저장을 확인한다 (11 재실험과 같은 방식) */
  async getInitialExperiment({ reviewId, experimentId, signal }) {
    const status = await personaExperimentApi.getExperiment({ experimentId, signal });
    if (status.status !== 'COMPLETED') return status;
    try {
      const { data } = await client.get(
        '/experiments/' + encodeURIComponent(experimentId) + '/report',
        { signal },
      );
      const report = data.data;
      if (
        String(report.experimentId) !== String(experimentId) ||
        String(report.reviewId) !== String(reviewId)
      ) {
        throw { code: 'EXPERIMENT_CONTEXT_MISMATCH' };
      }
      return { ...status, resultsSaved: true };
    } catch (error) {
      if (!['REPORT_NOT_READY', 'EXPERIMENT_NOT_COMPLETED'].includes(error?.code)) throw error;
      return status;
    }
  },
  /**
   * 07 실험 시작 (이슈 #59 후속): 고른 페르소나를 저장하고 첫 실험을 시작한다.
   * 서버는 시작 전에 설명서 PDF 에서 페르소나가 읽을 글을 만들 수 있어(sona-server #91) 일반 요청보다 오래 걸린다.
   */
  async startExperiment({ reviewId, conditions }) {
    const base = '/reviews/' + encodeURIComponent(reviewId);
    await client.put(base + '/personas', { personaIds: conditions.personaIds });
    const { data } = await client.post(
      base + '/experiments',
      { experimentType: 'INITIAL', parentExperimentId: null },
      { timeout: START_TIMEOUT },
    );
    return data.data;
  },
  /** 실패한 첫 실험은 같은 조건으로 첫 실험을 다시 시작한다 (서버는 실패한 첫 실험이 있어도 새 첫 실험을 허용) */
  async retryExperiment({ reviewId }) {
    const { data } = await client.post(
      '/reviews/' + encodeURIComponent(reviewId) + '/experiments',
      { experimentType: 'INITIAL', parentExperimentId: null },
      { timeout: START_TIMEOUT },
    );
    return data.data;
  },
};
