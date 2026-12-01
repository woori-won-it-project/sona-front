const insuranceKeywords = {
  contract: /보험|계약|가입|갱신|해지|실효|부활|만기|계약자|피보험자|수익자/u,
  premium: /보험료|납입|납부|연체|납입\s*면제|담보|특약|보장\s*(?:개시|한도)/u,
  benefit: /보험금|지급|청구|수령|보장|보상|입원일당/u,
  health: /입원|통원|진단|수술|치료|검사|처방|암(?!호)|질병|상해|재해|사고|후유장해/u,
  limitation: /면책|감액|대기\s*기간|자기\s*부담금|공제\s*금액|지급\s*제한/u,
  refund: /(?:해약|만기)?환급금|환급률/u,
  documents: /약관|상품설명서|고지\s*의무|계약\s*전\s*알릴\s*의무/u,
};
const coverage =
  /보험금|보험료|가입\s*(?:연령|나이|조건|금액|한도)|(?:가입할|가입\s*가능)|보장|지급|면책|감액|공제|부담금|환급|특약|담보/u;
const offTopic = [
  /(?:오늘|내일|어제|현재)\s*(?:기온|날씨)(?:은|이|가|는)?\s*(?:몇\s*도|어떤|어때)|^(?:일기\s*예보|레시피|맛집)(?=\s)/u,
  /(?:지금|현재|오늘|내일|어제)(?:은|이|는)?\s*(?:(?:날짜|시간)(?:는|이|은)?\s*)?(?:몇\s*(?:시(?!간)|월|일|요일)|며칠|무슨\s*요일)|(?:야구|축구)\s*경기\s*(?:점수|득점)|(?:오늘|내일)\s*점심\s*(?:메뉴|가격)/u,
  /(?:보험|인용문|(?:이|해당)\s*질문)(?:이라는|이란)?\s*(?:단어|문장|글자|문구).{0,14}(?:몇\s*(?:글자|자|단어)|글자\s*수)/u,
  /(?:대한민국|한국|일본|미국)의?\s*(?:인구|수도|면적)|(?:세계|지구)의?\s*(?:인구|나이|둘레)|(?:태양계|올림픽)의?\s*(?:행성|메달|종목)|(?:한글|알파벳)의?\s*(?:자음|모음|글자).{0,10}몇\s*개/u,
  /^(?:하루|일주일|1\s*년|1\s*개월)(?:는|은|이)?\s*(?:며칠|몇\s*(?:일|주|개월|시간))|(?:사람|인간)의?\s*(?:뼈|심장)(?:는|은|이)?\s*몇\s*개/u,
  /(?:너(?:는|의|가)?|당신(?:은|의|이)?|챗봇(?:은|의)?|AI(?:는|의)?|챗GPT(?:는|의)?)\s*(?:나이|이름|생일|키|몸무게|몇\s*(?:살|세)|누구|어디\s*살)/iu,
];
const personal =
  /(?:^|\s)(?:키|몸무게|신장|체중|나이|생일|이름)(?:이|가|은|는)?\s*(?:몇\s*(?:cm|kg|센티|킬로|살|세|월|일|글자)|뭐|무엇|언제)|^(?:안녕(?:하세요|하니)?|반가워(?:요)?|뭐\s*해(?:요)?|잘\s*지내(?:요)?|몇\s*살(?:이야|이니|이에요))/iu;
const unrelatedTopics =
  /일기\s*예보|맛집|레시피|점심\s*메뉴|연예인|게임\s*공략|(?:파이썬|자바스크립트)\s*(?:코드|문법)|주식\s*(?:시세|추천|매수|투자|을?\s*사도)/u;
const arithmetic = /\d\s*[+−×÷*/=]\s*[+-]?\d/u;
const justMath =
  /(?:^|[\s:])(?:\(?\s*[+-]?\d+(?:\.\d+)?\s*(?:[+−×÷*/]|더하기|빼기|곱하기|나누기)\s*)+\d+(?:\.\d+)?\s*\)?(?:은|는|이|가)?\s*(?:얼마|몇|뭐|무엇|계산)/u;
const casualPersonal =
  /(?:너는|당신은|챗봇은|AI는|너의|당신의).{0,24}(?:취미|식사|밥|연락처|몇\s*살|나이|이름)|(?:^|\s)(?:아침|점심|저녁|밥|식사|잠)(?:은|이|을|를)?\s*(?:몇\s*(?:번|시|시간)|얼마|언제)/iu;
const corporate =
  /보험\s*(?:회사|사)(?:의|는|가|은)?\s*(?:직원|임직원|사원|지점|매출|자산|주가|시장점유율|광고\s*모델|설립|창립|창업)|(?:보험회사|보험사)(?:는|가|의)?\s*몇\s*년(?:도)?에\s*(?:설립|창립|창업)|상품\s*설명서(?:의|는|가|은)?\s*(?:총\s*)?(?:몇\s*(?:페이지|쪽|장)|페이지\s*수)/u;
const corporateQuestion =
  /(?:직원|임직원|사원)(?:은|이|수는)?\s*몇\s*명(?!\s*(?:까지|이상|이하|부터|이내))|(?:지점|점포)(?:은|이|수는)?\s*몇\s*개|광고\s*모델.{0,18}몇\s*(?:살|세)|몇\s*년(?:도)?에\s*(?:설립|창립|창업)|설립\s*(?:연도|년도)|(?:매출|자산|주가|점유율)(?:은|이|는)?\s*(?:얼마|몇)|(?:몇\s*(?:페이지|쪽|장)|페이지\s*수)(?:인가|입니까|예요|이야|인지|나요|$)/u;

export function questionTopicIssue(text) {
  const insurance = Object.values(insuranceKeywords).some((pattern) => pattern.test(text));
  const aboutCoverage = coverage.test(text);
  if (corporate.test(text) && (!aboutCoverage || corporateQuestion.test(text))) return 'purpose';
  if (
    offTopic.some((pattern) => pattern.test(text)) ||
    (!aboutCoverage && (personal.test(text) || casualPersonal.test(text) || justMath.test(text))) ||
    (!insurance && (unrelatedTopics.test(text) || arithmetic.test(text)))
  )
    return 'unrelated';
  return insurance ? null : 'uncertainTopic';
}

const measures = [
  ['waiting', /면책\s*기간|대기\s*기간/u, /\d+(?:\.\d+)?\s*(?:일|개월|달|년|주)/u],
  ['reducedPeriod', /감액\s*기간/u, /\d+(?:\.\d+)?\s*(?:일|개월|달|년|주)/u],
  ['coveragePeriod', /보장\s*기간/u, /\d+(?:\.\d+)?\s*(?:일|개월|달|년|주)/u],
  ['frequency', /(?:지급\s*)?횟수|몇\s*(?:회|번|차례)/u, /\d+(?:\.\d+)?\s*(?:회|번|차례)/u],
  [
    'rate',
    /(?:감액|지급|환급)\s*(?:률|율)|(?:지급|환급)\s*비율/u,
    /\d+(?:\.\d+)?\s*(?:%|퍼센트|프로)/u,
  ],
  ['payout', /지급\s*(?:금액|액|한도)|실제\s*보험금/u, /\d[\d,.]*\s*(?:만\s*|억\s*|천\s*)?원/u],
  ['premium', /보험료/u, /\d[\d,.]*\s*(?:만\s*|억\s*|천\s*)?원/u],
  ['deductible', /자기\s*부담금|공제\s*금액/u, /\d[\d,.]*\s*(?:만\s*|억\s*|천\s*)?원/u],
  ['age', /가입\s*(?:가능\s*)?(?:나이|연령)/u, /\d+\s*(?:살|세)/u],
];
const declaredBoundary =
  /(?:라면|다면|일\s*때|(?:될|했을|하는)\s*때|(?:인|일|하는)\s*경우|인\s*(?:보험|상품)(?:의|에서)|(?<!\d)[,;](?!\d))/gu;
const differentSubject =
  /(?:다른|별도|타|두\s*번째|신규)\s*(?:보험|상품|특약)|(?<![A-Za-z])[A-Z]\s*(?:보험|상품|특약)/u;
const differentScope = /월간|연간|전체\s*(?:보험|계약)\s*기간|최초|최대|최소/gu;

function declaredAmount(text, measure, value) {
  const declaration = new RegExp(
    '(?:' +
      measure.source +
      ')(?:은|는|이|가|을|를)?\\s*(?:최대\\s*|최소\\s*)?(?:' +
      value.source +
      ')',
    'u',
  );
  return declaration.test(text);
}

function answerLeak(text) {
  if (/(?:정답|기준\s*답안)(?:은|이|:)?\s*[+-]?\d/u.test(text)) return 'answerRevealed';
  const parts = text.split(declaredBoundary);
  if (parts.length < 2) return null;
  const target = parts.at(-1);
  const given = parts.slice(0, -1).join(' ');
  const priorScope = given.match(differentScope) ?? [];
  const askedScope = target.match(differentScope) ?? [];
  if (
    (differentSubject.test(target) &&
      target.match(differentSubject)[0] !== given.match(differentSubject)?.[0]) ||
    (priorScope.length &&
      askedScope.length &&
      !askedScope.some((token) => priorScope.includes(token)))
  )
    return null;

  for (const [key, measure, value] of measures) {
    if (!measure.test(target)) continue;
    if (
      key === 'premium' &&
      /(?:1\s*년간|연간|연\s*보험료|합계|총\s*납부)/u.test(target) &&
      /월\s*보험료|매월|월간/u.test(given)
    )
      continue;
    if (declaredAmount(given, measure, value)) return 'answerRevealed';
    if (
      key === 'frequency' &&
      /\d+\s*(?:회|번|차례)(?:만|에\s*한해)?\s*(?:지급|보장)/u.test(given) &&
      (priorScope.length === 0 || askedScope.some((token) => priorScope.includes(token)))
    ) {
      return 'answerRevealed';
    }
    if (
      ['waiting', 'coveragePeriod', 'frequency'].includes(key) &&
      value.test(given) &&
      !measures.some(
        ([other, otherMeasure, otherValue]) =>
          other !== key && declaredAmount(given, otherMeasure, otherValue),
      )
    ) {
      return 'possibleAnswerReveal';
    }
  }
  if (
    /^\s*(?:며칠|몇\s*(?:년|회|일|개월|%)|얼마)/u.test(target) &&
    measures.some(([, measure, value]) => declaredAmount(given, measure, value))
  ) {
    return 'possibleAnswerReveal';
  }
  return null;
}

const biased =
  /당연히|(?:충분히\s*많이|길수록\s*좋|짧을)\s*[^?;]{0,18}(?:텐데|겠지만)|(?:분명히|틀림없이).{0,20}(?:텐데|겠지만)/u;
const explicitBasis =
  /연간|매년|연\s*보험료|보험연도|연\s*1회|월간|매월|1\s*(?:회|일)당|회당|일당|전체\s*(?:보험|계약)\s*기간|(?:계약일|진단일|가입금액)\s*기준|가입금액의|가입금액이|동일\s*질병|감액\s*기간\s*중|갱신\s*시/u;
const broadFrequency =
  /(?:보험금|치료비|보장|지급).{0,16}몇\s*(?:회|번|차례)|^(?:최대\s*)?(?:지급\s*)?횟수(?:는|가)?$/u;
const genericTarget =
  /^(?:얼마나\s*받을\s*수\s*있나요|(?:이\s*보험의?\s*)?보험금(?:은|이)?\s*얼마(?:인가요|나요|예요)?|최대\s*한도(?:는)?|가입기간은\s*얼마나\s*되나요)$/u;
const variableConditions =
  /^(?:보험\s*가입\s*시\s*납부해야\s*하는\s*보험료|모든\s*가입자가\s*지급받는\s*보험금|암\s*진단\s*시\s*지급되는\s*보험금|보험의\s*최대\s*보장기간|보험료(?:를\s*얼마나\s*납부해야\s*하나요)?)(?:은|는|이|가)?(?:\s*(?:얼마|몇\s*년)[^?]*)?$/u;
const manualDirection = /(?:보험료\s*)?납입\s*기간|갱신\s*주기|계약\s*유지에\s*필요한\s*조건/u;

export function questionSuitability(text, type) {
  const disclosure = answerLeak(text);
  if (disclosure === 'answerRevealed') return disclosure;
  if (biased.test(text)) return 'leading';
  if (disclosure) return disclosure;
  if (manualDirection.test(text)) return 'manualDirection';
  if (!explicitBasis.test(text) && variableConditions.test(text)) return 'insufficientConditions';
  if (
    !explicitBasis.test(text) &&
    (genericTarget.test(text) ||
      (type === 'frequency' && broadFrequency.test(text) && !/최대\s*몇|최소\s*몇/u.test(text)))
  ) {
    return 'missingBasis';
  }
  return null;
}
