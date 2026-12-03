// 07·11 실험 진행 중 "81명 진행 표" (이슈 #149). 서버 진행 상태의 personaIds·completedPersonaIds 와
// 페르소나 목록(GET /personas)을 나이대 × 금융지식 칸으로 나눈다. 화면과 분리해 단위 테스트한다.
import { AGE_GROUPS, LITERACY } from './experimentReportState';

/**
 * 칸 키 `${ageGroup}-${financialLiteracy}` → [{ persona, done }] (페르소나 ID 순).
 * 목록에 없는 ID·나이대나 금융지식을 모르는 페르소나는 넣지 않는다.
 */
export function buildPersonaBoard(catalog = [], personaIds = [], completedIds = []) {
  const byId = new Map(catalog.map((persona) => [persona.personaId, persona]));
  const done = new Set(completedIds);
  const ages = new Set(AGE_GROUPS.map(([key]) => key));
  const levels = new Set(LITERACY.map(([key]) => key));
  const cells = {};
  for (const id of [...new Set(personaIds)].sort((a, b) => a - b)) {
    const persona = byId.get(id);
    if (!persona || !ages.has(persona.ageGroup) || !levels.has(persona.financialLiteracy)) continue;
    const key = `${persona.ageGroup}-${persona.financialLiteracy}`;
    (cells[key] ??= []).push({ persona, done: done.has(id) });
  }
  return cells;
}

/** 진행 표 위 문구용: 선택한 사람 수와 풀이를 마친 사람 수 */
export function boardSummary(personaIds = [], completedIds = []) {
  const total = new Set(personaIds).size;
  const finished = new Set(completedIds.filter((id) => personaIds.includes(id))).size;
  return { total, finished };
}
