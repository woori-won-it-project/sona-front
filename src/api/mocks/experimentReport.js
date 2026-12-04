// 개발용 목업 (?mock=1): 08 개편 리포트 응답. 서버 GET /experiments/{id}/report 와 같은 모양이다 (이슈 #43).
// 문항은 공개 상품설명서 예시, 사람은 합성 인물이다. 결과는 시드로 고정해 새로고침해도 같다.
// scenario: 기본 · notReady(실험 미완료) · error(조회 실패) · legacy(읽기 기록 없는 예전 실험)

const QUESTIONS = [
  {
    title: '유방암 감액 기간',
    questionText: '유방암은 계약일로부터 며칠 경과 이전 발생 시 별도 지급률이 적용되나요?',
    options: [
      ['90일', false, true],
      ['730일', false, false],
      ['180일', true, false],
    ],
    reason:
      '유방암은 계약일부터 180일이 지나기 전에 지급사유가 생기면 가입금액의 10%만 지급합니다.',
    evidence:
      '(다만, 유방암의 경우 계약일로부터 180일경과 이전에 지급사유 발생시에는 특약 보험가입금액의 10% 지급)',
    aside: true,
    // 금융지식 단계별 정답률과 오답 중 치명적 오답 비율: 실제 파일럿(WON 암보험 81명) 결과에 맞춤
    target: { HIGH: 0.19, MEDIUM: 0.41, LOW: 0.26 },
    criticalShare: 0.66,
  },
  {
    title: '암주요치료비 횟수',
    questionText: '최초 암 진단 후 지급기간 동안 암주요치료비는 최대 몇 회까지 지급되나요?',
    options: [
      ['5회', false, false],
      ['10회', true, false],
      ['20회', false, true],
    ],
    reason: '암주요치료비는 최초 암진단확정일부터 최대 10년간, 최대 10회 지급됩니다.',
    evidence: '최초 암진단확정일부터 10년 이내 최대 10회 지급',
    aside: false,
    target: { HIGH: 1, MEDIUM: 0.7, LOW: 0.37 },
    criticalShare: 0.05,
  },
  {
    title: '최초 암수술비',
    questionText: '암의 직접 치료를 위한 최초 수술 때 지급액은 얼마인가요?',
    options: [
      ['1,000만원', false, true],
      ['150만원', false, false],
      ['500만원', true, false],
    ],
    reason: '가입금액 1,000만원 기준으로 최초 수술 시 500만원, 2회 이후에는 150만원입니다.',
    evidence: '최초 1회 500만원, 2회이후 150만원',
    aside: false,
    target: { HIGH: 0.81, MEDIUM: 1, LOW: 1 },
    criticalShare: 0.1,
  },
  {
    title: '암입원 1회 한도',
    questionText: '암직접치료입원급여금은 1회 입원당 최대 며칠까지 지급되나요?',
    options: [
      ['180일', false, true],
      ['90일', false, false],
      ['120일', true, false],
    ],
    reason: '설명서는 1회 입원당 지급일수를 120일로 제한합니다.',
    evidence: '(1회 입원당 지급일수 120일한도)',
    aside: true,
    target: { HIGH: 0.96, MEDIUM: 0.19, LOW: 0 },
    criticalShare: 1,
  },
  {
    title: '요양병원 입원 1회 한도',
    questionText: '요양병원암입원특약의 요양병원 입원비는 1회 입원당 최대 며칠까지 지급되나요?',
    options: [
      ['30일', false, false],
      ['90일', false, true],
      ['60일', true, false],
    ],
    reason: '요양병원암입원비는 1회 입원당 60일 한도로 지급합니다.',
    evidence: '요양병원암입원비의 지급일수는 1회 입원당 60일을 최고한도로 합니다.',
    aside: false,
    target: { HIGH: 0.93, MEDIUM: 0.3, LOW: 0.11 },
    criticalShare: 0.78,
  },
  {
    title: '요양병원 누적 한도',
    questionText:
      '동일한 질병으로 요양병원에 입원한 경우, 누적 지급일수 한도를 초과하는 기준은 며칠인가요?',
    options: [
      ['730일', false, true],
      ['180일', false, false],
      ['365일', true, false],
    ],
    reason: '동일 질병의 누적 지급일수가 365일을 넘으면 그 뒤에는 지급하지 않습니다.',
    evidence: '누적 총 지급일수가 365일을 초과 시에는 지급하지 않습니다.',
    aside: false,
    target: { HIGH: 0.89, MEDIUM: 0.56, LOW: 0.81 },
    criticalShare: 1,
  },
];

// 실제 고정 패널과 같은 구성: 나이 3 × 가구 3 × 금융지식 3, 칸마다 3명 = 81명
const PER_CELL = 3;
const SURNAMES = ['김', '이', '박', '최', '정', '강', '조', '윤', '장'];
const GIVEN = ['서연', '도윤', '지우', '하준', '수아', '시우', '하은', '주원', '지민'];
// 81명 모두 다른 합성 이름 (성 9 × 이름 9)
const nameOf = (id) => SURNAMES[(id - 1) % 9] + GIVEN[Math.floor((id - 1) / 9) % 9];
const OCCUPATIONS = [
  '사무원',
  '자영업',
  '교사',
  '간호사',
  '개발자',
  '무직',
  '영업직',
  '공무원',
  '주부',
];
const AGES = [
  ['TWENTIES', 27],
  ['FORTIES', 45],
  ['SIXTIES', 64],
];
const HOUSES = ['SINGLE', 'FAMILY', 'WITH_CHILDREN'];
// [금융지식, 기본 정답 경향, 꼼꼼함, 메모 구간 수]
const LITERACY = [
  ['HIGH', 0.85, 0.75, 4],
  ['MEDIUM', 0.55, 0.5, 3],
  ['LOW', 0.38, 0.3, 1],
];
const KEYS = ['A', 'B', 'C'];

// 결정적 난수 (같은 사람·문항이면 언제나 같은 값)
const rand = (a, b) => {
  let x = (a * 374761393 + b * 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};
const round1 = (v) => Math.round(v * 10) / 10;
const pct = (a, b) => (b ? round1((a / b) * 100) : 0);
const level = (accuracy) => (accuracy < 50 ? 'RISK' : accuracy < 80 ? 'CAUTION' : 'GOOD');

function answerFor(id, q, { ageGroup, literacy, legacy }) {
  // 40대는 기억 배수가 가장 커서 조금 더 맞힌다 (실제 규칙과 같은 방향)
  const correct =
    rand(id, q.questionId) <
    Math.min(1, q.target[literacy] + (ageGroup === 'FORTIES' ? 0.05 : -0.025));
  const seen =
    correct ||
    rand(id, q.questionId + 50) < (q.aside ? 0.1 : 0.5) + (literacy === 'HIGH' ? 0.2 : 0);
  const inMemo = seen && rand(id, q.questionId + 90) < (correct ? 0.7 : 0.05);
  const critical = !correct && rand(id, q.questionId + 7) < q.criticalShare;
  const option = correct
    ? q.options.findIndex(([, c]) => c)
    : q.options.findIndex(([, c, crit]) => !c && crit === critical);
  let cause;
  if (correct) cause = inMemo ? 'CORRECT_FROM_MEMO' : 'CORRECT_WITHOUT_MEMO';
  else if (legacy) cause = 'UNKNOWN';
  else if (!seen) cause = 'NOT_SEEN';
  else cause = inMemo ? 'REMEMBERED_BUT_WRONG' : 'NOT_REMEMBERED';
  return {
    answer: {
      questionId: q.questionId,
      selectedOption: KEYS[option],
      selectedOptionText: q.options[option][0],
      gradingResult: correct ? 'CORRECT' : 'INCORRECT',
      critical,
      reason: '메모에 적은 내용을 기준으로 골랐어요.',
      cause,
    },
    seen,
    inMemo,
  };
}

export function buildMockExperimentReport({ reviewId, experimentId, legacy = false }) {
  const questions = QUESTIONS.map((q, i) => ({ ...q, questionId: 101 + i, number: i + 1 }));
  const people = [];
  let id = 0;
  for (const [ageGroup, age] of AGES)
    for (const household of HOUSES)
      for (const [literacy, base, diligence, chunks] of LITERACY)
        for (let k = 0; k < PER_CELL; k += 1) {
          id += 1;
          const raw = questions.map((q) => answerFor(id, q, { ageGroup, literacy, legacy }));
          const answers = raw.map((r) => r.answer);
          const memo = [
            '이 보험은 암 진단·수술·입원을 보장하는 상품이다.',
            ...raw
              .filter((r) => r.inMemo)
              .map((r) => {
                const q = questions.find((x) => x.questionId === r.answer.questionId);
                return `${q.title}: ${q.options.find(([, c]) => c)[0]}`;
              }),
            '세부 조건과 예외가 많아 가입 전에 확인이 필요하다.',
          ];
          const text = memo.map((line) => `- ${line}`).join('\n');
          // 답할 때 본 메모 줄 (1부터): 정답을 적어 둔 줄. 예전 실험은 기록 없음(null)
          let memoLine = 2;
          for (const r of raw) {
            r.answer.memoLines = legacy ? null : r.inMemo ? [memoLine++] : [];
          }
          const correctCount = answers.filter((a) => a.gradingResult === 'CORRECT').length;
          people.push({
            raw,
            report: {
              reviewPersonaId: id,
              personaId: id,
              name: nameOf(id),
              age: age - (id % 7),
              sex: id % 2 ? '여자' : '남자',
              ageGroup,
              household,
              financialLiteracy: literacy,
              finScore: round1(40 + base * 60),
              diligence,
              education: id % 3 ? '4년제 대학교' : '고등학교',
              occupation: OCCUPATIONS[id % OCCUPATIONS.length],
              description: `${nameOf(id)} 씨는 합성 데이터로 만든 가상 인물입니다.`,
              score: pct(correctCount, questions.length),
              correctCount,
              criticalCount: answers.filter((a) => a.critical).length,
              memo: {
                text,
                firstImpression: '보장 내용이 많아서 한 번에 다 기억하기는 어렵다.',
                budget: legacy ? null : chunks * 480,
                length: text.length,
                readCount: legacy ? null : 600 + (id % 7) * 40,
                totalSentences: legacy ? null : 929,
              },
              missedQuestionIds: legacy
                ? []
                : raw
                    .filter((r) => !r.seen && rand(id, r.answer.questionId + 3) < 0.5)
                    .map((r) => r.answer.questionId),
              maskedTerms:
                literacy === 'LOW'
                  ? ['보험금 지급기간', '부활(효력회복)']
                  : literacy === 'MEDIUM'
                    ? ['선택특약']
                    : [],
              answers,
            },
          });
        }

  const questionReports = questions.map((q) => {
    const rows = people.map((p) => p.raw.find((r) => r.answer.questionId === q.questionId));
    const correct = rows.filter((r) => r.answer.gradingResult === 'CORRECT').length;
    const critical = rows.filter((r) => r.answer.critical).length;
    const accuracy = pct(correct, rows.length);
    const accuracyByLiteracy = {};
    for (const [lit] of LITERACY) {
      const group = people.filter((p) => p.report.financialLiteracy === lit);
      const ok = group.filter(
        (p) =>
          p.raw.find((r) => r.answer.questionId === q.questionId).answer.gradingResult ===
          'CORRECT',
      ).length;
      accuracyByLiteracy[lit] = pct(ok, group.length);
    }
    const count = (cause) => rows.filter((r) => r.answer.cause === cause).length;
    return {
      questionId: q.questionId,
      number: q.number,
      title: q.title,
      questionText: q.questionText,
      correctAnswer: q.options.find(([, c]) => c)[0],
      referenceReason: q.reason,
      level: level(accuracy),
      accuracy,
      correctCount: correct,
      wrongCount: rows.length - correct - critical,
      criticalCount: critical,
      undeterminedCount: 0,
      options: q.options.map(([text, c, crit], i) => ({
        key: KEYS[i],
        text,
        correct: c,
        critical: crit,
        count: rows.filter((r) => r.answer.selectedOption === KEYS[i]).length,
      })),
      accuracyByLiteracy,
      causes: {
        notSeen: count('NOT_SEEN'),
        notRemembered: count('NOT_REMEMBERED'),
        rememberedButWrong: count('REMEMBERED_BUT_WRONG'),
        unknown: count('UNKNOWN'),
      },
      evidence: {
        text: q.evidence,
        aside: q.aside,
        readCount: legacy ? null : rows.filter((r) => r.seen).length,
      },
    };
  });
  const personas = people.map((p) => p.report);
  return {
    experimentId,
    reviewId,
    roundNumber: 1,
    createdAt: '2026-11-29T14:02:11',
    summary: {
      personaCount: personas.length,
      questionCount: questionReports.length,
      averageScore: round1(personas.reduce((s, p) => s + p.score, 0) / personas.length),
      riskyQuestionCount: questionReports.filter((q) => q.level === 'RISK').length,
      overconfidentPersonaCount: personas.filter((p) => p.criticalCount > 0).length,
    },
    questions: questionReports,
    personas,
  };
}

export function createMockExperimentReportApi({ scenario } = {}) {
  return {
    async getExperimentReport(scope) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      if (scenario === 'notReady') throw { status: 409, code: 'REPORT_NOT_READY' };
      if (scenario === 'error') throw { status: 500, code: 'INTERNAL_ERROR' };
      return buildMockExperimentReport({ ...scope, legacy: scenario === 'legacy' });
    },
  };
}
