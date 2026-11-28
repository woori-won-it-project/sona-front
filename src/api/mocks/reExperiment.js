const memory = new Map();
const initial = {
  experimentId: '1',
  questions: [
    { questionId: 1, referenceAnswer: 'NO' },
    { questionId: 2, referenceAnswer: 'YES' },
    { questionId: 3, referenceAnswer: 'YES' },
  ],
  personaIds: ['P01', 'P02', 'P03'],
  settings: { promptVersion: 1, modelPreset: 'A' },
  documents: [
    { documentId: 'terms-1', documentType: 'TERMS', version: 1 },
    { documentId: 'guide-1', documentType: 'PRODUCT_GUIDE', version: 1 },
  ],
  resultsSaved: true,
};

export function createMockReExperimentApi(scenario, { storage, now = Date.now } = {}) {
  const key = ({ reviewId, experimentId, documentVersion }) =>
    'sona:mock-rerun:' + JSON.stringify([scenario, reviewId, experimentId, documentVersion]);

  function read(scope) {
    try {
      return (
        memory.get(key(scope)) ??
        JSON.parse((storage ?? globalThis.sessionStorage)?.getItem(key(scope)) ?? 'null')
      );
    } catch {
      return memory.get(key(scope)) ?? null;
    }
  }

  function write(scope, run) {
    try {
      const persistence = storage ?? globalThis.sessionStorage;
      if (persistence) {
        persistence.setItem(key(scope), JSON.stringify(run));
        memory.delete(key(scope));
        return;
      }
    } catch {
      // Continue in memory if session storage is unavailable.
    }
    memory.set(key(scope), run);
  }

  function status(run) {
    const elapsed = Math.max(0, now() - run.startedAt);
    const fails = run.attempt === 1 && ['failed', 'retry-response-lost'].includes(scenario);
    const failed = fails && elapsed >= 1600;
    const completed = !fails && elapsed >= 6800;
    const resultsSaved = completed && elapsed >= 7800;
    const participantCount = run.conditions.personaIds.length;
    const total = participantCount * run.conditions.questions.length;
    const observedElapsed = failed ? 1600 : elapsed;
    const completedResponses = Math.min(total, Math.floor(observedElapsed / 700));
    return {
      ...run,
      status: failed ? 'FAILED' : completed ? 'COMPLETED' : 'RUNNING',
      retryable: failed,
      resultsSaved,
      participantCount,
      completedResponses: scenario === 'unknown-progress' ? null : completedResponses,
      totalResponses: scenario === 'unknown-progress' ? null : total,
    };
  }

  function getExperiment(scope) {
    const run = read(scope);
    if (!run) throw { code: 'RERUN_HANDOFF_REQUIRED' };
    return status(run);
  }

  return {
    getExperiment,
    registerAndStart(scope) {
      if (scenario === 'no-document') throw { code: 'REVISED_DOCUMENT_REQUIRED' };
      if (read(scope)) return getExperiment(scope);
      const document = {
        documentId: `guide-${scope.documentVersion}`,
        documentType: 'PRODUCT_GUIDE',
        version: Number(scope.documentVersion),
      };
      const run = {
        ...scope,
        documentId: document.documentId,
        parentExperimentId: initial.experimentId,
        initial,
        conditions: {
          questions: initial.questions,
          personaIds: initial.personaIds,
          settings: initial.settings,
          documents: initial.documents.map((item) =>
            item.documentType === 'PRODUCT_GUIDE' ? document : item,
          ),
        },
        startedAt: now(),
        attempt: 1,
      };
      write(scope, run);
      return status(run);
    },
    async retryExperiment(scope) {
      const previous = getExperiment(scope);
      if (!previous.retryable) throw { code: 'EXPERIMENT_RETRY_UNAVAILABLE' };
      const run = { ...read(scope), startedAt: now(), attempt: previous.attempt + 1 };
      write(scope, run);
      if (scenario === 'retry-response-lost') throw { code: 'ERR_NETWORK' };
      return status(run);
    },
  };
}
