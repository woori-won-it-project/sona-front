import { personaPortraitAsset } from './personaPortraitAsset';

const portraits = import.meta.glob('/src/assets/persona-portraits/korean-3d/*.png', {
  eager: true,
  import: 'default',
  query: '?url',
});

export default function PersonaPortrait({ persona, className, lazy = false, style }) {
  const asset = personaPortraitAsset(persona);
  const src = portraits['/src/assets/persona-portraits/korean-3d/' + asset];
  const classes = `shrink-0 rounded-full ${className ?? ''}`;

  if (!src) {
    return (
      <span
        role="img"
        aria-label="프로필 이미지 미배정"
        title="프로필 이미지 미배정"
        style={style}
        className={`inline-grid place-items-center bg-(--color-cream) text-(color:--color-sub-text) ${classes}`}
      >
        <span aria-hidden="true">—</span>
      </span>
    );
  }

  return (
    <img
      src={src}
      alt=""
      width={256}
      height={256}
      loading={lazy ? 'lazy' : undefined}
      decoding="async"
      style={style}
      className={`object-contain ${classes}`}
    />
  );
}
