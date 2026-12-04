import {
  AGE_GROUPS,
  HOUSEHOLDS,
  LITERACY,
  axisAverages,
  segmentGrid,
  topProblems,
  weakestCells,
} from '@/pages/experimentReportState';

export function optionDistribution(options) {
  const rows = (options ?? []).filter(Boolean);
  const max = rows.reduce(
    (value, { count }) => (Number.isFinite(count) ? Math.max(value, count) : value),
    1,
  );
  return rows.map((option) => ({
    ...option,
    shareOfMax:
      Number.isFinite(option.count) && option.count >= 0 ? (100 * option.count) / max : null,
  }));
}

export function pdfTextChunks(text, limit = 450) {
  const pattern = new RegExp(`.{1,${limit}}(?:\\s|$)|.{1,${limit}}`, 'gu');
  return String(text ?? '')
    .split('\n')
    .flatMap((paragraph) => paragraph.match(pattern) ?? ['']);
}

export function reportPdfTitle(report) {
  return (
    [report.reviewTitle, report.productName, report.reviewName]
      .find((value) => typeof value === 'string' && value.trim())
      ?.trim() ?? `검수 ${report.reviewId ?? '이름 미제공'}`
  );
}

export function reportPdfFilename(report, printedAt) {
  const name = Array.from(reportPdfTitle(report).normalize('NFC'))
    .filter((char) => char.codePointAt(0) >= 32 && char.codePointAt(0) !== 127)
    .join('')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/[\u202a-\u202e\u2066-\u2069]/g, '')
    .trim()
    .replace(/^[.]+|[. ]+$/g, '');
  const title = Array.from(name).slice(0, 48).join('') || `검수 ${report.reviewId ?? '미제공'}`;
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(printedAt);
  const version =
    Number.isSafeInteger(Number(report.roundNumber)) && Number(report.roundNumber) > 0
      ? Number(report.roundNumber)
      : '미제공';
  return `SONA_분석리포트_${title}_V${version}_${date}.pdf`;
}

export function reportPdfStats({ questions = [], personas = [], summary = {} }) {
  const allQuestions = (questions ?? []).filter(Boolean);
  const allPersonas = (personas ?? []).filter(Boolean);
  const rankedQuestions = allQuestions.filter(
    (question) => Number.isFinite(question.criticalCount) && Number.isFinite(question.accuracy),
  );
  const scoredPersonas = allPersonas.filter((persona) => Number.isFinite(persona.score));
  const completeCriticalCounts =
    allQuestions.length > 0 &&
    allQuestions.every((question) => Number.isInteger(question.criticalCount));

  return {
    questions: allQuestions,
    personas: allPersonas,
    criticalTotal: completeCriticalCounts
      ? allQuestions.reduce((sum, question) => sum + question.criticalCount, 0)
      : null,
    top: topProblems(rankedQuestions, summary?.personaCount),
    weak: weakestCells(scoredPersonas),
    axes: [
      ['연령대', axisAverages(scoredPersonas, 'ageGroup', AGE_GROUPS)],
      ['금융이해도', axisAverages(scoredPersonas, 'financialLiteracy', LITERACY)],
      ['가구 유형', axisAverages(scoredPersonas, 'household', HOUSEHOLDS)],
    ],
    grid: segmentGrid(scoredPersonas),
    criticalGrid: segmentGrid(
      allPersonas.filter((persona) => Number.isInteger(persona.criticalCount)),
      { metric: 'critical' },
    ),
  };
}
