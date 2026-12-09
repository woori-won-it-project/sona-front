export const reportGrades = [
  { key: 'correctCount', result: 'CORRECT', label: '정답', color: '#16a34a' },
  { key: 'incorrectCount', result: 'INCORRECT', label: '오답', color: '#dc2626' },
  { key: 'undeterminedCount', result: 'UNDETERMINED', label: '판단 불가', color: '#64748b' },
];

export const percentage = (count, total) => (total > 0 ? Math.round((count / total) * 100) : 0);
export const formatReportPercentage = (count, total) =>
  (total > 0 ? (count / total) * 100 : 0).toFixed(1);
const countValid = (value) => Number.isSafeInteger(value) && value >= 0;
const id = (value) => String(value);
const sum = (value) => reportGrades.reduce((total, { key }) => total + value[key], 0);
const countsValid = (value) => value && reportGrades.every(({ key }) => countValid(value[key]));
export const answerLabel = (answer) =>
  ({ YES: '예', NO: '아니요' })[answer] ?? answer ?? '응답 내용 미제공';

function reportSearchParams(search) {
  const query = new URLSearchParams(search);
  // Whitelist read-only view context; never forward demo execution or rerun parameters.
  const safe = new URLSearchParams();
  for (const key of [
    'mock',
    'scenario',
    'personaSource',
    'personaScenario',
    'homeScenario',
    'from',
  ]) {
    if (query.has(key)) safe.set(key, query.get(key));
  }
  return safe;
}

export function revisedDocumentRoute({ reviewId, experimentId, search }) {
  const query = reportSearchParams(search);
  const path = `/reviews/${encodeURIComponent(reviewId)}/experiments/${encodeURIComponent(experimentId)}/upload`;
  return path + (query.size ? `?${query}` : '');
}

/**
 * 전후 비교에 보일 문항이 없을 때의 다음 할 일 경로 (이슈 #285). 비교 문항은 수정 전(기준) 실험에서
 * AI 수정 제안을 연 문항이라, 기준 실험의 수정 제안 화면과 그 실험을 기준으로 한 수정본 등록 화면으로 보낸다.
 */
export function comparisonNextSteps({ reviewId, baselineExperimentId, baselineRound, search }) {
  const query = reportSearchParams(search);
  query.set('from', baselineRound > 1 ? '12' : '08');
  const experiment = `/reviews/${encodeURIComponent(reviewId)}/experiments/${encodeURIComponent(baselineExperimentId)}`;
  return {
    revisionPath: `${experiment}/revision?${query}`,
    uploadPath: revisedDocumentRoute({ reviewId, experimentId: baselineExperimentId, search }),
  };
}

/** 분석 리포트 목록(/reports). mock 확인 중이면 mock·홈 시나리오만 유지한다 */
export function reportListRoute({ mock = false, search = '' } = {}) {
  const query = new URLSearchParams(search);
  const params = new URLSearchParams();
  if (mock) {
    params.set('mock', '1');
    if (query.get('homeScenario')) params.set('homeScenario', query.get('homeScenario'));
  }
  return '/reports' + (params.size ? `?${params}` : '');
}

export function reportRoute({ reviewId, experimentId, questionId, view = '', search = '' }) {
  const safe = reportSearchParams(search);
  const base = `/reviews/${encodeURIComponent(reviewId)}/experiments/${encodeURIComponent(experimentId)}/report`;
  const suffix =
    questionId != null ? `/questions/${encodeURIComponent(questionId)}` : view ? `/${view}` : '';
  return base + suffix + (safe.size ? `?${safe}` : '');
}

export function comparisonReportVersions({ reviewId, experimentId, roundNumber, versions = [] }) {
  return versions
    .filter(
      (version) =>
        id(version.reviewId) === id(reviewId) &&
        /^[1-9]\d*$/.test(id(version.experimentId)) &&
        id(version.experimentId) !== id(experimentId) &&
        Number.isSafeInteger(version.roundNumber) &&
        version.roundNumber > 0 &&
        version.roundNumber !== roundNumber,
    )
    .sort((a, b) => b.roundNumber - a.roundNumber);
}

export function reportComparisonRoute({
  reviewId,
  experimentId,
  baselineExperimentId,
  search,
  returnToBaseline,
}) {
  const params = reportSearchParams(search);
  params.set('from', '12');
  if (returnToBaseline) params.set('returnToBaseline', '1');
  params.set('baselineExperimentId', baselineExperimentId);
  params.set('targetExperimentId', experimentId);
  return `/reviews/${encodeURIComponent(reviewId)}/experiments/compare?${params}`;
}

// Validate server counts against the immutable response matrix. No grading is performed here.
export function readReportModel(report, personas) {
  const issues = [];
  const summary = report?.summary;
  const questions = report?.questionSummaries;
  if (
    !countsValid(summary) ||
    !['questionCount', 'personaCount', 'totalResponses'].every((key) => countValid(summary[key])) ||
    !Array.isArray(questions) ||
    !Array.isArray(personas) ||
    !Number.isSafeInteger(report.roundNumber) ||
    report.roundNumber < 1
  ) {
    return { valid: false, issues: ['리포트 데이터 형식을 확인할 수 없어요.'] };
  }
  if (
    questions.some(
      (q) =>
        !q ||
        !/^[1-9]\d*$/.test(String(q.questionId)) ||
        typeof q.questionText !== 'string' ||
        !q.questionText.trim() ||
        (q.referenceAnswer != null && typeof q.referenceAnswer !== 'string'),
    ) ||
    personas.some(
      (p) =>
        !p ||
        !/^[1-9]\d*$/.test(String(p.reviewPersonaId)) ||
        typeof p.personaName !== 'string' ||
        !p.personaName.trim() ||
        (p.characteristics != null && typeof p.characteristics !== 'string'),
    )
  ) {
    return { valid: false, issues: ['문항 또는 페르소나 정보가 누락되어 있어요.'] };
  }
  const questionIds = new Set(questions.map((q) => id(q.questionId)));
  const personaIds = new Set(personas.map((p) => id(p.reviewPersonaId)));
  if (questionIds.size !== questions.length || personaIds.size !== personas.length)
    issues.push('문항 또는 페르소나 식별값이 중복되어 있어요.');
  if (
    questions.some((q) => !q.questionId || typeof q.questionText !== 'string') ||
    personas.some((p) => !p.reviewPersonaId || typeof p.personaName !== 'string')
  )
    issues.push('문항 또는 페르소나 정보가 누락되어 있어요.');
  const byQuestion = new Map(
    questions.map((q) => [
      id(q.questionId),
      { correctCount: 0, incorrectCount: 0, undeterminedCount: 0, totalCount: 0, responses: [] },
    ]),
  );
  const actual = { correctCount: 0, incorrectCount: 0, undeterminedCount: 0, totalResponses: 0 };
  const pairs = new Set();
  for (const persona of personas) {
    if (!Array.isArray(persona.responses)) {
      issues.push('페르소나 응답 목록이 누락되어 있어요.');
      continue;
    }
    for (const response of persona.responses) {
      if (!response || typeof response !== 'object') {
        issues.push('응답 정보가 누락되어 있어요.');
        continue;
      }
      const pair = JSON.stringify([id(persona.reviewPersonaId), id(response.questionId)]);
      if (pairs.has(pair)) {
        issues.push('동일 문항과 페르소나의 응답이 중복되어 있어요.');
        continue;
      }
      pairs.add(pair);
      const question = byQuestion.get(id(response.questionId));
      const grade = reportGrades.find(({ result }) => result === response.gradingResult);
      if (
        !question ||
        !grade ||
        response.generationStatus === 'FAILED' ||
        typeof response.selectedAnswer !== 'string' ||
        !response.selectedAnswer.trim() ||
        (response.gradingReason != null && typeof response.gradingReason !== 'string')
      ) {
        issues.push('생성 또는 채점이 완료되지 않았거나 소속을 확인할 수 없는 응답이 있어요.');
        continue;
      }
      actual[grade.key] += 1;
      actual.totalResponses += 1;
      question[grade.key] += 1;
      question.totalCount += 1;
      question.responses.push({
        ...response,
        reviewPersonaId: persona.reviewPersonaId,
        personaName: persona.personaName,
        characteristics: persona.characteristics,
      });
    }
  }
  if (questions.length !== summary.questionCount || personas.length !== summary.personaCount)
    issues.push('문항 수 또는 참여 페르소나 수가 요약과 일치하지 않아요.');
  const expected = summary.questionCount * summary.personaCount;
  if (
    sum(summary) !== summary.totalResponses ||
    actual.totalResponses !== summary.totalResponses ||
    reportGrades.some(({ key }) => actual[key] !== summary[key])
  )
    issues.push('요약과 실제 응답의 집계가 일치하지 않아요.');
  if (expected !== actual.totalResponses)
    issues.push('전체 예상 응답 수와 실제 생성된 응답 수가 일치하지 않아요.');
  for (const q of questions) {
    const stats = byQuestion.get(id(q.questionId));
    if (
      !countsValid(q) ||
      reportGrades.some(({ key }) => stats[key] !== q[key]) ||
      stats.totalCount !== personas.length
    )
      issues.push('문항별 집계와 실제 응답 수가 일치하지 않아요.');
  }
  return {
    valid: issues.length === 0,
    issues: [...new Set(issues)],
    summary,
    questions,
    personas,
    byQuestion,
    expected,
    actual,
    empty: summary.questionCount === 0 || summary.personaCount === 0,
    revisionRequired: questions.some((q) => q.revisionRequired === true),
    riskRate: percentage(
      summary.incorrectCount + summary.undeterminedCount,
      summary.totalResponses,
    ),
  };
}

export function validateQuestionAnalysis(detail, question, stats) {
  if (
    !detail ||
    !stats ||
    String(detail.questionId) !== String(question.questionId) ||
    detail.questionText !== question.questionText ||
    !countsValid(detail.statistics) ||
    detail.statistics.totalCount !== stats.totalCount ||
    reportGrades.some(({ key }) => detail.statistics[key] !== stats[key])
  )
    return false;
  if (
    !Array.isArray(detail.personaResponses) ||
    detail.personaResponses.some((row) => !row || typeof row !== 'object')
  )
    return false;
  // The published detail endpoint has names but no persona IDs. Do not join on a name.
  // Compare the full multiset and render identified rows from /responses instead.
  const signature = (r) =>
    JSON.stringify([r.personaName, r.selectedAnswer, r.gradingResult, r.responseReason ?? null]);
  const signatures = (rows) => rows.map(signature).sort().join('\n');
  return signatures(detail.personaResponses) === signatures(stats.responses);
}
