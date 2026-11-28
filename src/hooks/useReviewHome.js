import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { canDeleteReview } from '@/pages/reviewHomeState';
import { analysisWriteMarkers } from '@/pages/analysisProgressState';
import { isAnalysisWriteActive } from './useAnalysisProgress';

export function useReviewHome(api, mode) {
  const queryClient = useQueryClient();
  const queryKey = ['review-home', mode];
  const list = useQuery({
    queryKey,
    queryFn: ({ signal }) => api.list({ signal }),
    retry: false,
  });
  const resume = useMutation({
    mutationFn: (reviewId) =>
      queryClient.fetchQuery({
        queryKey: [...queryKey, 'detail', reviewId],
        queryFn: ({ signal }) => api.getReview({ reviewId, signal }),
      }),
  });
  const remove = useMutation({
    async mutationFn(reviewId) {
      if (isAnalysisWriteActive(reviewId, Array.isArray(mode))) {
        throw { message: '분석 중에는 검수를 삭제할 수 없습니다.' };
      }
      const review = await api.getReview({ reviewId });
      if (
        review.reviewId !== reviewId ||
        !canDeleteReview(review) ||
        isAnalysisWriteActive(reviewId, Array.isArray(mode))
      ) {
        throw { message: '현재 단계에서는 검수를 삭제할 수 없습니다.' };
      }
      await api.remove(reviewId);
    },
    async onSuccess(_, reviewId) {
      const markers = analysisWriteMarkers(reviewId, Array.isArray(mode));
      markers.pending.clear();
      markers.failed.clear();
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, (reviews) =>
        reviews?.filter((review) => review.reviewId !== reviewId),
      );
      queryClient.removeQueries({ queryKey: [...queryKey, 'detail', reviewId], exact: true });
      await queryClient.invalidateQueries({ queryKey, exact: true });
    },
    onError: () => queryClient.invalidateQueries({ queryKey, exact: true }),
  });
  const signOut = useMutation({ mutationFn: api.logout });
  return { list, resume, remove, signOut, queryClient };
}
