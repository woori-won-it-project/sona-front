import manifest from '@/assets/figma-icons/manifest.json';

const sources = import.meta.glob('/src/assets/figma-icons/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});
const settings = new Map(manifest.assets.map((asset) => [sources['/' + asset.path], asset]));

/** Preserve source transparency and apply Figma's image-fill crop. */
export default function FigmaImage({ src, alt = '', width, height, className, style, ...props }) {
  const asset = settings.get(src);
  if (!asset || asset.mode !== 'CROP') {
    return (
      <img
        {...props}
        src={src}
        alt={alt}
        width={width}
        height={height}
        className={className}
        style={{ objectFit: asset?.mode === 'FILL' ? 'cover' : 'contain', ...style }}
      />
    );
  }
  const [[scaleX, , offsetX], [, scaleY, offsetY]] = asset.transform;
  return (
    <span
      {...props}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={className}
      style={{
        display: 'inline-block',
        verticalAlign: 'middle',
        width: `calc(${width ?? asset.width} * var(--review-pixel, 1px))`,
        height: `calc(${height ?? asset.height} * var(--review-pixel, 1px))`,
        ...style,
      }}
    >
      <span
        style={{
          position: 'relative',
          display: 'block',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
        }}
      >
        <img
          src={src}
          alt=""
          style={{
            position: 'absolute',
            maxWidth: 'none',
            width: `${100 / scaleX}%`,
            height: `${100 / scaleY}%`,
            left: `${(-offsetX * 100) / scaleX}%`,
            top: `${(-offsetY * 100) / scaleY}%`,
          }}
        />
      </span>
    </span>
  );
}
