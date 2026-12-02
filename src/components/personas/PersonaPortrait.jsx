import portraitMap from '@/assets/persona-portraits/persona-portrait-map.json';

const portraits = import.meta.glob('/src/assets/persona-portraits/*.png', {
  eager: true,
  import: 'default',
  query: '?url',
});
const byName = new Map(portraitMap.map((portrait) => [portrait.name, portrait]));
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
const ageGroups = {
  TWENTIES: 20,
  THIRTIES: 30,
  FORTIES: 40,
  FIFTIES: 50,
  SIXTIES: 60,
};

function portraitFor(persona) {
  const sex = sexLabels[persona.sex] ?? sexLabels[persona.gender];
  const ageGroup = Number.isInteger(persona.age)
    ? Math.min(60, Math.floor(persona.age / 10) * 10)
    : (ageGroups[persona.ageGroup] ?? Number.parseInt(persona.ageGroup, 10));
  const known = byName.get(persona.name);
  if (
    known &&
    (!sex || known.sex === sex) &&
    (!ageGroup || Math.min(60, known.ageGroup) === ageGroup)
  ) {
    return known.asset;
  }

  const compatible = portraitMap.filter(({ sex: group }) => !sex || group === sex);
  const ageMatches = compatible.filter(
    (portrait) => !ageGroup || Math.min(60, portrait.ageGroup) === ageGroup,
  );
  const assets = [...new Set((ageMatches.length ? ageMatches : compatible).map((p) => p.asset))];
  const identity = String(persona.name ?? persona.personaId ?? persona.reviewPersonaId ?? '');
  let hash = 0;
  for (const letter of identity) hash = (Math.imul(hash, 31) + letter.codePointAt(0)) >>> 0;
  return assets[hash % assets.length];
}

export default function PersonaPortrait({ persona, className, lazy = false, style }) {
  const asset = portraitFor(persona);
  return (
    <img
      src={portraits['/src/assets/persona-portraits/' + asset]}
      alt=""
      width={256}
      height={256}
      loading={lazy ? 'lazy' : undefined}
      decoding="async"
      style={style}
      className={`shrink-0 rounded-full object-contain ${className ?? ''}`}
    />
  );
}
