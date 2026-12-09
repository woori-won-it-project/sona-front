import { getNumericReview } from './numericReview';
import { createMockAnalysisReportApi } from './analysisReport';

const questionTexts = [
  '암 진단만으로 암주요치료비를 받을 수 있나요?',
  '면역력 강화 치료는 암 주요치료에서 제외되나요?',
  '전액본인부담 항암방사선치료도 비급여 암 주요치료에 포함되나요?',
];
// 원문과 제안은 서버 수정 규칙(숫자·핵심 문구 유지)을 지킨 예시라 바꾸기 전/후 비교가 실제처럼 보인다 (이슈 #47)
const excerpts = [
  '암주요치료비는 암보장개시일 이후 암으로 진단확정되고 그 치료를 직접적인 목적으로 암 주요치료를 받은 경우 지급하며(연 1회, 최대 10회), 진단만으로는 지급되지 않습니다.',
  '암 주요치료에는 면역력 강화 치료(면역력 강화를 목적으로 하는 주사·약물 등)는 포함되지 않는 바, 해당 치료는 보장에서 제외됩니다.',
  '전액본인부담 항암방사선치료는 비급여 암 주요치료에 포함되며, 비급여란 국민건강보험법에 따라 요양급여 대상에서 제외되는 치료를 말합니다.',
];
const suggestions = [
  '⚠️ 꼭 확인하세요: 암 진단만으로는 암주요치료비를 받을 수 없습니다.\n암주요치료비는 암보장개시일 이후 암으로 진단확정되고, 그 치료를 직접적인 목적으로 암 주요치료를 받아야 지급합니다. 지급은 연 1회, 최대 10회입니다.',
  '면역력 강화 치료는 암 주요치료에 들어가지 않습니다. 면역력을 높이려고 맞는 주사나 먹는 약이 여기에 해당합니다. 따라서 이 치료는 보장에서 제외됩니다.',
  '전액본인부담 항암방사선치료는 비급여 암 주요치료에 포함됩니다. 비급여는 건강보험이 내주지 않아 환자가 전부 내는 치료라는 뜻으로, 국민건강보험법에 따라 요양급여 대상에서 제외되는 치료를 말합니다.',
];
// 서버 응답의 수정 종류·바꾼 점·근거 읽은 사람 수 예시 (81명 패널 기준)
const MOCK_PERSONA_COUNT = 81;
const suggestionMeta = [
  {
    changeType: 'WARNING_FIRST',
    changes: [
      '진단만으로는 받을 수 없다는 점을 경고 줄로 먼저 알림',
      '괄호 속 지급 횟수를 본문으로 꺼냄',
    ],
    readCount: 34,
    aside: false,
  },
  {
    changeType: 'SPLIT',
    changes: ["'~는 바' 법률 말투를 짧은 문장으로 나눔", '괄호 속 예시를 본문으로 꺼냄'],
    readCount: 13,
    aside: true,
  },
  {
    changeType: 'PLAIN_TERM',
    changes: ["'비급여' 뒤에 쉬운 풀이를 붙임"],
    readCount: 58,
    aside: false,
  },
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
    // 서버 목록처럼 위험도·정답률을 함께 준다 (예시 값)
    level: ['RISK', 'RISK', 'CAUTION'][index % 3],
    accuracy: [42, 16, 72][index % 3],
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
          aside: scenario === 'numeric' ? false : (suggestionMeta[index]?.aside ?? false),
          readCount: scenario === 'numeric' ? null : (suggestionMeta[index]?.readCount ?? null),
        };
    const run =
      read(scope) ??
      (version === 1 && context.existingProposals?.[question.questionId]
        ? { finishesAt: 0, outcome: 'saved' }
        : null);
    const state = !run ? 'idle' : now() < run.finishesAt ? 'processing' : run.outcome;
    return {
      question,
      personaCount: MOCK_PERSONA_COUNT,
      // 수정 제안 진단용 (서버 detail 의 causes · misread 와 같은 모양)
      causes:
        scenario === 'numeric'
          ? null
          : { notSeen: 12, notRemembered: 5, rememberedButWrong: 3, unknown: 0 },
      misread: scenario === 'numeric' ? null : { option: '목업 오답 보기', count: 14 },
      original,
      sourceUnavailableReason,
      nextVersion:
        version == null || (scenario === 'numeric' && version === 2) ? null : version + 1,
      state,
      jobId: run?.jobId ?? null,
      suggestion:
        state === 'saved' && original
          ? {
              suggestionId: `${scope.experimentId}-${scope.questionId}`,
              originalText: original.text,
              changeType: scenario === 'numeric' ? 'REWORD' : suggestionMeta[index]?.changeType,
              changes: scenario === 'numeric' ? [] : (suggestionMeta[index]?.changes ?? []),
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
          const model = detail({ ...scope, questionId: question.questionId }, context);
          return {
            ...question,
            sourceUnavailableReason: model.sourceUnavailableReason,
            suggested: Boolean(model.suggestion),
            changeType: model.suggestion?.changeType,
            generating: model.state === 'processing',
            generationStatus:
              { processing: 'RUNNING', failed: 'FAILED', saved: 'SUCCEEDED' }[model.state] ?? null,
          };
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
    async generateBulk(scope) {
      const context = await readContext(scope);
      const results = scope.items.map(({ questionId: id, failedJobId }) => {
        const questionId = String(id);
        const questionScope = { ...scope, questionId };
        const current = detail(questionScope, context);
        if (current.suggestion) return { questionId, outcome: 'ALREADY_SUGGESTED' };
        if (current.state === 'processing') return { questionId, outcome: 'ALREADY_RUNNING' };
        if (!current.original) return { questionId, outcome: 'NO_SOURCE' };
        if (current.state === 'failed' && !failedJobId)
          return { questionId, outcome: 'RETRY_REQUIRED' };
        if (failedJobId && (current.state !== 'failed' || failedJobId !== current.jobId)) {
          return { questionId, outcome: 'STALE_RETRY' };
        }
        const jobId = globalThis.crypto.randomUUID();
        const firstFailure =
          (scenario === 'generate-error' ||
            (scenario === 'bulk-mixed' && current.question.number === 2)) &&
          !read(questionScope);
        write(questionScope, {
          jobId,
          finishesAt: now() + duration,
          outcome: firstFailure ? 'failed' : 'saved',
        });
        return { questionId, outcome: 'ACCEPTED', jobId, status: 'PENDING' };
      });
      if (scenario === 'response-lost') throw { code: 'ERR_NETWORK' };
      return results;
    },
    async generate(scope) {
      const context = await readContext(scope);
      const current = detail(scope, context);
      if (!current.original || current.state === 'processing' || current.suggestion) {
        throw { code: 'REVISION_RECHECK_REQUIRED' };
      }
      const firstFailure = scenario === 'generate-error' && !read(scope);
      write(scope, {
        finishesAt: now() + duration,
        outcome: firstFailure ? 'failed' : 'saved',
        ...(firstFailure ? { jobId: globalThis.crypto.randomUUID() } : {}),
      });
      await wait(duration);
      if (firstFailure) throw { code: 'AI_GENERATION_FAILED' };
      if (scenario === 'response-lost') throw { code: 'ERR_NETWORK' };
      return detail(scope, context);
    },
  };
}
