// 07·11 실험 진행 중 페르소나 카드 (이슈 #149). 서버 진행 상태의 personaIds·completedPersonaIds 와
// 페르소나 목록(GET /personas)을 화면 값으로 바꾼다. 화면과 분리해 단위 테스트한다.

/** 카드로 돌려 볼 페르소나: 이 실험의 페르소나 중 목록에 있는 사람, ID 순 */
export function spotlightOrder(catalog = [], personaIds = []) {
  const byId = new Map(catalog.map((persona) => [persona.personaId, persona]));
  return [...new Set(personaIds)]
    .sort((a, b) => a - b)
    .map((id) => byId.get(id))
    .filter(Boolean);
}

/** 위 문구용: 선택한 사람 수와 풀이를 마친 사람 수 */
export function boardSummary(personaIds = [], completedIds = []) {
  const total = new Set(personaIds).size;
  const finished = new Set(completedIds.filter((id) => personaIds.includes(id))).size;
  return { total, finished };
}
