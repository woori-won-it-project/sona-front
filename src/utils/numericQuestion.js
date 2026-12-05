const types = {
  amount:
    /입원일당|지급\s*(?:액|금액|한도)|보장\s*(?:금액|한도)|보험금\s*한도|최대\s*(?:보험금|한도)|보험료|자기\s*부담금|공제\s*금액|(?:해약|만기)?환급금|금액/u,
  duration: /기간|일수|경과\s*일/u,
  frequency: /(?:지급|보장|이용|치료|수술|입원|통원)\s*횟수|횟수/u,
  rate: /(?:감액|지급|환급|할인|공제|부담|보장|인상)\s*(?:률|율)|비율|퍼센트/u,
  age: /(?:가입\s*가능\s*)?(?:연령|나이)|가입\s*기준\s*연령/u,
  quantity: /(?:최대\s*)?(?:보장\s*)?(?:건수|개수)|수량/u,
};

// Match the interrogative slot and its unit together. Fixed numbers are conditions.
const slots =
  /얼마(?:나)?|며칠(?:째)?|몇\s*(만\s*원|천\s*원|억\s*원|원|개월|달|일|년|주|시간|분|회|차례|번|%|퍼센트(?:포인트)?|프로|세|살|개|건|명|종)(?=$|[\s?!.,;]|째|부터|까지|인가|입니까|이에|이야|이니|예요|인지|이고|이며|을|를|씩|당)/gu;
// 묻는 말의 단위 뒤에 서술어가 띄어쓰기 없이 붙은 경우 ("몇번지급되나요"). 실험 문장으로 쓰이니 띄어 쓰게 한다
const gluedSlot =
  /몇\s*(?:만\s*원|천\s*원|억\s*원|원|개월|달|일|년|주|시간|분|회|차례|번|%|퍼센트|프로|세|살|개|건|명|종)(?:지급|받|나오|나와|보장|되|돼)/u;
const units = {
  원: ['amount', '원'],
  천원: ['amount', '원'],
  만원: ['amount', '원'],
  억원: ['amount', '원'],
  일: ['duration', '일'],
  주: ['duration', '주'],
  달: ['duration', '개월'],
  개월: ['duration', '개월'],
  년: ['duration', '년'],
  시간: ['duration', '시간'],
  분: ['duration', '분'],
  회: ['frequency', '회'],
  번: ['frequency', '회'],
  차례: ['frequency', '회'],
  '%': ['rate', '%'],
  퍼센트: ['rate', '%'],
  프로: ['rate', '%'],
  퍼센트포인트: ['rate', '%p'],
  세: ['age', '세'],
  살: ['age', '세'],
  개: ['quantity', '개'],
  건: ['quantity', '건'],
  명: ['quantity', '명'],
  종: ['quantity', '종'],
};

export function numericUnit(unit) {
  const compact = unit.toLowerCase().replace(/\s+/gu, '');
  const [type, canonicalUnit] = Object.hasOwn(units, compact)
    ? units[compact]
    : compact === '%p'
      ? ['rate', '%p']
      : [];
  return type ? { type, unit: canonicalUnit } : null;
}

function metric(text) {
  let result = null;
  for (const [type, pattern] of Object.entries(types)) {
    for (const match of text.matchAll(new RegExp(pattern.source, 'gu'))) {
      if (result == null || match.index > result.index) {
        result = { type, index: match.index };
      }
    }
  }
  return result?.type ?? null;
}

// 묻는 말 뒤에 '~인지/~는지'를 붙여 돌려 묻는 질문 ("몇 번 지급되는지 궁금합니다", "~인지 알 수 있을까요?")
const metaInquiry =
  /(?:얼마|며칠|몇\s*(?:일|개월|년|회|번|%|퍼센트|세|개|건)).{0,10}(?:인지|는지|하는지).{0,25}(?:안내되|명시되|기재되|확인할\s*수\s*있|알\s*수\s*있|궁금|알고\s*싶)/u;
const shortEnding = /(?:은|는|이|가|을|를)(?:요)?$/u;
const endingMetric = new RegExp(
  '(?:' +
    Object.values(types)
      .map((pattern) => pattern.source)
      .join('|') +
    ')$',
  'u',
);
// 묻는 말(몇·얼마·며칠)이 있을 때 질문으로 인정하는 어미: 존댓말(~요, ~죠, ~니까)과 ~는가/~인가.
// 반말(~야, ~니, ~나), 말줄임(~임), 어미 없음, '~는지요'는 ending 으로 막는다.
// 묻는 말이 없는 확인형("1000만원이겠죠?", "91일째 맞나요?")은 이 검사까지 오지 않는다
const questionEnding = /(?:요|죠|니까|습니까|는가|인가)$/u;
const indirectEnding = /(?:는|인|은|던)지요$/u;

function shortMetric(text) {
  const trimmed = text.trim();
  for (const candidate of [trimmed, trimmed.replace(shortEnding, '').trimEnd()]) {
    const unitSuffix = candidate.match(/\(([^()]+)\)$/u);
    const unit = unitSuffix ? numericUnit(unitSuffix[1]) : null;
    const stem = unit ? candidate.slice(0, unitSuffix.index).trimEnd() : candidate;
    if (!endingMetric.test(stem)) continue;
    const type = metric(stem);
    return { type, unit: unit?.type === type ? unit.unit : null };
  }
  return null;
}

// "A랑 B는 얼마", "A와 B의 지급액은 몇 %"처럼 묻는 대상을 둘 이상 늘어놓은 숫자 질문 (정답이 둘이 된다)
const listedTargets =
  /([가-힣A-Za-z0-9]+?)(이랑|랑|와|과|\s+및)\s+[가-힣A-Za-z0-9]+(?:은|는|의)\s+(?:[가-힣A-Za-z0-9]+(?:은|는|이|가)\s+)?(?:얼마|며칠|몇)/gu;
// '과'로 끝나는 낱말(경과, 초과, 치과 …)은 나열이 아니다
const wordEndingInGwa = /(?:경|초|결|효|통|부|성|일|치|외|내|안|인|학|기)과$/u;
// 두 대상의 차이·합계는 숫자 하나로 답한다
const singleCombined = /차이|합계|합산|합친|총액/u;

function listsNumericTargets(sentence) {
  if (singleCombined.test(sentence)) return false;
  for (const [, word, joiner] of sentence.matchAll(listedTargets)) {
    if (joiner.trim() === '및' || !wordEndingInGwa.test(word + joiner)) return true;
  }
  return false;
}

export function classifyNumericQuestion(text) {
  const sentence = text.replace(/[.!?。]+$/gu, '').trim();
  const matches = [...sentence.matchAll(slots)];
  const numericClauses = sentence.split(/\s*(?:;|\?|그리고|또한|및|이며|이고)\s*/u);
  const shortMetrics = numericClauses.map(shortMetric).filter(Boolean);
  const joinedMetrics = sentence.split(/(?:과|와|및)\s+/u);
  if (
    matches.length > 1 ||
    shortMetrics.length > 1 ||
    (joinedMetrics.length === 2 && joinedMetrics.every(shortMetric)) ||
    (matches.length && /각각|각기/u.test(sentence)) ||
    (matches.length && listsNumericTargets(sentence)) ||
    (matches.length && numericClauses.length > 1 && shortMetrics.length)
  )
    return { issue: 'compound' };

  if (metaInquiry.test(sentence)) return { issue: 'indirect' };
  if (!matches.length) {
    if (gluedSlot.test(sentence)) return { issue: 'spacing' };
    // 묻는 말 없이 항목 이름으로 끝나는 말줄임("최대 보장기간은?")도 리포트 문장이 되도록 존댓말 질문을 요구한다
    return shortMetric(sentence) ? { issue: 'ending' } : { issue: 'format' };
  }

  const [slot] = matches;
  const before = sentence.slice(0, slot.index);
  const after = sentence.slice(slot.index + slot[0].length);
  // A slot can stand alone or govern the question, including a relative start day.
  if (/^\s*(?:라는|인\s|인지를|인지도|인지에)/u.test(after)) return { issue: 'format' };
  // 묻는 말은 있는데 질문 어미 없이 끝난 경우 ("몇 % 지급?", "얼마 지급?")
  // 묻는 말로 끝나는 말줄임("얼마?", "몇 번까지?")도 리포트에 그대로 쓰이니 존댓말 어미를 요구한다
  if (!questionEnding.test(sentence) || indirectEnding.test(sentence)) return { issue: 'ending' };
  if (slot[1]) return numericUnit(slot[1]);
  if (slot[0].startsWith('며칠')) return numericUnit('일');
  const type = metric(before);
  return { type: type ?? (slot[0] === '얼마' ? 'amount' : null), unit: null };
}

export function requiresNumericAnswer(text) {
  return Boolean(text && !classifyNumericQuestion(text.normalize('NFKC')).issue);
}
