import client from './client';

/** AI 가 수정 제안을 만들고 코드 검사로 다시 만들 수도 있어 일반 요청보다 오래 기다린다 */
const GENERATE_TIMEOUT = 120_000;

const base = (experimentId) => `/experiments/${encodeURIComponent(experimentId)}`;

function assertExperiment(data, experimentId) {
  if (!data || String(data.experimentId) !== String(experimentId)) {
    throw { code: 'REVISION_CONTEXT_MISMATCH' };
  }
  return data;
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
    ...(item.sourceAvailable ? {} : { sourceUnavailableReason: 'EXCERPT_UNAVAILABLE' }),
  };
}

/** 서버 상세 → 09.2 화면 모델 (개발 목업과 같은 모양) */
export function toRevisionDetail(data) {
  const { source, suggestion } = data;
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
    state: suggestion ? 'saved' : 'idle',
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
  async generate({ experimentId, questionId }) {
    const { data } = await client.post(
      `${base(experimentId)}/questions/${encodeURIComponent(questionId)}/revision`,
      undefined,
      { timeout: GENERATE_TIMEOUT },
    );
    return toRevisionDetail(assertExperiment(data?.data, experimentId));
  },
};
