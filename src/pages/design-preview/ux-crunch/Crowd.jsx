import { useEffect, useRef } from 'react';
import portraits from '@/assets/walking-personas.png';

// Pixel bounds in the original transparent illustration, including both feet.
const figures = [
  [157, 9, 246, 496],
  [620, 3, 260, 505],
  [1115, 0, 297, 510],
  [153, 506, 223, 518],
  [638, 510, 260, 514],
  [1170, 510, 231, 514],
  [16, 1034, 247, 544],
  [421, 1038, 233, 538],
  [772, 1030, 248, 548],
  [1165, 1038, 270, 535],
];
const elapsedWrap = (value) => value - Math.floor(value);

function paintWalker(ctx, sheet, crop, x, y, height, direction, phase) {
  const [sx, sy, sw, sh] = crop;
  const scale = height / sh;
  const stride = Math.sin(phase);
  const lift = (1 - stride * stride) * height * 0.009;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#172b4d25';
  ctx.beginPath();
  ctx.ellipse(height * 0.06, 0, height * 0.19, height * 0.034, -0.12, 0, 2 * Math.PI);
  ctx.fill();
  ctx.scale(direction * scale, scale);
  ctx.translate(0, -lift / scale);
  const hip = Math.round(sh * 0.69);
  const leg = sh - hip;
  // Shear each leg from its hip. The shared hip edge stays joined to the torso.
  const half = Math.floor(sw / 2);
  for (let side = 0; side < 2; side++) {
    const offset = side * half;
    const part = side ? sw - half : half;
    ctx.save();
    ctx.translate(0, -leg);
    ctx.transform(1, 0, (side ? 1 : -1) * stride * 0.075, 1, 0, 0);
    ctx.drawImage(sheet, sx + offset, sy + hip, part, leg, offset - sw / 2, 0, part, leg);
    ctx.restore();
  }
  ctx.translate(0, -leg);
  ctx.rotate(stride * 0.007);
  ctx.drawImage(sheet, sx, sy, sw, hip + 1, -sw / 2, -hip, sw, hip + 1);
  ctx.restore();
}

export default function Crowd({ paused }) {
  const surface = useRef(null);
  const elapsed = useRef(0);
  useEffect(() => {
    const canvas = surface.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sheet = new Image();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame,
      previous = 0,
      width,
      height,
      visible = true;
    function render(now) {
      const moving = visible && !document.hidden && !paused && !reduced.matches;
      if (moving && previous) elapsed.current += Math.min(48, now - previous) / 1000;
      previous = now;
      const time = elapsed.current;
      ctx.clearRect(0, 0, width, height);
      const project = (x, z) => [
        width / 2 + x * width * (0.12 + z * 0.65),
        height * (0.04 + z * z),
      ];
      ctx.beginPath();
      for (let x = -6; x <= 6; x += 0.2) {
        ctx.moveTo(...project(x, 0));
        ctx.lineTo(...project(x, 1.2));
      }
      for (let z = 0; z < 1.2; z += 0.045) {
        ctx.moveTo(...project(-8, z));
        ctx.lineTo(...project(8, z));
      }
      ctx.strokeStyle = '#172b4d16';
      ctx.stroke();
      if (sheet.naturalWidth) {
        for (let row = 0; row < 6; row++) {
          const depth = row / 5;
          const count = Math.max(2, Math.round(width / (112 + depth * 145)));
          const direction = row % 2 ? -1 : 1;
          for (let i = 0; i < count; i++) {
            const seed = row * 31 + i * 17;
            const scale = Math.min(1.2, Math.max(0.8, height / 420));
            const h = (31 + depth * 83) * scale;
            const route = elapsedWrap(
              (i + 0.22 * Math.sin(seed) + row * 0.36) / count +
                (direction * time * (6 + depth * 9)) / (width + 2 * h),
            );
            const x = route * (width + 2 * h) - h;
            const y =
              height * (0.17 + 0.78 * depth ** 1.45) + Math.sin(seed + time * 0.16) * h * 0.065;
            paintWalker(
              ctx,
              sheet,
              figures[(row * 3 + i * 7) % figures.length],
              x,
              y,
              h,
              direction,
              time * (2.7 + 0.35 * Math.sin(seed)) + seed,
            );
          }
        }
      }
      if (moving) frame = requestAnimationFrame(render);
    }
    function refresh() {
      cancelAnimationFrame(frame);
      previous = 0;
      render(performance.now());
    }
    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const ratio = Math.min(devicePixelRatio || 1, 3);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.imageSmoothingQuality = 'high';
      refresh();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    viewport.observe(canvas);
    resize();
    sheet.onload = refresh;
    sheet.src = portraits;
    reduced.addEventListener('change', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      viewport.disconnect();
      sheet.onload = null;
      reduced.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [paused]);
  return <canvas className="crunch-crowd" ref={surface} aria-hidden="true" />;
}
