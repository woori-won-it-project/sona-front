import { getNumericReview } from './numericReview';
import { createMockAnalysisReportApi } from './analysisReport';

const questionTexts = [
  '암 진단만으로 암주요치료비를 받을 수 있나요?',
  '면역력 강화 치료는 암 주요치료에서 제외되나요?',
  '전액본인부담 항암방사선치료도 비급여 암 주요치료에 포함되나요?',
];
const excerpts = [
  '암주요치료비 1,000만원(1구좌 기준, 연 1회·최대 10년).',
  '주요치료의 인정 범위는 상품설명서의 보장 항목에 따릅니다.',
  '비급여 치료의 보장 여부는 상품별 지급 조건을 확인해야 합니다.',
];
const suggestions = [
  '암보장개시일 이후 암 진단이 확정되고 약관에서 정한 주요치료를 시행한 경우 지급합니다. 지급 횟수와 기간, 감액 조건은 해당 약관의 지급 기준을 확인하세요.',
  '면역력 강화 치료가 주요치료에 해당하는지는 약관의 인정 범위와 제외 조건을 함께 확인하세요.',
  '비급여 여부만으로 지급이 결정되지 않습니다. 약관의 치료 분류와 비급여 항목의 지급 조건을 확인하세요.',
];
const fallbackRuns = new Map();

export function createMockDocumentRevisionApi(
  scenario,
  {
    storage,
    now = Date.now,
    wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    reportSource,
    personaSource,
    personaScenario,
  } = {},
) {
  const count = scenario === 'long-content' ? 18 : scenario === 'empty' ? 0 : 3;
  const questions = Array.from({ length: count }, (_, index) => ({
    questionId: String(index + 1),
    number: index + 1,
    questionText: questionTexts[index % questionTexts.length],
  }));
  const duration = scenario === 'slow' ? 2400 : 850;
  const reportApi =
    reportSource || personaSource
      ? createMockAnalysisReportApi({ scenario, personaSource, personaScenario })
      : null;
  let listFailed = false;
  let detailFailed = false;
  const key = ({ reviewId, experimentId, questionId }) =>
    'sona:mock-revision:' +
    JSON.stringify(
      personaSource
        ? [scenario, reviewId, experimentId, questionId, personaSource, personaScenario]
        : [scenario, reviewId, experimentId, questionId],
    );

  async function readContext(scope) {
    if (scenario === 'numeric') {
      const review = getNumericReview(scope.reviewId);
      const run = review.runs[scope.experimentId];
      if (run?.status !== 'COMPLETED') throw { code: 'EXPERIMENT_NOT_FOUND' };
      const counts = new Map();
      for (const row of run.result.records) {
        if (row.grade === 'CRITICAL_INCORRECT')
          counts.set(row.questionId, (counts.get(row.questionId) ?? 0) + 1);
      }
      return {
        version: run.version,
        documentId: `mock-${scope.reviewId}-guide-v${run.version}`,
        filename: run.document,
        existingProposals: review.proposals,
        questions: run.questions
          .map((item, index) => ({
            ...item,
            questionId: String(item.questionId),
            number: index + 1,
          }))
          .sort(
            (left, right) =>
              (counts.get(Number(right.questionId)) ?? 0) -
              (counts.get(Number(left.questionId)) ?? 0),
          ),
      };
    }
    if (!reportApi) return { version: scope.experimentId === '2' ? 2 : 1, questions };
    const report = await reportApi.getReport(scope, scope.signal);
    const guides = (report.savedConditions?.targetDocuments ?? []).filter(
      (document) => document.documentType === 'PRODUCT_GUIDE',
    );
    const guide = guides.length === 1 ? guides[0] : undefined;
    return {
      version: report.documentVersion ?? guide?.version,
      documentId: guide?.documentId,
      questions: report.questionSummaries.map(({ questionId, questionText }, index) => ({
        questionId: String(questionId),
        questionText,
        number: index + 1,
      })),
    };
  }

  function read(scope) {
    const id = key(scope);
    if (fallbackRuns.has(id)) return fallbackRuns.get(id);
    try {
      return JSON.parse((storage ?? globalThis.sessionStorage)?.getItem(id) ?? 'null');
    } catch {
      return null;
    }
  }

  function write(scope, run) {
    const id = key(scope);
    try {
      const persistence = storage ?? globalThis.sessionStorage;
      if (persistence) {
        persistence.setItem(id, JSON.stringify(run));
        return;
      }
    } catch {
      // Retain the current mock run when browser storage is unavailable.
    }
    fallbackRuns.set(id, run);
  }

  function sourceAvailability(question, version) {
    if (!Number.isSafeInteger(version) || version < 1) return 'DOCUMENT_VERSION_UNAVAILABLE';
    if (scenario === 'numeric') return question.original ? null : 'EXCERPT_UNAVAILABLE';
    if (scenario === 'no-source' || !questionTexts.includes(question.questionText)) {
      return 'EXCERPT_UNAVAILABLE';
    }
    return null;
  }

  function detail(scope, context) {
    const question = context.questions.find(({ questionId }) => questionId === scope.questionId);
    if (!question) throw { code: 'QUESTION_NOT_FOUND' };
    const index = questionTexts.indexOf(question.questionText);
    const { version } = context;
    const sourceUnavailableReason = sourceAvailability(question, version);
    const expand = (text) =>
      scenario === 'long-content' ? Array(12).fill(text).join('\n\n') : text;
    const original = sourceUnavailableReason
      ? null
      : {
          text: expand(
            scenario === 'numeric'
              ? version === 1
                ? question.original
                : question.suggestion
              : excerpts[index],
          ),
          filename: context.filename || `예시_상품설명서_${scope.reviewId}_V${version}.pdf`,
          page: question.page ?? question.number + 1,
          documentId: context.documentId ?? `mock-${scope.reviewId}-guide-v${version}`,
          version,
        };
    const run =
      read(scope) ??
      (version === 1 && context.existingProposals?.[question.questionId]
        ? { finishesAt: 0, outcome: 'saved' }
        : null);
    const state = !run ? 'idle' : now() < run.finishesAt ? 'processing' : run.outcome;
    return {
      question,
      original,
      sourceUnavailableReason,
      nextVersion:
        version == null || (scenario === 'numeric' && version === 2) ? null : version + 1,
      state,
      suggestion:
        state === 'saved' && original
          ? {
              suggestionId: `${scope.experimentId}-${scope.questionId}`,
              text: expand(scenario === 'numeric' ? question.suggestion : suggestions[index]),
              reason: expand(
                scenario === 'numeric'
                  ? question.misconception
                  : '목업 응답에서 문항의 지급 여부를 다르게 해석했습니다. 관련 지급 요건과 확인해야 할 조건을 문장에 명시했습니다.',
              ),
              checks: [
                '약관의 보장·면책 범위와 일치하나요?',
                '지급 조건과 예외 사항이 명확한가요?',
                '원본과 등록 예정 버전을 구분했나요?',
              ].map(expand),
            }
          : null,
    };
  }

  return {
    async getContext(scope = {}) {
      if (scenario === 'slow') await wait(900);
      scope.signal?.throwIfAborted();
      if (scenario === 'list-error' && !listFailed) {
        listFailed = true;
        throw { code: 'MOCK_READ_FAILED' };
      }
      const context = await readContext(scope);
      return {
        available: true,
        questions: context.questions.map((question) => {
          const sourceUnavailableReason = sourceAvailability(question, context.version);
          return sourceUnavailableReason ? { ...question, sourceUnavailableReason } : question;
        }),
      };
    },
    async getDetail(scope) {
      if (scenario === 'slow') await wait(900);
      scope.signal?.throwIfAborted();
      if (scenario === 'source-error' && !detailFailed) {
        detailFailed = true;
        throw { code: 'MOCK_READ_FAILED' };
      }
      return detail(scope, await readContext(scope));
    },
    async generate(scope) {
      const context = await readContext(scope);
      const current = detail(scope, context);
      if (!current.original || ['saved', 'processing'].includes(current.state)) {
        throw { code: 'REVISION_RECHECK_REQUIRED' };
      }
      const firstFailure = scenario === 'generate-error' && !read(scope);
      write(scope, { finishesAt: now() + duration, outcome: firstFailure ? 'failed' : 'saved' });
      await wait(duration);
      if (firstFailure) throw { code: 'AI_GENERATION_FAILED' };
      if (scenario === 'response-lost') throw { code: 'ERR_NETWORK' };
      return detail(scope, context);
    },
  };
}
