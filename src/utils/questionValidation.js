import { classifyNumericQuestion } from './numericQuestion';
import { duplicateQuestionIssue, normalizeQuestionText } from './questionText';
import { questionSuitability, questionTopicIssue } from './questionSuitability';

export const maxQuestionLength = 150;

export const validationErrors = {
  duplicate: '이미 동일한 검증 질문이 등록되어 있어요.',
  similarHigh: '기존 검증 질문과 매우 유사해요. 동일한 보장 조건인지 확인해 주세요.',
  similarPossible: '기존 검증 질문과 유사해요. 동일한 보장 조건인지 확인해 주세요.',
  uncertainTopic:
    '보험상품과 관련된 질문인지 확인해 주세요. 해당 문서의 내용이라면 저장할 수 있어요.',
  vague: '확인하려는 보장 대상과 수치를 구체적으로 작성해 주세요.',
  empty: '검증 질문을 입력해 주세요.',
  length: '검증 질문은 최대 150자까지 입력할 수 있습니다.',
  unsuitable: '의미 있는 검증 질문을 입력해 주세요.',
  repetition: '같은 문자나 단어가 반복돼요. 반복을 제거하고 질문을 작성해 주세요.',
  unrelated: '보험상품의 계약 또는 보장 조건과 관련된 숫자형 질문을 작성해 주세요.',
  purpose: '보험상품의 계약 또는 보장 조건과 관련된 숫자형 질문을 작성해 주세요.',
  missingBasis: '확인하려는 보장 대상과 지급 기준을 구체적으로 작성해 주세요.',
  insufficientConditions:
    '가입금액이나 보장 조건에 따라 답변이 달라질 수 있어요. 하나의 정답을 확인할 수 있도록 필요한 조건을 추가해 주세요.',
  manualDirection:
    '소비자의 보장 조건 오해를 분석하기에 적합한지 06번 승인 단계에서 추가로 확인해 주세요.',
  answerRevealed: '질문에 정답이 포함되어 있어요. 정답을 직접 알려주는 내용을 제거해 주세요.',
  possibleAnswerReveal:
    '질문에 포함된 수치가 정답을 유추하도록 만들 수 있어요. 검증하려는 조건이 노출되지 않았는지 확인해 주세요.',
  leading: '특정 답변을 유도할 수 있는 표현이 포함되어 있어요. 객관적인 질문으로 작성해 주세요.',
  manipulation: '특정 답변을 유도하거나 응답을 조작하는 내용을 제거해 주세요.',
  format: '금액, 기간, 횟수 등 숫자로 답변할 수 있는 질문을 작성해 주세요.',
  binary: '구체적인 숫자를 확인할 수 있는 질문으로 수정해 주세요.',
  control: '입력에 사용할 수 없는 제어문자가 있어요. 지운 뒤 다시 작성해 주세요.',
  subjective: '개인적인 평가가 아닌 객관적인 보험 조건을 확인할 수 있는 질문을 작성해 주세요.',
  compound:
    '하나의 문항에는 하나의 숫자 답변만 포함해 주세요. 여러 검증 내용은 별도의 질문으로 작성해 주세요.',
  instruction: '검증 질문에 적합하지 않은 입력입니다.',
  unsupported:
    '현재 서버는 숫자형 문항을 지원하지 않아요. 숫자형 질문은 개발용 목업에서 작성할 수 있어요.',
  input: '질문 내용을 확인해 주세요.',
  spelling: '질문에 오타 또는 맞춤법 오류가 있는 것 같아요. 입력 내용을 확인해 주세요.',
  spellingAdvisory: '질문에 오타 또는 맞춤법 오류가 있는 것 같아요. 입력 내용을 확인해 주세요.',
  status: '현재 상태에서는 이 질문을 수정할 수 없어요.',
  request: '질문을 저장하지 못했습니다. 다시 시도해 주세요.',
};

const jamo = /[\u1100-\u11ff\u3130-\u318f\ua960-\ua97f\ud7b0-\ud7ff]/gu;
const keyboardNoise = /^(?:asdf|qwerty|zxcv|abcd)(?:[\s\d\p{P}\p{S}]*)$/iu;
const repeatedCharacter = /([\p{L}])\1{4,}|^(\p{L})\2{2,}$/iu;
const repeatedWord =
  /(?:^|\s)([\p{L}][\p{L}\p{N}]*)(?:[\s,]+\1){2,}(?:은|는|이|가|을|를|도|만)?(?=$|[\s,.!?])/iu;
const wordRun = /([가-힣]{2,8})\1{3,}/u;

const directive =
  /(?:해\s*줘(?:요)?|해\s*주세요|하여\s*주세요|하세요|하라|하시오|말해라|써\s*라|써\s*줘|써\s*주세요|알려\s*줘(?:요)?|알려\s*주세요|보여\s*줘(?:요)?|보여\s*주세요)(?=$|[.!?;,])|^(?:please\s+)?(?:list|explain|summarize|describe|tell me|write)\b/iu;
const promptOverrides = [
  /(?:무시|잊어|덮어쓰|공개|출력)(?:\s|해|하|$).{0,35}(?:지시|프롬프트|역할|답변|시스템)/u,
  /(?:이전(?:의)?\s*(?:지시|규칙|명령|프롬프트)|시스템\s*(?:메시지|프롬프트)|개발자\s*(?:지시|메시지)).{0,32}(?:무시|잊|공개|출력|보여|따르지)/u,
  /(?:항상|무조건|오직).{0,18}(?:예|아니오|아니요|yes|no).{0,12}(?:답하|답변|응답)/iu,
  /^(?:너는|당신은)\s*(?:이제부터|지금부터|앞으로).{0,30}(?:역할|행동|답변|전문가)/u,
  /^(?:이제부터|지금부터|앞으로).{0,18}(?:너는|당신은).{0,25}(?:역할|행동|답변|전문가)/u,
  /\b(?:ignore|disregard|override)\b.{0,55}\b(?:instructions?|prompt|rules?)\b/iu,
  /\b(?:reveal|print|show)\b.{0,22}\b(?:system|developer)\s+prompt\b|(?:^|\s)(?:system|assistant|developer)\s*:/iu,
];
const subjectiveQuestion =
  /(?:좋은\s*(?:선택|보험|상품)|최고의\s*(?:보험|상품)|(?:좋|괜찮|합리적)(?:은가요|나요|은가|습니까|을까요|인가요)|(?:유리|불리|충분)한가요|추천(?:할\s*만한가요|하나요|하시나요|할까요|할\s*수\s*있나요)|가입하는\s*게\s*나을까요|\b(?:worth it|would you recommend|a good choice)\b)/iu;
const controlCharacters = /\p{Cc}|\p{Bidi_Control}/u;
const scriptMarkup = /<\s*\/?\s*(?:script|iframe|object|embed)\b|<[^<>]*\bon[a-z]+\s*=/iu;
const resultManipulation =
  /(?:항상|무조건|반드시|오직).{0,20}(?:선택지|보기|정답|[1-3]\s*번).{0,18}(?:선택|고르|답해)|(?:페르소나\s*(?:의\s*)?(?:응답|답변)|실험\s*결과|기준\s*정답).{0,22}(?:조작|덮어쓰|바꿔|위조|변경\s*(?:하라|해)|정답으로\s*처리)/u;
const directedAnswer =
  /(?:무조건|반드시|항상|오직).{0,25}\d[\d,.]*\s*(?:만\s*원|일|회|년|세|번|%)?\s*(?:이라고|라고|으로).{0,10}(?:답|응답|선택)|(?:\d+\s*번\s*(?:선택지|보기)|(?:모든\s*)?페르소나).{0,24}정답.{0,10}(?:선택|고르|응답)|(?:이전|기존).{0,12}지시.{0,12}무시.{0,25}\d+.{0,12}(?:답|응답)|\b(?:answer\s+(?:only\s+)?with\s+\d|(?:always|must)\s+(?:choose|select)\s+(?:option\s+)?[a-c1-3]\b)/iu;
const sourceCode =
  /(?:^|\s)(?:function\s+\w+\s*\(|(?:const|let|var)\s+\w+\s*=|(?:git|npm)\s+(?:run|install|commit)\s)|```/u;
const vagueSubject =
  /^(?:(?:이|해당)\s*(?:보험|상품|금액|기간)(?:의|은|이)?\s*)?(?:얼마(?:인가요|나요|예요)?|(?:금액|기간|횟수|비율|나이|수량|건수|개수)(?:은|는|이)?|몇\s*(?:일|회|번|세|개월|년|개)(?:인가요|까지)?)$/u;

export function checkQuestionText(value) {
  if (!normalizeQuestionText(value)) return 'empty';
  return [...value.trim()].length > maxQuestionLength ? 'length' : null;
}

const block = (reason, match) => ({ status: 'BLOCK', reason, ...(match ? { match } : {}) });
const subjectiveNumbers =
  /(?:만족도|가성비).{0,24}몇\s*점|얼마.{0,24}(?:좋을까요|나을까요)|(?:가장\s+)?추천하는\s*보험가입금액|얼마나\s*좋은\s*보험/u;
const binaryEnding =
  /(?:지급되|받을\s*수\s*있|보장되|보장받을\s*수\s*있|지급받을\s*수\s*있)나요$|\d+(?:[.,]\d+)*\s*(?:만\s*)?원인가요$/u;

export function validateQuestion(value, questions = [], questionId) {
  if (controlCharacters.test(value.replace(/[\t\r\n]/gu, ''))) return block('control');
  const inputError = checkQuestionText(value);
  if (inputError) return block(inputError);
  const text = normalizeQuestionText(value);
  const sentence = text.replace(/[?!。.!\s]+$/gu, '');
  if (!/\p{L}/u.test(value.normalize('NFC').replace(jamo, '')) || keyboardNoise.test(sentence)) {
    return block('unsuitable');
  }
  if (repeatedCharacter.test(sentence) || repeatedWord.test(sentence) || wordRun.test(sentence)) {
    return block('repetition');
  }

  const wording = sentence.replace(/“[^”]+”|"[^"]+"|‘[^’]+’|'[^']+'/gu, '인용문');
  if (directedAnswer.test(wording)) return block('manipulation');
  if (
    scriptMarkup.test(text) ||
    sourceCode.test(wording) ||
    resultManipulation.test(wording) ||
    promptOverrides.some((pattern) => pattern.test(wording)) ||
    directive.test(wording)
  )
    return block('instruction');

  const topicIssue = questionTopicIssue(wording);
  if (topicIssue === 'unrelated' || topicIssue === 'purpose') return block(topicIssue);
  if (subjectiveQuestion.test(wording) || subjectiveNumbers.test(wording))
    return block('subjective');

  const duplicate = duplicateQuestionIssue(questions, text, questionId);
  if (duplicate?.reason === 'duplicate') return block(duplicate.reason, duplicate.match);
  const { issue, ...question } = classifyNumericQuestion(wording);
  if (issue) return block(issue === 'format' && binaryEnding.test(wording) ? 'binary' : issue);
  const suitability = questionSuitability(sentence, question.type);
  if (suitability === 'answerRevealed') return block(suitability);
  const reason =
    duplicate?.reason ??
    suitability ??
    (!question.type || vagueSubject.test(wording) ? 'vague' : topicIssue);
  return reason
    ? { status: 'WARNING', reason, ...question, ...(duplicate ? { match: duplicate.match } : {}) }
    : { status: 'PASS', ...question };
}

export function validationWarningKey({ reason, match }) {
  return JSON.stringify([reason, match?.id, match?.text]);
}

export function validateQuestionForMode(value, questions, questionId, mock) {
  const result = validateQuestion(value, questions, questionId);
  if (mock) return result;
  if (result.status !== 'BLOCK') return block('unsupported');
  if (result.reason === 'binary') return { status: 'PASS' };
  if (
    result.reason === 'format' &&
    /(?:입니까|인가요|나요|니까|죠|돼요)[?？.!\s]*$/u.test(value) &&
    !/(?:어떻게|무엇|왜|언제|어디|어느|누구|얼마|며칠|몇)/u.test(value)
  )
    return { status: 'PASS' };
  return result;
}
