import { Link } from 'react-router';
import { useActiveRerun } from '@/hooks/useActiveRerun';

/**
 * "재실험 진행 중 · 진행 화면으로" (이슈 #283). 진행 중 재실험이 없으면 아무것도 그리지 않는다.
 * notice 는 리포트 화면 위쪽 안내 줄, 기본은 목록 행 안의 작은 링크.
 */
export default function ActiveRerunLink({ reviewId, enabled = true, notice = false, label }) {
  const rerun = useActiveRerun({ reviewId, enabled });
  if (!rerun) return null;
  const link = (
    <Link
      to={rerun.path}
      state={rerun.handoff ? { handoff: rerun.handoff } : undefined}
      aria-label={label}
      className="font-semibold text-(color:--color-link) underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-(--color-focus)"
    >
      재실험 진행 중 · 진행 화면으로 <span aria-hidden="true">›</span>
    </Link>
  );
  if (!notice) return <span className="text-sm">{link}</span>;
  return (
    <p
      role="status"
      className="mt-[calc(10*var(--r))] rounded-[calc(10*var(--r))] bg-(--color-selected) px-[calc(14*var(--r))] py-[calc(10*var(--r))]"
    >
      이 검수는 수정본으로 재실험하고 있어요. 끝나면 리포트에 새 회차가 생겨요. {link}
    </p>
  );
}
