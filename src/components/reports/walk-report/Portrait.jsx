import { useContext } from 'react';
import { PortraitContext } from './portraitContext';
import sheet from '@/assets/walk-report/personas-transparent.png';
import atlas from '@/assets/walk-report/portraitCrops.json';

export default function Portrait({ persona, size = 96 }) {
  const people = useContext(PortraitContext);
  const index =
    Math.max(
      0,
      people?.findIndex((p) => String(p.reviewPersonaId) === String(persona?.reviewPersonaId)) ?? 0,
    ) % atlas.crops.length;
  const crop = atlas.crops[index];
  return (
    <svg
      className="walk-portrait"
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 180 180"
      style={{
        width: `calc(${size} * var(--r, 1px))`,
        height: `calc(${size} * var(--r, 1px))`,
        display: 'block',
        flexShrink: 0,
      }}
    >
      <svg
        x="9"
        y="9"
        width="162"
        height="162"
        viewBox={`${crop.x} ${crop.y} ${crop.width} ${crop.height}`}
        preserveAspectRatio="xMidYMid meet"
        overflow="hidden"
      >
        <image href={sheet} width={atlas.width} height={atlas.height} />
      </svg>
    </svg>
  );
}
