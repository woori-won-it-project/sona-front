// 08 분석 리포트(개편) 계산 규칙. 서버 응답 GET /experiments/{id}/report 를 화면 값으로 바꾼다 (이슈 #43).
// 화면과 분리해 단위 테스트한다. 서버가 계산한 값(정답률·상태·원인)은 다시 계산하지 않는다.

export const AGE_GROUPS = [
  ['TWENTIES', '20·30대'],
  ['FORTIES', '40·50대'],
  ['SIXTIES', '60대 이상'],
];
export const LITERACY = [
  ['HIGH', '상'],
  ['MEDIUM', '중'],
  ['LOW', '하'],
];
export const HOUSEHOLDS = [
  ['SINGLE', '1인 가구'],
  ['WITH_CHILDREN', '자녀 있는 가구'],
  ['FAMILY', '기타 가구'],
];

const labelOf = (pairs) => (key) => pairs.find(([k]) => k === key)?.[1] ?? '알 수 없음';
export const ageLabel = labelOf(AGE_GROUPS);
export const literacyLabel = labelOf(LITERACY);
export const householdLabel = labelOf(HOUSEHOLDS);

export const LEVELS = {
  RISK: { label: '위험', tone: 'crit' },
  CAUTION: { label: '주의', tone: 'warn' },
  GOOD: { label: '양호', tone: 'ok' },
};

// 틀린 원인 3가지는 화면에 칸으로, 나머지는 페르소나 상세의 '이유'로 쓴다
export const WRONG_CAUSES = ['NOT_SEEN', 'NOT_REMEMBERED', 'REMEMBERED_BUT_WRONG'];
export const CAUSES = {
  NOT_SEEN: {
    title: '설명서에서 그 문장을 못 봤어요',
    detail: '그 부분을 건너뛰었거나 눈에 띄지 않았어요',
  },
  NOT_REMEMBERED: {
    title: '봤지만 기억에 남지 않았어요',
    detail: '읽긴 했지만 메모(기억)에 숫자가 남지 않았어요',
  },
  REMEMBERED_BUT_WRONG: {
    title: '기억했는데 잘못 골랐어요',
    detail: '메모에 정답이 있었는데 다른 보기를 골랐어요',
  },
  CORRECT_FROM_MEMO: { title: '기억대로 맞혔어요', detail: '메모에 남은 정답을 보고 골랐어요' },
  CORRECT_WITHOUT_MEMO: {
    title: '기억엔 없었지만 맞혔어요',
    detail: '메모에 없었으니 찍어서 맞혔을 수 있어요',
  },
  UNKNOWN: { title: '기록 없음', detail: '이 실험에는 원인을 가를 읽기 기록이 없어요' },
};
const causeKey = {
  NOT_SEEN: 'notSeen',
  NOT_REMEMBERED: 'notRemembered',
  REMEMBERED_BUT_WRONG: 'rememberedButWrong',
};
export const causeCount = (question, cause) => question.causes?.[causeKey[cause]] ?? 0;

export const answerResult = (answer) =>
  answer.gradingResult === 'CORRECT' ? 'correct' : answer.critical ? 'critical' : 'wrong';

const round1 = (value) => Math.round(value * 10) / 10;
const average = (values) =>
  values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : null;

/** 치명적 오답률 우선, 같으면 전체 오답률과 문항 번호 순으로 TOP n을 고른다. */
export function topProblems(questions, personaCount, n = 3, sort = 'critical') {
  const criticalRate = (question) => question.criticalCount / (personaCount > 0 ? personaCount : 1);
  const score = (question) => {
    if (sort === 'correct') return question.accuracy;
    if (sort === 'wrong')
      return (
        (question.wrongCount + question.undeterminedCount) / (personaCount > 0 ? personaCount : 1)
      );
    return criticalRate(question);
  };
  return [...questions]
    .sort((a, b) => score(b) - score(a) || a.accuracy - b.accuracy || a.number - b.number)
    .slice(0, n);
}

/** 가장 많이 틀린 원인. 틀린 사람이 없으면 null */
export function mainCause(question) {
  const top = WRONG_CAUSES.map((key) => [key, causeCount(question, key)]).sort(
    (a, b) => b[1] - a[1],
  )[0];
  return top[1] > 0 ? top[0] : null;
}

/** 요약 TOP 3 아래 '원인' 한 줄 */
export function causeSentence(question, personaCount) {
  const key = mainCause(question);
  const read = question.evidence?.readCount;
  if (key === 'NOT_SEEN') {
    if (question.evidence?.aside && read != null)
      return `정답 문장이 괄호 안에 있어 ${personaCount}명 중 ${read}명만 읽었어요`;
    return `틀린 사람 대부분이 정답 문장을 못 봤어요${read != null ? ` (${personaCount}명 중 ${read}명 읽음)` : ''}`;
  }
  if (key === 'NOT_REMEMBERED') return '읽었지만 숫자를 기억하지 못한 사람이 가장 많아요';
  if (key === 'REMEMBERED_BUT_WRONG') return '기억했는데도 잘못 고른 사람이 많아요';
  return question.causes?.unknown > 0 ? '이 실험에는 원인을 가를 읽기 기록이 없어요' : null;
}

export const wrongTotal = (question) =>
  question.wrongCount + question.criticalCount + question.undeterminedCount;

// 실제 나이가 있으면 이를 우선해 60세 이상을 40·50대에 잘못 집계하지 않는다.
function personaAgeGroup(persona) {
  const age = Number(persona.age);
  if (persona.age != null && persona.age !== '' && Number.isFinite(age) && age >= 20)
    return age >= 60 ? 'SIXTIES' : age >= 40 ? 'FORTIES' : 'TWENTIES';
  return persona.ageGroup;
}

/** 나이 × 금융지식 칸마다의 사람 (가구 필터 적용) */
function cells(personas, household) {
  const pool = household ? personas.filter((p) => p.household === household) : personas;
  return AGE_GROUPS.map(([age]) => ({
    age,
    cells: LITERACY.map(([literacy]) => ({
      age,
      literacy,
      people: pool.filter((p) => personaAgeGroup(p) === age && p.financialLiteracy === literacy),
    })),
  }));
}

/**
 * 고객 유형별 표. metric: 'average'(평균 정답률) · 'critical'(치명적 오답 수) · 질문 id(그 문항 정답률)
 * 사람이 없는 칸은 value 가 null
 */
export function segmentGrid(personas, { metric = 'average', household = null } = {}) {
  const value = (people) => {
    if (!people.length) return null;
    if (metric === 'average') return average(people.map((p) => p.score));
    if (metric === 'critical') return people.reduce((sum, p) => sum + p.criticalCount, 0);
    const answers = people
      .map((p) => p.answers.find((a) => String(a.questionId) === String(metric)))
      .filter(Boolean);
    if (!answers.length) return null;
    return round1(
      (answers.filter((a) => a.gradingResult === 'CORRECT').length / answers.length) * 100,
    );
  };
  return cells(personas, household).map((row) => ({
    ...row,
    cells: row.cells.map((cell) => ({ ...cell, value: value(cell.people) })),
  }));
}

/** 평균 정답률이 가장 낮은 칸 n개 (요약 '가장 이해가 낮은 고객') */
export function weakestCells(personas, n = 3) {
  return segmentGrid(personas)
    .flatMap((row) => row.cells)
    .filter((cell) => cell.value != null)
    .sort((a, b) => a.value - b.value)
    .slice(0, n);
}

/** 한 축(나이·금융지식·가구)별 평균 정답률 */
export function axisAverages(personas, field, pairs) {
  return pairs.map(([key, label]) => ({
    key,
    label,
    value: average(
      personas
        .filter((p) => (field === 'ageGroup' ? personaAgeGroup(p) : p[field]) === key)
        .map((p) => p.score),
    ),
  }));
}

/** 페르소나 목록 필터 */
export function filterPersonas(personas, filters = {}) {
  const { ageGroup, literacy, household, wrongQuestionId, criticalOnly, text } = filters;
  const query = text?.trim();
  return personas.filter(
    (p) =>
      (!ageGroup || personaAgeGroup(p) === ageGroup) &&
      (!literacy || p.financialLiteracy === literacy) &&
      (!household || p.household === household) &&
      (!criticalOnly || p.criticalCount > 0) &&
      (!wrongQuestionId ||
        p.answers.some(
          (a) => String(a.questionId) === String(wrongQuestionId) && a.gradingResult !== 'CORRECT',
        )) &&
      (!query || `${p.name ?? ''}${p.occupation ?? ''}`.includes(query)),
  );
}

/** 서버 메모('- 줄' 형식)를 줄 배열로 */
export function memoLines(text) {
  if (!text) return [];
  return text
    .split('\n')
    .map((line) => line.replace(/^\s*-\s?/, '').trim())
    .filter(Boolean);
}

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 메모에서 형광펜으로 칠할 문구: 정답 보기 글과 그 앞 '숫자 + 한 글자' ('500만원' → '500만') */
export function memoKeys(questions) {
  const keys = new Set();
  for (const q of questions) {
    const answer = q.correctAnswer?.trim();
    if (!answer) continue;
    keys.add(answer);
    const head = answer.replace(/,/g, '').match(/(\d+)(\D?)/);
    if (head) keys.add(head[1] + head[2]);
  }
  return [...keys].filter((k) => k.length >= 2).sort((a, b) => b.length - a.length);
}

/**
 * 메모 줄 번호(1부터) → 그 줄을 보고 답한 문항들 (페르소나가 답할 때 직접 고른 줄, 서버 answers[].memoLines).
 * 숫자만 같은 다른 조항은 들어가지 않는다. 기록이 없는 예전 실험이면 null
 */
export function memoEvidence(answers, questions) {
  if (!answers?.some((a) => Array.isArray(a.memoLines))) return null;
  const byLine = new Map();
  for (const a of answers) {
    const q = questions.find((x) => String(x.questionId) === String(a.questionId));
    if (!q) continue;
    for (const n of a.memoLines ?? []) {
      if (!byLine.has(n)) byLine.set(n, []);
      if (!byLine.get(n).includes(q)) byLine.get(n).push(q);
    }
  }
  for (const qs of byLine.values()) qs.sort((x, y) => x.number - y.number);
  return byLine;
}

/** 한 줄을 [{ text, mark }] 조각으로 나눈다 */
export function markSegments(line, keys) {
  if (!keys.length) return [{ text: line, mark: false }];
  const pattern = new RegExp(`(${keys.map(escapeRegExp).join('|')})`, 'g');
  return line
    .split(pattern)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, mark: keys.includes(part) }));
}

// 필터는 주소(쿼리)에 둔다: 상세에 들어갔다 돌아와도 그대로
export const PERSONA_FILTER_KEYS = ['age', 'lit', 'house', 'wrong', 'crit', 'q'];

export function readPersonaFilters(search) {
  return {
    ageGroup: search.get('age') || null,
    literacy: search.get('lit') || null,
    household: search.get('house') || null,
    wrongQuestionId: search.get('wrong') || null,
    criticalOnly: search.get('crit') === '1',
    text: search.get('q') || '',
  };
}

// 고객 유형별 탭의 보는 값·가구 형태·선택 칸도 주소에 둔다: 페르소나 상세에 갔다 돌아와도 그대로.
// 페르소나 필터(age, lit, house …)와 겹치지 않게 seg 로 시작한다.
export const SEGMENT_KEYS = ['segMetric', 'segHouse', 'segCell'];
export const SEGMENT_SOURCE = 'segments';

const pairKeys = (pairs) => pairs.map(([key]) => key);

/** 주소의 고객 유형별 상태. 잘못된 값은 기본값(평균 정답률, 전체, 선택 없음)으로 본다. */
export function readSegmentState(search, questions = []) {
  const metric = search.get('segMetric');
  const household = search.get('segHouse');
  const [age, literacy, extra] = (search.get('segCell') ?? '').split('.');
  const metrics = ['average', 'critical', ...questions.map((q) => String(q.questionId))];
  return {
    metric: metrics.includes(metric) ? metric : 'average',
    household: pairKeys(HOUSEHOLDS).includes(household) ? household : null,
    selected:
      extra == null && pairKeys(AGE_GROUPS).includes(age) && pairKeys(LITERACY).includes(literacy)
        ? { age, literacy }
        : null,
  };
}

/** 고객 유형별 상태를 주소 검색 파라미터로. 기본값은 남기지 않는다. 다른 파라미터는 그대로 둔다. */
export function writeSegmentState(search, { metric, household, selected }) {
  const next = new URLSearchParams(search);
  for (const key of SEGMENT_KEYS) next.delete(key);
  if (metric && metric !== 'average') next.set('segMetric', metric);
  if (household) next.set('segHouse', household);
  if (selected) next.set('segCell', `${selected.age}.${selected.literacy}`);
  return next;
}

/** 고객 유형별 전용 파라미터(seg…, from=segments)를 뺀 검색 파라미터. 버전·탭 이동에 쓴다. */
export function withoutSegmentState(search) {
  const next = new URLSearchParams(search);
  for (const key of SEGMENT_KEYS) next.delete(key);
  if (next.get('from') === SEGMENT_SOURCE) next.delete('from');
  return next;
}

/** 고객 유형별에서 들어온 상세가 돌아갈 때 쓸 파라미터: from=segments 와 seg… 만 */
export function segmentReturnSearch(search) {
  const next = new URLSearchParams();
  for (const key of SEGMENT_KEYS) if (search.get(key)) next.set(key, search.get(key));
  return next;
}
