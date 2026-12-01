export const similarityThresholds = { high: 0.9, possible: 0.75 };

export function normalizeQuestionText(text) {
  return text
    .normalize('NFKC')
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .trim()
    .replace(/\s+/gu, ' ');
}

function comparable(text) {
  return normalizeQuestionText(text)
    .toLowerCase()
    .replace(/[“”"‘’]/gu, '')
    .replace(/(?<!\d),(?!\d)/gu, ' ')
    .replace(/\s+/gu, ' ')
    .replace(/[?!。.!\s]+$/gu, '');
}

function conditions(text) {
  return (
    text
      .match(
        /[+−-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s*(?:만\s*원|개월|퍼센트|원|일|년|회|번|세|개|건|%)?|[<>≤≥=]|이상|이하|초과|미만|이전|이후|이내|최초|최대|최소|연간|월간|보험연도|전체\s*(?:보험|계약)\s*기간|제외|않|없|불가|미지급|미적용|비보장|(?<![가-힣])안(?=\s)/gu,
      )
      ?.map((token) => token.replace(/\s+/gu, ''))
      .join('|') ?? ''
  );
}

function comparisonText(text) {
  return text
    .replace(/[\s?]/gu, '')
    .replace(/^(?:이|해당)(?:보험상품|상품|보험)(?:에서|의경우)/u, '')
    .replace(/몇일/gu, '며칠')
    .replace(/몇번/gu, '몇회')
    .replace(/몇살/gu, '몇세')
    .replace(/지급금액/gu, '지급액')
    .replace(/몇퍼센트/gu, '몇%')
    .replace(/(?:인가요|입니까|됩니까|되나요|나요|까요)$/u, '');
}

function similarity(left, right) {
  const a = [...left];
  const b = [...right];
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (const [i, char] of a.entries()) {
    const row = [i + 1];
    for (const [j, other] of b.entries()) {
      row.push(Math.min(previous[j + 1] + 1, row[j] + 1, previous[j] + Number(char !== other)));
    }
    previous = row;
  }
  return 1 - previous[b.length] / Math.max(a.length, b.length, 1);
}

export function duplicateQuestionIssue(questions, text, questionId) {
  const candidate = comparable(text);
  const candidateConditions = conditions(candidate);
  const comparison = comparisonText(candidate);
  let closest = null;
  let bestScore = 0;
  for (const question of questions) {
    if (question.status === 'DELETED' || typeof question.text !== 'string') continue;
    if (questionId != null && String(question.id) === String(questionId)) continue;
    const existing = comparable(question.text);
    const match = { id: question.id, text: question.text };
    if (existing === candidate) return { reason: 'duplicate', match };
    if (conditions(existing) !== candidateConditions) continue;
    const score = similarity(comparison, comparisonText(existing));
    if (score > bestScore) {
      closest = match;
      bestScore = score;
    }
  }
  if (bestScore >= similarityThresholds.high) return { reason: 'similarHigh', match: closest };
  if (bestScore >= similarityThresholds.possible)
    return { reason: 'similarPossible', match: closest };
  return null;
}
