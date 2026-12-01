export const answerLabels = { YES: '예', NO: '아니요' };

const maxPanelSize = 81;

export function getPersonaPanel(personas = []) {
  return [
    ...new Map(
      personas
        .filter((persona) => Number.isSafeInteger(persona?.personaId) && persona.personaId > 0)
        .map((persona) => [persona.personaId, persona]),
    ).values(),
  ].slice(0, maxPanelSize);
}

export const personaFilters = [
  {
    key: 'ageGroup',
    label: '나이',
    options: Object.fromEntries(
      ['20대', '30대', '40대', '50대', '60대 이상'].map((age) => [age, age]),
    ),
  },
  {
    key: 'financialLiteracy',
    label: '금융 이해도',
    options: { LOW: '낮음', MEDIUM: '보통', HIGH: '높음' },
  },
  {
    key: 'household',
    label: '가구 형태',
    options: { SINGLE: '1인 가구', WITH_CHILDREN: '자녀 있는 가구', FAMILY: '기타 가구' },
  },
];

export function filterPersonas(personas, filters) {
  return personas.filter((persona) =>
    personaFilters.every(({ key }) => {
      const selected = filters[key];
      if (!selected?.length) return true;
      if (key !== 'ageGroup') return selected.includes(persona[key]);
      const age = persona.age;
      const ageGroup =
        Number.isInteger(age) && age > 0
          ? age >= 60
            ? '60대 이상'
            : `${Math.floor(age / 10) * 10}대`
          : { TWENTIES: '20대', FORTIES: '40대', SIXTIES: '60대 이상' }[persona.ageGroup];
      return selected.includes(ageGroup);
    }),
  );
}

export function togglePersonaId(selected, id) {
  const next = new Set(selected);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export function readPersonaIds(key, storage) {
  try {
    const values = JSON.parse((storage ?? globalThis.sessionStorage)?.getItem(key) ?? 'null');
    return new Set(
      Array.isArray(values) ? values.filter((id) => Number.isSafeInteger(id) && id > 0) : [],
    );
  } catch {
    return new Set();
  }
}

export function savePersonaIds(key, ids, storage) {
  try {
    (storage ?? globalThis.sessionStorage)?.setItem(key, JSON.stringify([...ids]));
  } catch {
    // Continue using the active tab state when storage is unavailable.
  }
}

export function hasSavedExperimentResults(experiment) {
  return experiment?.status === 'COMPLETED' && experiment.resultsSaved === true;
}

export function experimentActivity(experiment, starting) {
  if (
    experiment?.status === 'COMPLETED' ||
    (experiment?.status === 'RUNNING' && experiment.stage === 'FINALIZING')
  ) {
    return 'finalizing';
  }
  if (starting || experiment?.completedResponses === 0) return 'preparing';
  return experiment?.status === 'RUNNING' ? 'responding' : 'loading';
}

export function experimentProgress(experiment) {
  if (hasSavedExperimentResults(experiment)) return 100;
  const { completedResponses, totalResponses } = experiment ?? {};
  if (
    !Number.isFinite(completedResponses) ||
    !Number.isFinite(totalResponses) ||
    totalResponses <= 0 ||
    completedResponses < 0 ||
    completedResponses >= totalResponses
  ) {
    return null;
  }
  return Math.floor((completedResponses / totalResponses) * 100);
}
