const memory = new Map();
const runPrefix = 'sona:mock-rerun:';
const mockResultSaveDelay = 7800;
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
    runPrefix + JSON.stringify([scenario ?? null, reviewId, experimentId, documentVersion]);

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
        const { snapshot, ...metadata } = run;
        // User-authored persona questions and answers follow the original 07 memory-only policy.
        if (snapshot?.memoryOnly) {
          const identifiers = (conditions) => ({
            ...conditions,
            questions: conditions.questions.map(({ questionId }) => ({ questionId })),
            documents: conditions.documents.map(({ documentId, documentType, version }) => ({
              documentId,
              documentType,
              version,
            })),
          });
          persistence.setItem(
            key(scope),
            JSON.stringify({
              ...metadata,
              initial: identifiers(run.initial),
              conditions: identifiers(run.conditions),
            }),
          );
          memory.set(key(scope), run);
        } else {
          persistence.setItem(key(scope), JSON.stringify(run));
          memory.delete(key(scope));
        }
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
    const resultsSaved = completed && elapsed >= mockResultSaveDelay;
    const participantCount = run.conditions.personaIds.length;
    const total = participantCount * run.conditions.questions.length;
    const observedElapsed = failed ? 1600 : elapsed;
    const completedResponses = Math.min(total, Math.floor(observedElapsed / 700));
    return {
      ...run,
      status: failed ? 'FAILED' : completed ? 'COMPLETED' : 'RUNNING',
      retryable: failed,
      resultsSaved,
      progressTimeline:
        scenario === 'unknown-progress'
          ? null
          : {
              startedAt: run.startedAt,
              duration: mockResultSaveDelay,
              stoppedAt: failed ? run.startedAt + observedElapsed : null,
            },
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
    listExperiments(reviewId) {
      const keys = new Set(memory.keys());
      try {
        const persistence = storage ?? globalThis.sessionStorage;
        for (let index = 0; index < (persistence?.length ?? 0); index++) {
          keys.add(persistence.key(index));
        }
      } catch {
        // Runs registered without session storage are still available in memory.
      }
      return [...keys].flatMap((entry) => {
        if (!entry?.startsWith(runPrefix)) return [];
        try {
          const [savedScenario, savedReview, experimentId, documentVersion] = JSON.parse(
            entry.slice(runPrefix.length),
          );
          if (savedScenario !== (scenario ?? null) || savedReview !== reviewId) return [];
          const run = read({ reviewId, experimentId, documentVersion });
          return run ? [status(run)] : [];
        } catch {
          return [];
        }
      });
    },
    registerAndStart(scope, parentExperimentId = initial.experimentId, snapshot) {
      if (scenario === 'no-document') throw { code: 'REVISED_DOCUMENT_REQUIRED' };
      if (read(scope)) return getExperiment(scope);
      const document = {
        documentId: `guide-${scope.documentVersion}`,
        documentType: 'PRODUCT_GUIDE',
        version: Number(scope.documentVersion),
      };
      const parent = snapshot
        ? {
            ...initial,
            questions: snapshot.report.questionSummaries.map(({ questionId, referenceAnswer }) => ({
              questionId,
              referenceAnswer,
            })),
            personaIds: snapshot.rows.map(({ reviewPersonaId }) => reviewPersonaId),
            documents: snapshot.report.savedConditions?.originalDocuments ?? initial.documents,
          }
        : initial;
      const run = {
        ...scope,
        documentId: document.documentId,
        parentExperimentId,
        initial: { ...parent, experimentId: parentExperimentId },
        ...(snapshot ? { reportSource: snapshot.source, snapshot } : {}),
        conditions: {
          questions: parent.questions,
          personaIds: parent.personaIds,
          settings: initial.settings,
          documents: parent.documents.map((item) =>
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
