import client from './client';

/** 만드는 중 상세를 다시 읽는 간격 (sona-server #114 비동기) */
export const REVISION_POLL_MS = 2000;

const base = (experimentId) => `/experiments/${encodeURIComponent(experimentId)}`;

function assertExperiment(data, experimentId) {
  if (!data || String(data.experimentId) !== String(experimentId)) {
    throw { code: 'REVISION_CONTEXT_MISMATCH' };
  }
  return data;
}

/** 수정 제안 작업 상태 (sona-server #114). 이 셋이면 아직 만드는 중 */
const ACTIVE_JOBS = ['PENDING', 'QUEUED', 'RUNNING'];
export const isRevisionJobActive = (status) => ACTIVE_JOBS.includes(status);

/** 만들기 작업 상태를 화면 상태로: 만드는 중 processing / 실패 failed / 그 밖은 제안 유무 */
export function revisionState(generation, suggestion) {
  if (isRevisionJobActive(generation?.status)) return 'processing';
  if (generation?.status === 'FAILED') return 'failed';
  return suggestion ? 'saved' : 'idle';
}

/** 서버 목록 한 줄 → 09.1 문항 카드 */
export function toRevisionQuestion(item) {
  return {
    questionId: String(item.questionId),
    number: item.number,
    title: item.title ?? null,
    questionText: item.questionText,
    level: item.level,
    accuracy: item.accuracy,
    needsRevision: Boolean(item.needsRevision),
    suggested: Boolean(item.suggested),
    changeType: item.changeType ?? null,
    generationStatus: item.generationStatus ?? null,
    generating: isRevisionJobActive(item.generationStatus),
    ...(item.sourceAvailable ? {} : { sourceUnavailableReason: 'EXCERPT_UNAVAILABLE' }),
  };
}

/** 서버 상세 → 09.2 화면 모델 (개발 목업과 같은 모양) */
export function toRevisionDetail(data) {
  const { source, suggestion, generation } = data;
  return {
    question: {
      questionId: String(data.questionId),
      number: data.number,
      title: data.title ?? null,
      questionText: data.questionText,
      correctAnswer: data.correctAnswer ?? null,
      level: data.level,
      accuracy: data.accuracy,
    },
    personaCount: data.personaCount,
    // 수정 제안 진단: 틀린 원인별 인원, 가장 많이 고른 오답
    causes: data.causes ?? null,
    misread: data.misread ?? null,
    original: source
      ? {
          text: source.text,
          filename: source.filename ?? null,
          page: source.page ?? null,
          documentId: source.documentId,
          version: source.version,
          aside: Boolean(source.aside),
          readCount: source.readCount ?? null,
        }
      : null,
    sourceUnavailableReason: source ? null : 'EXCERPT_UNAVAILABLE',
    nextVersion: source?.version != null ? source.version + 1 : null,
    // FAILED 여도 이전 제안(suggestion)은 그대로 보여 준다
    state: revisionState(generation, suggestion),
    failureCode: generation?.status === 'FAILED' ? (generation.failureCode ?? null) : null,
    jobId: generation?.jobId ?? null,
    suggestion: suggestion
      ? {
          suggestionId: String(suggestion.suggestionId),
          originalText: suggestion.originalText ?? source?.text ?? '',
          text: suggestion.text,
          reason: suggestion.reason,
          changeType: suggestion.changeType ?? null,
          changes: suggestion.changes ?? [],
          checks: [],
        }
      : null,
  };
}

/** 09 수정 제안 (sona-server #56). 제안은 보여 주기만 하고 원본 문서는 바꾸지 않는다 */
export const documentRevisionApi = {
  async getContext({ experimentId, signal }) {
    const { data } = await client.get(`${base(experimentId)}/revisions`, { signal });
    const list = assertExperiment(data?.data, experimentId);
    if (!Array.isArray(list.questions)) throw { code: 'REVISION_QUESTIONS_UNAVAILABLE' };
    return {
      available: true,
      personaCount: list.personaCount,
      questions: list.questions.map(toRevisionQuestion),
    };
  },
  async getDetail({ experimentId, questionId, signal }) {
    const { data } = await client.get(
      `${base(experimentId)}/questions/${encodeURIComponent(questionId)}/revision`,
      { signal },
    );
    return toRevisionDetail(assertExperiment(data?.data, experimentId));
  },
  /** 일괄 접수는 한 번에 보내고, 각 문항 결과는 기존 조회 API에서 확인한다. */
  async generateBulk({ experimentId, items }) {
    const { data, status } = await client.post(`${base(experimentId)}/revisions/bulk`, { items });
    const results = data?.data?.items;
    const remaining = new Set(items.map(({ questionId }) => String(questionId)));

    if (
      status !== 202 ||
      !Array.isArray(results) ||
      results.length !== remaining.size ||
      results.some((item) => !item?.outcome || !remaining.delete(String(item.questionId)))
    ) {
      throw { code: 'REVISION_RESPONSE_UNCONFIRMED' };
    }

    return results.map((item) => ({ ...item, questionId: String(item.questionId) }));
  },
  /**
   * 만들기 접수 (sona-server #114): 202 { jobId, questionId, status }. 결과는 상세 GET 의 generation.status 를 폴링해 본다.
   * 같은 문항에 진행 중 작업이 있으면 서버가 그 작업을 돌려준다. 접수 직후 상세를 다시 읽어 화면 상태(processing 등)를 돌려준다.
   */
  async generate({ experimentId, questionId, signal }) {
    const { data, status } = await client.post(
      `${base(experimentId)}/questions/${encodeURIComponent(questionId)}/revision`,
    );
    const job = data?.data;
    if (status !== 202 || !job?.jobId || String(job.questionId) !== String(questionId)) {
      throw { code: 'REVISION_RESPONSE_UNCONFIRMED' };
    }
    return documentRevisionApi.getDetail({ experimentId, questionId, signal });
  },
};
