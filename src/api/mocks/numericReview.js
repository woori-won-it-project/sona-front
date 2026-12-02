import {
  classifyNumericChoices,
  classifyNumericOption,
  numericApprovalIssue,
  gradeNumericResponses,
  personaQuestion,
  validateNumericItem,
} from '@/utils/numericExperiment';
import { normalizeNumericChoice } from '@/utils/numericChoices';
import { mockPersonaById } from './personaCatalog';

export const numericProduct = '암 주요치료비 보장보험';
export const numericReviewTitle = '암 주요치료비 상품설명서 검수';
export const numericPurpose = '소비자의 보험금 지급 조건 이해도 및 과대 해석 여부 확인';
export const numericSearch = '?mock=1&scenario=numeric';

const entries = [
  [
    '암 주요치료비 지급 횟수',
    '암 주요치료비는 연간 최대 몇 회 지급되나요?',
    'frequency',
    '회',
    'HIGHER_IS_BETTER',
    ['1회', '3회', '5회'],
    0,
    '암 주요치료비는 보험연도별 연간 1회에 한하여 지급합니다.',
    '암 주요치료비를 지급합니다.',
    '치료를 받을 때마다 보험금을 받을 수 있다고 이해할 수 있어요.',
    '치료 횟수와 관계없이, 암 주요치료비는 보험연도마다 최대 1회만 지급합니다.',
    'CASE_BASED',
    '암 주요치료비 지급 횟수 관련 분쟁 (가상 예시)',
  ],
  [
    '암 진단 면책기간',
    '암 진단에 대한 면책기간은 며칠인가요?',
    'duration',
    '일',
    'LOWER_IS_BETTER',
    ['30일', '90일', '180일'],
    1,
    '계약일을 포함하여 90일간 암 진단에 대한 면책기간이 적용됩니다.',
    '암 진단에 면책기간이 적용됩니다.',
    '실제보다 짧은 면책기간으로 보장개시일을 오해할 수 있어요.',
    '계약일을 포함한 최초 90일은 암 진단 면책기간으로, 이 기간의 암 진단에는 보험금을 지급하지 않습니다.',
    'MISUNDERSTANDING',
  ],
  [
    '감액기간 보험금 지급률',
    '감액기간 중 지급되는 보험금은 가입금액의 몇 %인가요?',
    'rate',
    '%',
    'HIGHER_IS_BETTER',
    ['30%', '50%', '100%'],
    1,
    '감액기간 중에는 보험가입금액의 50%를 지급합니다.',
    '감액기간에는 보험금이 감액됩니다.',
    '감액기간에도 가입금액 전액을 받는다고 오해할 수 있어요.',
    '감액기간의 보험금은 보험가입금액의 50%입니다. 이 기간에는 가입금액 전액을 지급하지 않습니다.',
    'MANUAL',
  ],
  [
    '암 주요치료비 보장기간',
    '암 주요치료비의 보장기간은 최대 몇 년인가요?',
    'duration',
    '년',
    'HIGHER_IS_BETTER',
    ['5년', '10년', '20년'],
    1,
    '해당 담보의 최대 보장기간은 10년입니다.',
    '암 주요치료비를 보장합니다.',
    '주계약과 특약 기간을 혼동해 보장이 더 길다고 오해할 수 있어요.',
    '암 주요치료비 담보의 최대 보장기간은 10년이며, 주계약의 보장기간과 다를 수 있습니다.',
  ],
  [
    '감액기간 보험금 지급액',
    '보험가입금액이 1,000만 원일 때 감액기간 중 지급되는 보험금은 얼마인가요?',
    'amount',
    '원',
    'HIGHER_IS_BETTER',
    ['300만 원', '500만 원', '1,000만 원'],
    1,
    '감액기간 중에는 보험가입금액의 50%를 지급합니다.',
    '가입금액 1,000만 원 기준입니다.',
    '가입금액과 감액기간의 실제 지급금액이 같다고 오해할 수 있어요.',
    '가입금액이 1,000만 원이면 감액기간에는 1,000만 원의 50%인 500만 원을 지급합니다.',
  ],
];

export const numericQuestions = entries.map(
  (
    [
      title,
      questionText,
      answerType,
      unit,
      benefitDirection,
      labels,
      answer,
      evidence,
      original,
      misconception,
      suggestion,
      sourceType = 'MISUNDERSTANDING',
      caseTitle,
    ],
    i,
  ) => {
    const questionId = i + 1;
    const correctOptionId = 'Q' + questionId + '_OPT_' + (answer + 1);
    const reference = normalizeNumericChoice(labels[answer]).value;
    const options = labels.map((label, index) => {
      const grade = classifyNumericOption(
        normalizeNumericChoice(label).value,
        reference,
        benefitDirection,
      );
      return {
        id: 'Q' + questionId + '_OPT_' + (index + 1),
        label,
        value: normalizeNumericChoice(label).value,
        grade,
        reason:
          grade === 'CORRECT'
            ? '가상 약관의 조건과 일치해요.'
            : grade === 'CRITICAL_INCORRECT'
              ? '약관보다 더 유리한 조건을 기대한 응답이에요.'
              : '약관보다 덜 유리한 조건을 예상한 응답이에요.',
      };
    });
    return {
      questionId,
      title,
      questionText,
      sourceType,
      questionVersion: 1,
      questionType: 'NUMERIC_MULTIPLE_CHOICE',
      answerType,
      unit,
      ...(answerType === 'rate' ? { numericRange: { min: 0, max: 100 } } : {}),
      benefitDirection,
      recommendedOptionId: correctOptionId,
      correctOptionId,
      options,
      original,
      evidence,
      misconception,
      caseTitle,
      suggestion,
      clause: '제' + (i === 4 ? 3 : questionId) + '조',
      clauseTitle: title,
      page: i === 4 ? 5 : questionId + 2,
      source: '가상 암 주요치료비 보험약관.pdf',
    };
  },
);

const sessions = new Map();
const emptyReview = () => ({
  registered: false,
  selection: null,
  approvedIds: [],
  approvedDefinitions: {},
  drafts: {},
  runs: {},
  proposals: {},
  revised: null,
});
const prefix = 'sona:numeric-demo:';
const key = (reviewId) => prefix + reviewId;

export function getNumericReview(reviewId) {
  const id = String(reviewId);
  if (!sessions.has(id)) {
    let saved;
    try {
      saved = JSON.parse(globalThis.sessionStorage?.getItem(key(id)) ?? 'null');
    } catch {
      /* storage unavailable */
    }
    sessions.set(id, saved ?? emptyReview());
  }
  return sessions.get(id);
}

export function updateNumericReview(reviewId, change) {
  const id = String(reviewId);
  const next = { ...getNumericReview(id), ...change };
  sessions.set(id, next);
  try {
    globalThis.sessionStorage?.setItem(key(id), JSON.stringify(next));
  } catch {
    /* continue in memory */
  }
  return next;
}

export function removeNumericReview(reviewId) {
  sessions.delete(String(reviewId));
  try {
    globalThis.sessionStorage?.removeItem(key(String(reviewId)));
  } catch {
    /* no storage */
  }
}

export function listNumericRegistrations() {
  const ids = new Set(sessions.keys());
  try {
    for (let index = 0; index < globalThis.sessionStorage.length; index++) {
      const storageKey = globalThis.sessionStorage.key(index);
      if (storageKey?.startsWith(prefix)) ids.add(storageKey.slice(prefix.length));
    }
  } catch {
    /* continue with in-memory registrations */
  }
  return [...ids].flatMap((id) => {
    const saved = getNumericReview(id);
    return saved.registered
      ? [
          {
            reviewId: Number(id),
            title: numericReviewTitle,
            documents: saved.documents,
            status: 'IN_PROGRESS',
            currentStep: 'DOC_UPLOAD',
          },
        ]
      : [];
  });
}

function definition(item) {
  return JSON.stringify([
    item.questionVersion,
    item.questionText,
    item.answerType,
    item.unit,
    item.benefitDirection,
    item.correctOptionId,
    item.evidence,
    item.options,
    item.confirmedOverride,
  ]);
}

export function isNumericRunActive(review) {
  return Object.values(review.runs).some((run) => run.status === 'RUNNING');
}

export function selectNumericAnswer(reviewId, questionId, optionId) {
  const review = getNumericReview(reviewId);
  const item = numericQuestionsFor(review).find((question) => question.questionId === questionId);
  const option = item?.options?.find(({ id }) => id === optionId);
  if (!option || isNumericRunActive(review) || item.correctOptionId === optionId) return review;
  const draft = {
    options: classifyNumericChoices({ ...item, correctOptionId: optionId }),
    correctOptionId: optionId,
    questionVersion: item.questionVersion + (item.approved || !review.drafts?.[questionId] ? 1 : 0),
    confirmedOverride: false,
  };
  const approvedDefinitions = { ...review.approvedDefinitions };
  delete approvedDefinitions[questionId];
  return updateNumericReview(reviewId, {
    drafts: { ...review.drafts, [questionId]: draft },
    approvedIds: review.approvedIds.filter((id) => id !== questionId),
    approvedDefinitions,
  });
}

export function approveNumericQuestion(reviewId, questionId) {
  const review = getNumericReview(reviewId);
  const current = numericQuestionsFor(review).find(
    (question) => question.questionId === questionId,
  );
  if (!current || current.approvalIssue || isNumericRunActive(review)) return review;
  return updateNumericReview(reviewId, {
    approvedIds: [...new Set([...review.approvedIds, questionId])],
    approvedDefinitions: { ...review.approvedDefinitions, [questionId]: definition(current) },
  });
}

export function numericQuestionsFor(review) {
  return (review.selection ?? []).map((questionId) => {
    const fixture = numericQuestions.find((item) => item.questionId === questionId);
    if (!fixture)
      return {
        questionId,
        approved: false,
        approvalIssue: 'evidence',
        approvalStatus: 'NEEDS_EVIDENCE',
      };
    const stored = { ...fixture, ...review.drafts?.[questionId] };
    const item = {
      ...stored,
      recommendedOptionId: fixture.recommendedOptionId,
      options: classifyNumericChoices(stored),
    };
    const approvalIssue = numericApprovalIssue(item);
    const approved =
      !approvalIssue &&
      review.approvedIds.includes(questionId) &&
      review.approvedDefinitions?.[questionId] === definition(item);
    return {
      ...item,
      approved,
      approvalIssue,
      approvalStatus: approved
        ? 'APPROVED'
        : approvalIssue === 'direction' || approvalIssue === 'evidence'
          ? 'NEEDS_REVIEW'
          : 'PENDING',
    };
  });
}

export function numericRunStage(review) {
  if (review.runs[1]?.status === 'COMPLETED') return 'REPORT';
  if (review.runs[1]) return 'EXPERIMENT';
  if (review.selection && numericQuestionsFor(review).every((question) => question.approved))
    return 'PERSONA_SELECT';
  return review.selection ? 'ANSWER_APPROVE' : null;
}

// Response fixtures address stable option IDs. They do not receive grading keys.
const optionCounts = {
  1: [
    [54, 15, 12],
    [14, 60, 7],
    [9, 48, 24],
    [10, 63, 8],
    [10, 63, 8],
  ],
  2: [
    [72, 5, 4],
    [2, 75, 4],
    [7, 68, 6],
    [6, 74, 1],
    [6, 73, 2],
  ],
};

function runResponses(publicQuestions, personas, fixedQuestions) {
  return personas.flatMap((personaId) =>
    publicQuestions.map((question) => {
      const version = fixedQuestions.includes(question.questionId) ? 2 : 1;
      const counts = optionCounts[version][question.questionId - 1];
      // 17 and 81 are coprime. The cohort covers each slot once, regardless of selection order.
      const rank = ((personaId - 1) * 17 + question.questionId * 31) % 81;
      const position = rank < counts[0] ? 0 : rank < counts[0] + counts[1] ? 1 : 2;
      const selected = question.options.find(
        ({ id }) => id === 'Q' + question.questionId + '_OPT_' + (position + 1),
      );
      return {
        personaId,
        questionId: question.questionId,
        optionId: selected.id,
        reasoning: '상품설명서를 읽고 조건을 ' + selected.label + '로 이해했어요.',
      };
    }),
  );
}

export function startNumericRun(reviewId, version, requestedPersonas, now = Date.now(), failure) {
  const review = getNumericReview(reviewId);
  const existing = review.runs[version];
  if (existing) return existing;
  const baseline = review.runs[1];
  if (version !== 1 && (version !== 2 || baseline?.status !== 'COMPLETED' || !review.revised))
    return null;
  const questions = version === 1 ? numericQuestionsFor(review) : baseline.questions;
  if (
    !questions.length ||
    questions.some((question) => !question.approved || validateNumericItem(question))
  )
    return null;
  const personaIds = version === 1 ? [...new Set(requestedPersonas)] : baseline.personaIds;
  if (!personaIds.length || personaIds.some((id) => !mockPersonaById.has(id))) return null;
  const affected = version === 2 ? review.revised.questionIds : [];
  const run = {
    version,
    status: 'RUNNING',
    startedAt: now,
    duration: 3200,
    personaIds: [...personaIds],
    questions: structuredClone(questions),
    affected,
    document: version === 2 ? review.revised.filename : review.document,
    failure,
  };
  updateNumericReview(reviewId, { runs: { ...review.runs, [version]: run } });
  return run;
}

export function settleNumericRun(reviewId, version, now = Date.now()) {
  const review = getNumericReview(reviewId);
  const run = review.runs[version];
  if (run?.status !== 'RUNNING' || now - run.startedAt < run.duration) return run;
  const generated = runResponses(run.questions.map(personaQuestion), run.personaIds, run.affected);
  const first = generated[0];
  const responses =
    run.failure === 'MISSING_RESPONSE'
      ? generated.slice(1)
      : run.failure === 'DUPLICATE_RESPONSE'
        ? [...generated, first]
        : run.failure
          ? [{ ...first, status: run.failure }, ...generated.slice(1)]
          : generated;
  const result = gradeNumericResponses(run.questions, run.personaIds, responses);
  result.records = result.records.map((row) => ({ ...row, experimentId: version }));
  const settled = {
    ...run,
    result,
    status: result.incomplete || result.systems.length ? 'FAILED' : 'COMPLETED',
  };
  updateNumericReview(reviewId, { runs: { ...review.runs, [version]: settled } });
  return settled;
}

export function retryNumericRun(reviewId, version, now = Date.now()) {
  const review = getNumericReview(reviewId);
  const run = review.runs[version];
  if (run?.status !== 'FAILED') return run;
  const next = { ...run, status: 'RUNNING', startedAt: now, failure: undefined };
  updateNumericReview(reviewId, { runs: { ...review.runs, [version]: next } });
  return next;
}
