import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockQuestionSelectionApi } from '@/api/mocks/questionSelection';
import { checkQuestionText, maxQuestionLength, validateQuestion } from '@/utils/questionValidation';
import {
  canManageQuestion,
  confirmQuestionSelection,
  getSelectedQuestions,
  selectAllQuestions,
  storedQuestionIds,
  toEvidence,
  disputeSourceLine,
  toQuestion,
  toggleQuestionSelection,
  verifyQuestionSelection,
} from './questionSelectionState';

const signal = new AbortController().signal;
const selection = { reviewId: '3', questionIds: [1, 5], signal };

it('selects all from a partial selection and clears every checkbox on the next toggle', () => {
  const questions = [{ id: 1 }, { id: 5 }, { id: 8 }];
  const all = selectAllQuestions(questions, [5]);
  expect(all).toEqual([1, 5, 8]);
  expect(selectAllQuestions(questions, all)).toEqual([]);
  expect(selectAllQuestions(questions, [])).toEqual(all);
});

it('selects every question including manual questions without changing saved statuses', () => {
  const questions = [
    { id: 1, type: 'CASE_BASED', status: 'SELECTED' },
    { id: 5, type: 'MANUAL', status: 'DRAFT' },
    { id: 8, type: 'MISUNDERSTANDING', status: 'DRAFT' },
  ];
  expect(getSelectedQuestions(questions, selectAllQuestions(questions))).toEqual(questions);
  expect(storedQuestionIds(questions)).toEqual([1]);
  expect(selectAllQuestions([])).toEqual([]);
});

it('accepts ten questions and refuses an entire selection over the limit', () => {
  const questions = Array.from({ length: 10 }, (_, id) => ({ id }));
  expect(selectAllQuestions(questions)).toHaveLength(10);
  expect(selectAllQuestions([...questions, { id: 10 }])).toBeNull();
});

it('restores only saved selections and leaves checkbox changes outside the question list', () => {
  const questions = [
    { questionId: 1, sourceType: 'CASE_BASED', questionText: 'one', status: 'DRAFT' },
    { questionId: 5, sourceType: 'MANUAL', questionText: 'five', status: 'APPROVED' },
    { questionId: 8, sourceType: 'MISUNDERSTANDING', questionText: 'eight', status: 'SELECTED' },
  ].map(toQuestion);
  const saved = storedQuestionIds(questions);
  expect(saved).toEqual([5, 8]);
  const local = toggleQuestionSelection(toggleQuestionSelection(saved, 5), 1);
  expect(getSelectedQuestions(questions, local).map(({ text }) => text)).toEqual(['eight', 'one']);
  expect(storedQuestionIds(questions)).toEqual([5, 8]);
});

it('keeps the 10-question and 150-character UI limits', () => {
  const ids = Array.from({ length: 10 }, (_, index) => index);
  expect(toggleQuestionSelection(ids, 10)).toBe(ids);
  expect(toggleQuestionSelection(ids, 9)).toEqual(ids.slice(0, 9));
  expect(checkQuestionText('  ')).toBe('empty');
  expect(checkQuestionText('  ' + '한'.repeat(maxQuestionLength) + '  ')).toBeNull();
  expect(checkQuestionText('가 '.repeat(76))).toBe('length');
});

it.each([
  ['MANUAL', 'DRAFT', true],
  ['MANUAL', 'SELECTED', true],
  ['MANUAL', 'APPROVED', false],
  ['CASE_BASED', 'DRAFT', false],
  ['MISUNDERSTANDING', 'SELECTED', false],
])('allows management for %s/%s only when permitted', (type, status, allowed) => {
  expect(canManageQuestion({ type, status })).toBe(allowed);
});

it('uses document and case evidence with no placeholder output for absent source fields', () => {
  expect(
    toEvidence({
      generationReason: 'Reason',
      evidences: [
        {
          evidenceId: 1,
          filename: 'terms.pdf',
          sourcePage: 3,
          evidenceText: 'Excerpt',
          clauseTitle: null,
        },
        {
          evidenceId: 2,
          disputeCaseId: 9,
          caseTitle: null,
          evidenceText: 'Example',
          sourceUrl: 'https://example.com/source',
        },
        { evidenceId: 3, sourceUrl: null },
      ],
    }),
  ).toMatchObject({
    reason: 'Reason',
    sections: [
      { label: '관련 문서', entries: [{ id: 1, title: 'terms.pdf · PDF p.3', text: 'Excerpt' }] },
      { label: '관련 분쟁사례', entries: [{ id: 2, title: '', text: 'Example' }] },
    ],
    references: [{ url: 'https://example.com/source' }],
  });
  expect(toEvidence({ generationReason: null, evidences: [] })).toBeNull();
});

it('preserves distinct reference URLs in API order even when the evidence contains only URLs', () => {
  const first = 'https://example.com/cases/' + 'long-path'.repeat(40) + '?part=1&lang=ko';
  const second = 'https://example.org/reports/file.pdf#page=4';
  expect(
    toEvidence({
      evidences: [first, null, ' ', first, second].map((sourceUrl) => ({ sourceUrl })),
    }),
  ).toMatchObject({
    sections: [],
    references: [{ url: first }, { url: second }],
  });
  expect(toEvidence({ evidences: [{ sourceUrl: '' }, { sourceUrl: '   ' }] })).toBeNull();
});

it('confirms the selected IDs once and hands off the server review ID', async () => {
  const api = {
    confirm: vi.fn().mockResolvedValue({ reviewId: 3, currentStep: 'ANSWER_APPROVE' }),
    getReview: vi.fn(),
  };
  await expect(confirmQuestionSelection({ api, ...selection })).resolves.toEqual({
    status: 'saved',
    reviewId: 3,
  });
  expect(api.confirm).toHaveBeenCalledExactlyOnceWith(selection);
  expect(api.getReview).not.toHaveBeenCalled();
});

it.each([
  ['ANSWER_APPROVE', { status: 'saved', reviewId: 3 }],
  ['QUESTION_SELECT', { status: 'unconfirmed' }],
  ['ANALYZING', { status: 'unconfirmed' }],
])(
  'checks the actual %s step after a lost response without repeating the write',
  async (currentStep, expected) => {
    const api = {
      confirm: vi.fn().mockRejectedValue({ code: 'ERR_NETWORK' }),
      getReview: vi.fn().mockResolvedValue({ reviewId: 3, currentStep }),
    };
    await expect(
      confirmQuestionSelection({ api, ...selection, scope: currentStep }),
    ).resolves.toEqual(expected);
    expect(api.getReview).toHaveBeenCalledExactlyOnceWith({ reviewId: '3', signal });
    expect(api.confirm).toHaveBeenCalledTimes(1);
  },
);

it('keeps an unresolved save locked and rechecks with a read only', async () => {
  const api = {
    confirm: vi.fn().mockRejectedValue({ status: 500 }),
    getReview: vi
      .fn()
      .mockRejectedValueOnce({ status: 500 })
      .mockResolvedValueOnce({ reviewId: 3, currentStep: 'ANSWER_APPROVE' }),
  };
  await expect(confirmQuestionSelection({ api, ...selection })).resolves.toEqual({
    status: 'unconfirmed',
  });
  await expect(verifyQuestionSelection({ api, ...selection })).resolves.toEqual({
    status: 'saved',
    reviewId: 3,
  });
  expect(api.confirm).toHaveBeenCalledTimes(1);
  expect(api.getReview).toHaveBeenCalledTimes(2);
});

it('allows a retry with the same selected IDs after a confirmed AI failure', async () => {
  const api = {
    confirm: vi
      .fn()
      .mockRejectedValueOnce({ status: 502, code: 'AI_CALL_FAILED' })
      .mockResolvedValueOnce({ reviewId: 3, currentStep: 'ANSWER_APPROVE' }),
    getReview: vi.fn(),
  };
  const params = { api, ...selection, scope: 'ai-failure-retry' };

  await expect(confirmQuestionSelection(params)).resolves.toEqual({ status: 'retry' });
  await expect(confirmQuestionSelection(params)).resolves.toEqual({ status: 'saved', reviewId: 3 });
  expect(api.confirm.mock.calls).toEqual([[selection], [selection]]);
  expect(api.getReview).not.toHaveBeenCalled();
});

it.each(['INVALID_REVIEW_STATUS', 'REVIEW_LOCKED', 'INVALID_QUESTION_STATUS'])(
  'clears the pending write after a definitive %s rejection',
  async (code) => {
    const api = {
      confirm: vi.fn().mockRejectedValue({ status: 409, code }),
      getReview: vi.fn(),
    };
    const scope = 'definitive-' + code;
    await expect(confirmQuestionSelection({ api, ...selection, scope })).resolves.toEqual({
      status: 'retry',
    });
    expect(api.getReview).not.toHaveBeenCalled();
    await confirmQuestionSelection({ api, ...selection, scope });
    expect(api.confirm).toHaveBeenCalledTimes(2);
  },
);

it('keeps a processing conflict locked after reload and unlocks only after approval is confirmed', async () => {
  const storage = new Map();
  vi.stubGlobal('sessionStorage', {
    getItem: (key) => storage.get(key),
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  });
  try {
    const api = {
      confirm: vi.fn().mockRejectedValue({ status: 409, code: 'REVIEW_PROCESSING' }),
      getReview: vi.fn().mockResolvedValue({ reviewId: 3, currentStep: 'QUESTION_SELECT' }),
    };
    const params = { api, ...selection, scope: 'processing-test' };
    await expect(confirmQuestionSelection(params)).resolves.toEqual({ status: 'unconfirmed' });
    expect([...storage.values()]).toEqual(['1']);
    vi.resetModules();
    const reloaded = await import('./questionSelectionState');
    expect(reloaded.selectionAttempt(params.scope, params.reviewId).isPending()).toBe(true);
    await expect(reloaded.verifyQuestionSelection(params)).resolves.toEqual({
      status: 'unconfirmed',
    });
    await expect(reloaded.confirmQuestionSelection(params)).resolves.toEqual({
      status: 'unconfirmed',
    });
    expect(api.confirm).toHaveBeenCalledTimes(1);
    api.getReview.mockResolvedValueOnce({ reviewId: 3, currentStep: 'ANSWER_APPROVE' });
    await expect(reloaded.verifyQuestionSelection(params)).resolves.toEqual({
      status: 'saved',
      reviewId: 3,
    });
    expect(storage.size).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});

describe('question mock API', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  async function complete(operation) {
    await vi.runAllTimersAsync();
    return operation;
  }

  it('creates, edits and deletes persistent manual questions without altering another review', async () => {
    const api = createMockQuestionSelectionApi();
    const input = { reviewId: '101', signal };
    const created = await complete(
      api.create({ ...input, questionText: '통원 치료의 최대 보장금액은 얼마인가요?' }),
    );
    expect(created).toMatchObject({
      questionId: expect.any(Number),
      sourceType: 'MANUAL',
      status: 'DRAFT',
    });
    const update = {
      ...input,
      questionId: created.questionId,
      questionText: '외래 진료의 자기부담금은 얼마인가요?',
    };
    const edited = await complete(api.update(update));
    expect(edited).toEqual({ ...created, questionText: update.questionText });
    expect(await complete(api.list(input))).toContainEqual(edited);
    expect(await complete(api.list({ ...input, reviewId: '102' }))).not.toContainEqual(edited);
    await complete(api.remove(update));
    expect(await complete(api.list(input))).not.toContainEqual(edited);
  });

  it.each([
    ['1+1은 뭐야?', 'unrelated'],
    ['오늘 날씨는 어때?', 'unrelated'],
    ['삼성전자 주식을 사도 되나요?', 'unrelated'],
    ['여행자보험에서 항공권 취소 보장금액은 얼마인가요?', 'unrelated'],
    ['보험금은 언제 청구할 수 있나요?', 'format'],
    ['입원 치료의 보장 한도는 10만 원인가요?', 'binary'],
    ['입원일당은 얼마이고 면책기간은 며칠인가요?', 'compound'],
    ['입원비는 몇 원인가요? 통원비는 몇 원인가요?', 'compound'],
    ['ㅋㅋㅋㅋ', 'unsuitable'],
    ['asdf', 'unsuitable'],
    ['보헙금을 청구할 수 있나요?', 'spelling'],
    ['보험금을 청구할 수 잇나요?', 'spelling'],
  ])(
    'rejects %s without creating or replacing a saved manual question',
    async (questionText, reason) => {
      const api = createMockQuestionSelectionApi('validation-coverage');
      const input = { reviewId: '301', signal };
      const saved = await complete(
        api.create({ ...input, questionText: '입원 치료의 보장금액은 얼마인가요?' }),
      );
      const before = await complete(api.list(input));
      const failure = { code: 'INVALID_INPUT', mockQuestionIssue: { reason } };
      await complete(expect(api.create({ ...input, questionText })).rejects.toMatchObject(failure));
      await complete(
        expect(
          api.update({ ...input, questionId: saved.questionId, questionText }),
        ).rejects.toMatchObject(failure),
      );
      expect(await complete(api.list(input))).toEqual(before);
      await complete(api.remove({ ...input, questionId: saved.questionId }));
    },
  );

  it('shows a spacing advisory before saving and preserves explicitly accepted wording', async () => {
    const api = createMockQuestionSelectionApi('validation-coverage');
    const request = { reviewId: '302', signal, questionText: '보험금은 최대몇 회 지급되나요?' };
    const before = await complete(api.list(request));
    await complete(
      expect(api.create(request)).rejects.toMatchObject({
        code: 'INVALID_INPUT',
        mockQuestionIssue: { reason: 'spellingAdvisory' },
      }),
    );
    expect(await complete(api.list(request))).toEqual(before);
    const saved = await complete(api.create({ ...request, acceptAdvisory: true }));
    expect(saved.questionText).toBe(request.questionText);
    const corrected = '기왕증이 있는 경우 감액률은 몇 퍼센트인가요?';
    expect(
      await complete(
        api.update({ ...request, questionId: saved.questionId, questionText: corrected }),
      ),
    ).toMatchObject({ questionText: corrected });
  });

  it('returns approval state on reentry and prevents modification of approved questions', async () => {
    const api = createMockQuestionSelectionApi('restored');
    const input = { reviewId: '201', signal };
    const initial = await complete(api.list(input));
    expect(storedQuestionIds(initial.map(toQuestion))).toEqual([1, 3]);
    const details = await complete(api.evidence({ ...input, questionId: 1 }));
    expect(toEvidence(details).sections).toHaveLength(2);
    const rejected = expect(api.remove({ ...input, questionId: 3 })).rejects.toMatchObject({
      code: 'INVALID_QUESTION_STATUS',
    });
    await complete(rejected);
    await complete(api.confirm({ ...input, questionIds: [2, 3] }));
    const reopened = await complete(createMockQuestionSelectionApi('restored').list(input));
    expect(storedQuestionIds(reopened.map(toQuestion))).toEqual([2, 3]);
    expect(reopened.find(({ questionId }) => questionId === 3).status).toBe('APPROVED');
  });
});

it('checks every question, normalizes whitespace and question marks, and excludes the edited ID', () => {
  const questions = [
    { id: 1, text: '보험금 지급액은 얼마인가요?', status: 'DRAFT', type: 'CASE_BASED' },
    { id: 2, text: '보험료는 얼마인가요?', status: 'SELECTED', type: 'MANUAL' },
  ];
  expect(validateQuestion('  보험금  지급액은 얼마인가요 ？  ', questions).reason).toBe(
    'duplicate',
  );
  expect(validateQuestion('  보험금  지급액은 얼마인가요 ? ？  ', questions).reason).toBe(
    'duplicate',
  );
  expect(validateQuestion('보험료는 얼마인가요', questions).reason).toBe('duplicate');
  expect(validateQuestion('보험금 지급액은 얼마인가요?', questions, 2).reason).toBe('duplicate');
  expect(validateQuestion('보험료는 얼마인가요', questions, '2')).toMatchObject({
    status: 'WARNING',
    reason: 'insufficientConditions',
  });
  expect(validateQuestion('면책기간은 며칠인가요?', questions).status).toBe('PASS');
});

describe('evidence source line and reference list', () => {
  it('formats the dispute source and hides it without kind or date', () => {
    expect(disputeSourceLine({ docKind: 'DECISION', registeredAt: '2006-09-01' })).toBe(
      '금융감독원 · 분쟁조정결정례 · 2006.09.01 게시',
    );
    expect(disputeSourceLine({ docKind: 'CASE', registeredAt: '2024-01-31' })).toBe(
      '금융감독원 · 분쟁사례 · 2024.01.31 게시',
    );
    expect(disputeSourceLine({ docKind: 'STANDARD', registeredAt: '2020-05-06' })).toBe(
      '금융감독원 · 분쟁처리기준 · 2020.05.06 게시',
    );
    expect(disputeSourceLine({ docKind: null, registeredAt: '2020-05-06' })).toBeNull();
    expect(disputeSourceLine({ docKind: 'CASE', registeredAt: null })).toBeNull();
    expect(disputeSourceLine({ docKind: 'PRECEDENT', registeredAt: '2020-05-06' })).toBeNull();
  });

  it('adds source lines to cards and lists every distinct reference URL without case titles', () => {
    const url = 'https://www.fss.or.kr/fss/bbs/B0000390/view.do?nttId=64440&menuNo=201193';
    const evidence = toEvidence({
      evidences: [
        { evidenceId: 1, filename: '설명서.pdf', evidenceText: '[상품설명서 근거] 50%' },
        { evidenceId: 2, filename: '약관.pdf', evidenceText: '[약관 근거] 제3조' },
        {
          evidenceId: 3,
          caseChunkId: 7,
          disputeCaseId: 9,
          caseTitle: '연령한정 특약',
          evidenceText: '사례',
          sourceUrl: url,
          docKind: 'DECISION',
          sourceKey: '64440',
          registeredAt: '2006-09-01',
        },
        // 원문이 지워진 근거: 출처 필드가 모두 null
        { evidenceId: 4, caseTitle: '다른 사례', evidenceText: '사본', docKind: null },
        { evidenceId: 5, caseChunkId: 8, caseTitle: '같은 URL', sourceUrl: ` ${url} ` },
        { evidenceId: 6, caseChunkId: 9, caseTitle: '두 번째', sourceUrl: 'https://example.com/2' },
      ],
    });
    const [documents, cases] = evidence.sections;
    expect(documents.entries.map(({ source }) => source)).toEqual([
      '출처: 업로드한 상품설명서',
      undefined,
    ]);
    expect(cases.entries.map(({ source }) => source)).toEqual([
      '금융감독원 · 분쟁조정결정례 · 2006.09.01 게시',
      undefined,
      undefined,
      undefined,
    ]);
    expect(evidence.references).toEqual([{ url }, { url: 'https://example.com/2' }]);
  });
});
