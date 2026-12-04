// 06 승인 화면의 "이전 단계" 버튼이 연 되돌리기. 05 화면에 한 번 들어오면 닫아,
// 브라우저 뒤로 가기로 같은 기록에 다시 와도 단계를 되돌리지 않고 지금 단계 화면으로 보낸다
const openStepBacks = new Set();

/** 06 → 05 되돌리기 이동에 붙일 표시를 만든다 (navigate state 의 stepBack) */
export function issueStepBack() {
  const token = globalThis.crypto?.randomUUID?.() ?? String(Math.random());
  openStepBacks.add(token);
  return token;
}

export function isStepBackOpen(token) {
  return token != null && openStepBacks.has(token);
}

export function closeStepBack(token) {
  openStepBacks.delete(token);
}
