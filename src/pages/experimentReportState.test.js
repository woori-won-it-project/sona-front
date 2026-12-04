import { describe, expect, it } from 'vitest';
import { buildMockExperimentReport } from '../api/mocks/experimentReport';
import {
  causeSentence,
  filterPersonas,
  mainCause,
  markSegments,
  memoEvidence,
  memoKeys,
  memoLines,
  readPersonaFilters,
  readSegmentState,
  segmentGrid,
  segmentReturnSearch,
  topProblems,
  weakestCells,
  withoutSegmentState,
  writeSegmentState,
} from './experimentReportState';

const question = (over = {}) => ({
  questionId: 1,
  number: 1,
  accuracy: 50,
  criticalCount: 0,
  wrongCount: 0,
  undeterminedCount: 0,
  causes: { notSeen: 0, notRemembered: 0, rememberedButWrong: 0, unknown: 0 },
  evidence: null,
  ...over,
});
const person = (over = {}) => ({
  reviewPersonaId: 1,
  name: '가',
  occupation: '사무원',
  ageGroup: 'TWENTIES',
  financialLiteracy: 'HIGH',
  household: 'SINGLE',
  score: 50,
  criticalCount: 0,
  answers: [],
  ...over,
});

describe('08 개편 리포트 계산 (이슈 #43)', () => {
  it('선택한 정답·오답·치명적 오답 기준으로 상위 세 문항을 정렬한다', () => {
    const qs = [
      question({ number: 1, accuracy: 80, wrongCount: 2, criticalCount: 0 }),
      question({ number: 2, accuracy: 20, wrongCount: 6, criticalCount: 2 }),
      question({ number: 3, accuracy: 30, wrongCount: 1, criticalCount: 6 }),
      question({ number: 4, accuracy: 90, wrongCount: 1, criticalCount: 0 }),
    ];
    expect(topProblems(qs, 10, 3, 'correct').map((q) => q.number)).toEqual([4, 1, 3]);
    expect(topProblems(qs, 10, 3, 'wrong').map((q) => q.number)).toEqual([2, 1, 3]);
    expect(topProblems(qs, 10, 3, 'critical').map((q) => q.number)).toEqual([3, 2, 1]);
    expect(qs.map((q) => q.number)).toEqual([1, 2, 3, 4]);
  });
  it('문제점 TOP 은 치명적 오답률, 전체 오답률, 문항 번호 순으로 고른다', () => {
    const qs = [
      question({ questionId: 1, number: 1, accuracy: 40, criticalCount: 0 }),
      question({ questionId: 2, number: 2, accuracy: 60, criticalCount: 30 }),
      question({ questionId: 3, number: 3, accuracy: 90, criticalCount: 0 }),
      question({ questionId: 4, number: 4, accuracy: 40, criticalCount: 0 }),
    ];
    expect(topProblems(qs, 81, 3).map((q) => q.number)).toEqual([2, 1, 4]);
  });

  it('전체 오답률이 낮아도 치명적 오답이 많은 문항을 먼저 표시하고 원본 순서를 유지한다', () => {
    const qs = [
      question({ questionId: 1, number: 1, accuracy: 0, criticalCount: 0 }),
      question({ questionId: 2, number: 2, accuracy: 90, criticalCount: 1 }),
      question({ questionId: 3, number: 3, accuracy: 50, criticalCount: 1 }),
      question({ questionId: 4, number: 4, accuracy: 50, criticalCount: 1 }),
    ];
    expect(topProblems(qs, 10).map((q) => q.number)).toEqual([3, 4, 2]);
    expect(topProblems(qs, 0).map((q) => q.number)).toEqual([3, 4, 2]);
    expect(qs.map((q) => q.number)).toEqual([1, 2, 3, 4]);
  });

  it('주된 원인은 가장 많은 틀린 원인, 틀린 사람이 없으면 없음', () => {
    expect(
      mainCause(question({ causes: { notSeen: 3, notRemembered: 5, rememberedButWrong: 0 } })),
    ).toBe('NOT_REMEMBERED');
    expect(mainCause(question())).toBeNull();
  });

  it('원인 문장: 괄호 속 근거면 읽은 사람 수를 말한다', () => {
    const q = question({
      causes: { notSeen: 50, notRemembered: 3, rememberedButWrong: 0 },
      evidence: { text: '(…)', aside: true, readCount: 13 },
    });
    expect(causeSentence(q, 81)).toBe('정답 문장이 괄호 안에 있어 81명 중 13명만 읽었어요');
    expect(causeSentence(question({ causes: { unknown: 4 } }), 81)).toBe(
      '이 실험에는 원인을 가를 읽기 기록이 없어요',
    );
  });

  it('고객 유형별 표: 평균·치명적 오답·문항 정답률, 사람 없는 칸은 null', () => {
    const qid = 7;
    const people = [
      person({
        score: 50,
        criticalCount: 1,
        answers: [{ questionId: qid, gradingResult: 'CORRECT' }],
      }),
      person({
        reviewPersonaId: 2,
        score: 100,
        criticalCount: 2,
        answers: [{ questionId: qid, gradingResult: 'INCORRECT' }],
      }),
    ];
    const cell = (grid) => grid[0].cells[0];
    expect(cell(segmentGrid(people)).value).toBe(75);
    expect(cell(segmentGrid(people, { metric: 'critical' })).value).toBe(3);
    expect(cell(segmentGrid(people, { metric: String(qid) })).value).toBe(50);
    expect(segmentGrid(people)[0].cells[1].value).toBeNull();
    expect(cell(segmentGrid(people, { household: 'FAMILY' })).value).toBeNull();
  });

  it('가장 이해가 낮은 칸은 평균 오름차순', () => {
    const people = [
      person({ score: 80 }),
      person({ reviewPersonaId: 2, financialLiteracy: 'LOW', score: 20 }),
      person({ reviewPersonaId: 3, ageGroup: 'SIXTIES', financialLiteracy: 'MEDIUM', score: 40 }),
    ];
    expect(weakestCells(people).map((c) => c.value)).toEqual([20, 40, 80]);
  });

  it('페르소나 필터: 틀린 문항·치명적 오답·검색', () => {
    const people = [
      person({ criticalCount: 1, answers: [{ questionId: 5, gradingResult: 'INCORRECT' }] }),
      person({
        reviewPersonaId: 2,
        name: '나',
        occupation: '교사',
        answers: [{ questionId: 5, gradingResult: 'CORRECT' }],
      }),
    ];
    expect(filterPersonas(people, { wrongQuestionId: '5' })).toHaveLength(1);
    expect(filterPersonas(people, { criticalOnly: true })).toHaveLength(1);
    expect(filterPersonas(people, { text: '교사' })[0].reviewPersonaId).toBe(2);
    expect(filterPersonas(people, readPersonaFilters(new URLSearchParams('lit=LOW')))).toHaveLength(
      0,
    );
  });

  it('메모: 줄로 나누고 정답 숫자를 형광펜 조각으로', () => {
    expect(memoLines('- 첫 줄\n-  둘째 줄\n\n')).toEqual(['첫 줄', '둘째 줄']);
    const keys = memoKeys([{ correctAnswer: '500만원' }, { correctAnswer: '120일' }]);
    expect(keys).toEqual(expect.arrayContaining(['500만원', '500만', '120일']));
    expect(markSegments('수술비 500만, 입원 120일', keys)).toEqual([
      { text: '수술비 ', mark: false },
      { text: '500만', mark: true },
      { text: ', 입원 ', mark: false },
      { text: '120일', mark: true },
    ]);
  });

  it('메모 칠하기는 페르소나가 답할 때 고른 줄만 문항과 이어 준다', () => {
    const qs = [question({ questionId: 1, number: 1 }), question({ questionId: 2, number: 2 })];
    const evidence = memoEvidence(
      [
        { questionId: 1, memoLines: [3] },
        { questionId: 2, memoLines: [3, 5] },
      ],
      qs,
    );
    expect(evidence.get(3).map((q) => q.number)).toEqual([1, 2]);
    expect(evidence.get(5).map((q) => q.number)).toEqual([2]);
    expect(evidence.has(1)).toBe(false);
    // 짐작으로 골랐으면 빈 목록, 기록이 없는 예전 실험이면 null
    expect(memoEvidence([{ questionId: 1, memoLines: [] }], qs).size).toBe(0);
    expect(memoEvidence([{ questionId: 1 }], qs)).toBeNull();
  });

  it('개발 목업은 서버 응답과 같은 모양이고 합계가 맞는다', () => {
    const report = buildMockExperimentReport({ reviewId: '201', experimentId: '1' });
    expect(report.summary.personaCount).toBe(report.personas.length);
    for (const q of report.questions) {
      const picked = q.options.reduce((s, o) => s + o.count, 0);
      expect(picked).toBe(report.personas.length);
      expect(q.correctCount + q.wrongCount + q.criticalCount + q.undeterminedCount).toBe(
        report.personas.length,
      );
    }
    // 실제 고정 패널과 같은 구성: 81명, 나이 × 가구 × 금융지식 27칸에 3명씩
    expect(report.personas).toHaveLength(81);
    expect(new Set(report.personas.map((p) => p.name)).size).toBe(81);
    const cells = new Map();
    for (const p of report.personas) {
      const key = `${p.ageGroup}/${p.household}/${p.financialLiteracy}`;
      cells.set(key, (cells.get(key) ?? 0) + 1);
    }
    expect(cells.size).toBe(27);
    expect([...cells.values()].every((n) => n === 3)).toBe(true);
    const legacy = buildMockExperimentReport({ reviewId: '201', experimentId: '1', legacy: true });
    expect(legacy.questions.every((q) => q.evidence.readCount === null)).toBe(true);
  });
});

it('groups low-literacy customers aged 60 and over consistently in the grid, summary and filter', () => {
  const senior = person({ age: 60, ageGroup: 'FORTIES', financialLiteracy: 'LOW', score: 33.3 });
  const middle = person({
    reviewPersonaId: 2,
    age: 59,
    ageGroup: 'FORTIES',
    financialLiteracy: 'LOW',
    score: 70,
  });
  const rows = segmentGrid([senior, middle]);
  expect(
    rows.find((row) => row.age === 'SIXTIES').cells.find((cell) => cell.literacy === 'LOW').people,
  ).toEqual([senior]);
  expect(weakestCells([senior, middle])[0]).toMatchObject({
    age: 'SIXTIES',
    literacy: 'LOW',
    value: 33.3,
  });
  expect(filterPersonas([senior, middle], { ageGroup: 'SIXTIES' })).toEqual([senior]);
});

describe('고객 유형별 상태를 주소에 둔다', () => {
  const questions = [{ questionId: 7 }];
  const read = (query) => readSegmentState(new URLSearchParams(query), questions);

  it('보는 값·가구 형태·선택 칸을 읽고, 잘못된 값은 기본값으로 둔다', () => {
    expect(read('segMetric=critical&segHouse=SINGLE&segCell=TWENTIES.MEDIUM')).toEqual({
      metric: 'critical',
      household: 'SINGLE',
      selected: { age: 'TWENTIES', literacy: 'MEDIUM' },
    });
    expect(read('segMetric=7').metric).toBe('7');
    expect(read('segMetric=8&segHouse=house&segCell=TWENTIES.MEDIUM.X')).toEqual({
      metric: 'average',
      household: null,
      selected: null,
    });
    expect(read('segCell=TWENTIES')).toMatchObject({ selected: null });
    expect(read('')).toEqual({ metric: 'average', household: null, selected: null });
  });

  it('쓸 때 기본값은 빼고 다른 파라미터(mock, 페르소나 필터)는 그대로 둔다', () => {
    const next = writeSegmentState(new URLSearchParams('mock=1&age=TWENTIES&segHouse=FAMILY'), {
      metric: 'average',
      household: null,
      selected: { age: 'SIXTIES', literacy: 'LOW' },
    });
    expect(next.toString()).toBe('mock=1&age=TWENTIES&segCell=SIXTIES.LOW');
  });

  it('버전·탭 이동에는 고객 유형별 전용 파라미터와 from=segments 를 넘기지 않는다', () => {
    const search = new URLSearchParams(
      'mock=1&from=segments&segMetric=critical&segHouse=SINGLE&segCell=TWENTIES.HIGH',
    );
    expect(withoutSegmentState(search).toString()).toBe('mock=1');
    expect(withoutSegmentState(new URLSearchParams('from=12&segCell=A.B')).toString()).toBe(
      'from=12',
    );
    expect(segmentReturnSearch(search).toString()).toBe(
      'segMetric=critical&segHouse=SINGLE&segCell=TWENTIES.HIGH',
    );
  });
});
