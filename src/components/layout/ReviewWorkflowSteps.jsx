import { Fragment } from 'react';

const stages = [
  ['07', '실험 진행'],
  ['08', '분석 리포트'],
  ['09', '설명문 수정'],
  ['10', '수정 문서 등록'],
  ['11', '재실험 진행'],
  ['12', '재실험 리포트'],
  ['13', '실험 전후 비교'],
];

export default function ReviewWorkflowSteps({ current }) {
  const index = stages.findIndex(([number]) => number === current);
  if (index < 1) return null;
  const start = Math.min(index - 1, stages.length - 3);
  return (
    <ol
      aria-label="검수 단계"
      className="flex items-center gap-[calc(14*var(--review-pixel))] text-[length:calc(13*var(--review-pixel)*var(--sona-font-scale))] whitespace-nowrap text-[#577a9e]"
    >
      {stages.slice(start, start + 3).map(([number, label], position) => (
        <Fragment key={number}>
          {position > 0 && (
            <li aria-hidden="true" className="text-[#a2b8ce]">
              →
            </li>
          )}
          <li
            aria-current={number === current ? 'step' : undefined}
            className="flex items-center gap-[calc(8*var(--review-pixel))] aria-[current=step]:font-semibold aria-[current=step]:text-[#293f56]"
          >
            <span
              className={`grid size-[calc(28*var(--review-pixel))] shrink-0 place-items-center rounded-[calc(10*var(--review-pixel))] font-semibold shadow-[0_2px_4px_#293f5614,inset_0_1px_2px_#ffffff80,inset_0_-2px_3px_#293f5614] ${number === current ? 'bg-[#577a9e] text-[#faf8f3]' : 'bg-[#e8eff6] text-[#577a9e]'}`}
            >
              {number}
            </span>
            {label}
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
