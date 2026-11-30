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
  const reportApi = personaSource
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
    if (!reportApi) return { version: scope.experimentId === '2' ? 2 : 1, questions };
    const report = await reportApi.getReport(scope, scope.signal);
    return {
      version: report.documentVersion ?? report.roundNumber,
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

  function detail(scope, context) {
    const question = context.questions.find(({ questionId }) => questionId === scope.questionId);
    if (!question) throw { code: 'QUESTION_NOT_FOUND' };
    const index = questionTexts.indexOf(question.questionText);
    const { version } = context;
    const expand = (text) =>
      scenario === 'long-content' ? Array(12).fill(text).join('\n\n') : text;
    const original =
      scenario === 'no-source' || index < 0
        ? null
        : {
            text: expand(excerpts[index]),
            filename: `예시_상품설명서_${scope.reviewId}_V${version}.pdf`,
            page: question.number + 1,
            documentId: `mock-${scope.reviewId}-guide-v${version}`,
            version,
          };
    const run = read(scope);
    const state = !run ? 'idle' : now() < run.finishesAt ? 'processing' : run.outcome;
    return {
      question,
      original,
      nextVersion: version + 1,
      state,
      suggestion:
        state === 'saved' && original
          ? {
              suggestionId: `${scope.experimentId}-${scope.questionId}`,
              text: expand(suggestions[index]),
              reason: expand(
                '목업 응답에서 문항의 지급 여부를 다르게 해석했습니다. 관련 지급 요건과 확인해야 할 조건을 문장에 명시했습니다.',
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
      return { available: true, questions: (await readContext(scope)).questions };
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
