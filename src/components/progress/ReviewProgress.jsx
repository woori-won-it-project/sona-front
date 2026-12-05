import { useEffect, useRef, useState } from 'react';
import './reviewProgress.css';

const easeInOut = (fraction) => fraction ** 2 * (3 - 2 * fraction);
const progressTransitionMs = 400;

export function ReviewProgressBar({ value, label, smooth = false, timeline }) {
  const { startedAt: timelineStart, duration, stoppedAt } = timeline ?? {};
  const [animated, setAnimated] = useState(value);
  const latest = useRef(value);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (timelineStart != null && value != null && value < 100) {
      let frame = requestAnimationFrame(function followTimeline() {
        const elapsed = Math.max(0, (stoppedAt ?? Date.now()) - timelineStart);
        const fraction = Math.min(1, elapsed / duration);
        const progress = easeInOut(fraction) * 94;
        const next = motion.matches ? Math.floor(progress) : progress;
        latest.current = next;
        setAnimated(next);
        if (stoppedAt == null && fraction < 1) frame = requestAnimationFrame(followTimeline);
      });
      return () => cancelAnimationFrame(frame);
    }

    if (!smooth || value == null || value === 100) {
      latest.current = value;
      return;
    }
    const from = latest.current ?? 0;
    let startedAt;
    let frame = requestAnimationFrame(function advance(time) {
      startedAt ??= time;
      const fraction =
        motion.matches || value <= from
          ? 1
          : Math.min(1, (time - startedAt) / progressTransitionMs);
      const next = from + (value - from) * easeInOut(fraction);
      latest.current = next;
      setAnimated(next);
      if (fraction < 1) frame = requestAnimationFrame(advance);
    });
    return () => cancelAnimationFrame(frame);
  }, [duration, smooth, stoppedAt, timelineStart, value]);

  const display =
    value == null || value === 100
      ? value
      : timelineStart != null
        ? (animated ?? value)
        : smooth
          ? Math.min(animated ?? value, value)
          : value;
  const percent = display == null ? undefined : Math.floor(display);
  return (
    <div className="mt-[calc(8*var(--review-pixel))] flex min-h-[calc(18*var(--review-pixel))] w-full max-w-[calc(544*var(--review-pixel))] items-center gap-[calc(10*var(--review-pixel))] lg:mt-[calc(24*var(--review-pixel))]">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent}
        className="relative h-[calc(6*var(--review-pixel))] flex-1 overflow-hidden rounded-full bg-(--color-processing-bg)"
      >
        <div
          className="analysis-progress-fill absolute top-0 left-0 h-full rounded-full bg-(--color-processing)"
          data-active={percent != null}
          style={{ width: (display ?? 0) + '%' }}
        />
        <div
          className="analysis-progress-fill analysis-indeterminate absolute top-0 left-0 h-full rounded-full bg-(--color-processing)"
          data-active={percent == null}
        />
      </div>
      <span
        aria-hidden="true"
        className="min-w-[4ch] text-right text-[length:calc(13*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(18*var(--review-pixel))] font-medium text-(color:--color-processing-text) tabular-nums"
      >
        {percent == null ? null : `${percent}%`}
      </span>
    </div>
  );
}

export function ReviewProgressCopy({ activeTitle, activeDescription, titles, descriptions }) {
  return (
    <>
      <h2 className="mt-[calc(18*var(--review-pixel))] grid min-h-[calc(44*var(--review-pixel))] items-center text-[length:calc(30*var(--review-pixel)*var(--sona-font-scale))] leading-[1.22] font-semibold break-keep text-(color:--color-processing-text)">
        {titles.map((title) => (
          <span key={title} className="analysis-copy-layer" aria-hidden={title !== activeTitle}>
            {title}
          </span>
        ))}
      </h2>
      <p className="mt-[calc(16*var(--review-pixel))] grid min-h-[calc(24*var(--review-pixel))] items-center text-[length:calc(15*var(--review-pixel)*var(--sona-font-scale))] leading-[1.4] break-keep text-(color:--color-sub-text)">
        {descriptions.map((description) => (
          <span
            key={description}
            className="analysis-copy-layer"
            aria-hidden={description !== activeDescription}
          >
            {description}
          </span>
        ))}
      </p>
    </>
  );
}
