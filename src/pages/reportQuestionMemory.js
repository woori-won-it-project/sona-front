// 문항 ID만 탭 세션에 보관하며 검수·실험·목업 조건을 구분한다.
export function reportQuestionMemoryKey({ reviewId, experimentId, mock, scenario }) {
  return `sona:report-question:${JSON.stringify([reviewId, experimentId, mock, scenario])}`;
}

export function readReportQuestion(key, questions) {
  try {
    const id = globalThis.sessionStorage?.getItem(key);
    return questions.some((question) => String(question.questionId) === id) ? id : null;
  } catch {
    return null;
  }
}

export function rememberReportQuestion(key, id) {
  try {
    if (id == null) globalThis.sessionStorage?.removeItem(key);
    else globalThis.sessionStorage?.setItem(key, String(id));
  } catch {
    // 저장소를 사용할 수 없어도 문항 열기·닫기는 계속 동작한다.
  }
}
