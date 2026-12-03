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

const identityOf = ({ name, age, sex, gender }) =>
  JSON.stringify([name, age, sexLabels[sex] ?? sexLabels[gender]]);

const panelById = new Map(portraits.panel.map((entry) => [entry.personaId, entry]));
const panelByIdentity = new Map(portraits.panel.map((entry) => [identityOf(entry), entry]));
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

  const identity = identityOf(persona);
  const panelEntry = panelById.get(personaId);
  if (panelEntry && identityOf(panelEntry) === identity) return panelEntry.asset;

  // Existing databases can assign a different sequence to the same seeded panel.
  const migratedEntry = panelByIdentity.get(identity);
  if (migratedEntry) return migratedEntry.asset;

  return demoById.get(JSON.stringify([personaId, identity])) ?? null;
}
