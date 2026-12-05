import portraits from '@/assets/persona-portraits/persona-portrait-map.json';

const sexLabels = {
  남: '남성',
  남자: '남성',
  남성: '남성',
  MALE: '남성',
  여: '여성',
  여자: '여성',
  여성: '여성',
  FEMALE: '여성',
};

// 패널 인물은 이름·성별로 알아본다. 나이는 서버에서 바뀔 수 있어(서버 #195) 보지 않는다.
// 데모 인물은 이름이 패널과 겹칠 수 있어 지금처럼 나이까지 맞춘다
const panelIdentityOf = ({ name, sex, gender }) =>
  JSON.stringify([name, sexLabels[sex] ?? sexLabels[gender]]);
const identityOf = ({ name, age, sex, gender }) =>
  JSON.stringify([name, age, sexLabels[sex] ?? sexLabels[gender]]);

const panelById = new Map(portraits.panel.map((entry) => [entry.personaId, entry]));
const panelByIdentity = new Map(portraits.panel.map((entry) => [panelIdentityOf(entry), entry]));
const demoById = new Map(
  import.meta.env.DEV
    ? [...portraits.demo, ...portraits.reportDemo].map((entry) => [
        JSON.stringify([entry.personaId, identityOf(entry)]),
        entry.asset,
      ])
    : [],
);

export function personaPortraitAsset(persona) {
  const personaId = Number(persona.personaId);
  if (!Number.isSafeInteger(personaId) || personaId < 1) return null;

  const panelIdentity = panelIdentityOf(persona);
  const panelEntry = panelById.get(personaId);
  if (panelEntry && panelIdentityOf(panelEntry) === panelIdentity) return panelEntry.asset;

  // 개발용 데모 인물은 패널과 이름이 겹칠 수 있어(장주원·김지민) 이름·성별 보조 찾기보다 먼저 본다
  const demoAsset = demoById.get(JSON.stringify([personaId, identityOf(persona)]));
  if (demoAsset) return demoAsset;

  // Existing databases can assign a different sequence to the same seeded panel.
  return panelByIdentity.get(panelIdentity)?.asset ?? null;
}
