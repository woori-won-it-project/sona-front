/** 09 수정 제안 화면 계산 (이슈 #47). 화면 컴포넌트와 나눠 두어 테스트한다 */

export function canSelectRevisionQuestion(question) {
  return (
    !question.suggested &&
    !question.generating &&
    !question.sourceUnavailableReason &&
    question.generationStatus !== 'SUCCEEDED'
  );
}

export function revisionProgressLabel(questions) {
  const generating = questions.filter((question) => question.generating).length;
  const completed = questions.filter(
    ({ suggested, generating, generationStatus }) =>
      !generating &&
      generationStatus !== 'FAILED' &&
      (suggested || generationStatus === 'SUCCEEDED'),
  ).length;

  if (!generating) return `수정 문구 생성 완료 ${completed} / ${questions.length}개`;
  if (!completed) return `수정 문구 생성 중 ${generating}개`;
  return `생성 완료 ${completed}개 · 생성 중 ${generating}개`;
}

/** 서버 change_type (sona-server SPEC 7.7) → 화면 라벨 */
export const CHANGE_LABELS = {
  WARNING_FIRST: '경고 먼저',
  UNHIDE: '괄호 꺼내기',
  SPLIT: '문장 나누기',
  PLAIN_TERM: '용어 풀이',
  REWORD: '표현 다듬기',
};

export const changeLabel = (type) => CHANGE_LABELS[type] ?? '표현 다듬기';

/** 이보다 길면 글자 비교를 하지 않고 통째로 바뀐 것으로 보여 준다 (브라우저가 멈추지 않게) */
const MAX_CELLS = 4_000_000;

/** 바뀐 곳 사이에 낀 이 길이 이하의 같은 글자는 바뀐 곳에 합친다 ('및'→'과' 사이의 한 글자 같은 조각이 흩어지지 않게) */
const STICKY = 3;

function push(list, type, text) {
  if (!text) return;
  const last = list[list.length - 1];
  if (last?.type === type) last.text += text;
  else list.push({ type, text });
}

/**
 * 원문과 수정문을 글자 단위로 비교한다.
 *
 * @returns {{ before: {type: 'same'|'removed', text: string}[], after: {type: 'same'|'added', text: string}[] }}
 *   before 를 이으면 원문, after 를 이으면 수정문이 된다
 */
export function diffText(original = '', revised = '') {
  const a = Array.from(original);
  const b = Array.from(revised);
  const n = a.length;
  const m = b.length;
  if (n * m > MAX_CELLS) {
    return {
      before: original ? [{ type: 'removed', text: original }] : [],
      after: revised ? [{ type: 'added', text: revised }] : [],
    };
  }
  // 뒤에서부터 최장 공통 부분열 길이
  const w = m + 1;
  const dp = new Int32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * w + j] =
        a[i] === b[j]
          ? dp[(i + 1) * w + j + 1] + 1
          : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
    }
  }
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      push(ops, 'same', a[i]);
      i++;
      j++;
    } else if (j >= m || (i < n && dp[(i + 1) * w + j] >= dp[i * w + j + 1])) {
      push(ops, 'del', a[i++]);
    } else {
      push(ops, 'ins', b[j++]);
    }
  }

  // 짧은 같은 조각을 앞뒤 바뀐 곳과 합쳐 한 덩어리로 보여 준다
  const before = [];
  const after = [];
  let del = '';
  let ins = '';
  const flush = () => {
    push(before, 'removed', del);
    push(after, 'added', ins);
    del = '';
    ins = '';
  };
  ops.forEach((op, k) => {
    if (op.type === 'del') del += op.text;
    else if (op.type === 'ins') ins += op.text;
    else {
      const between = k > 0 && k < ops.length - 1;
      if (between && Array.from(op.text).length <= STICKY && op.text.trim()) {
        del += op.text;
        ins += op.text;
        return;
      }
      flush();
      push(before, 'same', op.text);
      push(after, 'same', op.text);
    }
  });
  flush();
  return { before, after };
}

/** 틀린 원인 중 가장 많은 것 → 설명 문장 */
const CAUSE_TEXT = {
  notSeen: (n) => `틀린 사람 중 ${n}명은 이 문장을 아예 보지 못했어요.`,
  notRemembered: (n) => `틀린 사람 중 ${n}명은 문장을 봤지만 답할 때 기억하지 못했어요.`,
  rememberedButWrong: (n) => `틀린 사람 중 ${n}명은 내용을 기억했는데도 잘못 이해했어요.`,
};

/**
 * 수정 제안 진단: 무엇을 오해했나 · 왜 놓쳤나 · 어떻게 고쳤나.
 * 사람 수는 서버 실험 결과에서만 가져온다 (AI 가 쓴 숫자를 쓰지 않는다). 재료가 없으면 그 줄은 뺀다.
 */
export function diagnosis({
  personaCount,
  misread,
  correctAnswer,
  causes,
  readCount,
  aside,
  changeType,
  reason,
}) {
  const rows = [];
  if (misread?.option && misread.count > 0) {
    rows.push({
      label: '무엇을 오해했나',
      text:
        `${personaCount ? `${personaCount}명 중 ` : ''}${misread.count}명이 "${misread.option}" 보기를 골랐어요.` +
        (correctAnswer ? ` 정답은 "${correctAnswer}"예요.` : ''),
    });
  }
  const why = [];
  const top = Object.keys(CAUSE_TEXT)
    .filter((key) => (causes?.[key] ?? 0) > 0)
    .sort((a, b) => causes[b] - causes[a])[0];
  if (top) why.push(CAUSE_TEXT[top](causes[top]));
  if (readCount != null && personaCount) {
    why.push(
      `원문 이 부분을 ${personaCount}명 중 ${readCount}명${readCount < personaCount ? '만' : ''} 읽었어요${aside ? ' (괄호 속 문장)' : ''}.`,
    );
  } else if (aside) {
    why.push('원문이 괄호 속 문장이라 덜 읽혔어요.');
  }
  if (why.length) rows.push({ label: '왜 놓쳤나', text: why.join(' ') });
  if (reason || changeType) {
    rows.push({
      label: '어떻게 고쳤나',
      tag: changeType ? changeLabel(changeType) : null,
      text: reason ?? '',
    });
  }
  return rows;
}

/** 근거 줄: '원문 이 부분을 81명 중 58명만 읽음 · 바꾼 점' */
export function evidenceLine({ readCount, personaCount, aside, changes = [] }) {
  const parts = [];
  if (readCount != null && personaCount) {
    parts.push(
      `원문 이 부분을 ${personaCount}명 중 ${readCount}명${readCount < personaCount ? '만' : ''} 읽음${aside ? ' (괄호 속 문장)' : ''}`,
    );
  } else if (aside) {
    parts.push('원문이 괄호 속 문장이라 덜 읽힘');
  }
  return [...parts, ...changes.filter(Boolean)].join(' · ');
}
