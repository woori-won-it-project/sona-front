import { useQuery } from '@tanstack/react-query';
import { reviewHomeApi } from '@/api/reviewHome';
import { activeRerunHandoff, activeRerunPath } from '@/pages/reviewHomeState';

/** 진행 중 재실험이 끝났는지 다시 볼 간격. 끝나면 링크가 사라진다 */
const REFRESH_MS = 15_000;

/**
 * 이 검수에 진행 중인 재실험이 있으면 그 진행 화면 경로와 인계 정보 (이슈 #283).
 * 재실험을 시작해도 검수 상태는 COMPLETED 로 남아 목록·리포트만으로는 진행 화면을 찾을 수 없다.
 */
export function useActiveRerun({ reviewId, enabled = true }) {
  const detail = useQuery({
    queryKey: ['active-rerun', String(reviewId)],
    queryFn: ({ signal }) => reviewHomeApi.getReview({ reviewId, signal }),
    enabled: enabled && reviewId != null,
    retry: false,
    refetchInterval: (query) => (activeRerunPath(query.state.data) ? REFRESH_MS : false),
  });
  const path = activeRerunPath(detail.data);
  return path ? { path, handoff: activeRerunHandoff(detail.data) } : null;
}
