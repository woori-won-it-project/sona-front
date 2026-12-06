import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { canDeleteReview } from '@/pages/reviewHomeState';
import { analysisWriteMarkers } from '@/pages/analysisProgressState';
import { isAnalysisWriteActive } from './useAnalysisProgress';

const reportKeys = new Map([
  ['analysis-report', 3],
  ['experiment-report', 3],
  ['experiment-comparison', 4],
  ['report-versions', 3],
]);

export async function deleteReview(api, { reviewId, status }, isAnalysisActive) {
  const assertIdle = () => {
    if (isAnalysisActive()) throw { message: '분석 중에는 검수를 삭제할 수 없습니다.' };
  };
  assertIdle();
  const readDetail = () =>
    api.getReview({ reviewId }).catch((error) => {
      if (error.status !== 404) throw error;
      return null;
    });
  const review = await readDetail();
  if (review === null) return;
  assertIdle();
  if (review?.reviewId !== reviewId || !canDeleteReview(review, status)) {
    throw { message: '현재 단계에서는 검수를 삭제할 수 없습니다.' };
  }
  try {
    await api.remove(reviewId);
  } catch (error) {
    if (error.status === 404) return;
    // A response can be lost after the server deletes the review.
    if (error.status == null && (await readDetail().catch(() => undefined)) === null) return;
    throw error;
  }
}

export async function clearDeletedReview(queryClient, queryKey, reviewId) {
  const mock = Array.isArray(queryKey[1]);
  const lists = mock ? [queryKey] : [queryKey, ['report-entry', 'reviews']];
  const matchesId = (id) => String(id) === String(reviewId);
  const sameMode = (mode) => (mock ? Array.isArray(mode) : mode === 'server');
  const details = {
    predicate: ({ queryKey: key }) => {
      if (key[0] === 'review-home')
        return sameMode(key[1]) && key[2] === 'detail' && matchesId(key[3]);
      if (key[0] === 'report-entry') return !mock && key[1] === 'latest' && matchesId(key[2]);
      const scopeIndex = reportKeys.get(key[0]);
      return scopeIndex !== undefined && matchesId(key[1]) && sameMode(key[scopeIndex]);
    },
  };
  const listFilters = lists.map((key) => ({ queryKey: key, exact: true }));
  await Promise.all([...listFilters, details].map((filter) => queryClient.cancelQueries(filter)));
  for (const key of lists) {
    queryClient.setQueryData(key, (reviews) =>
      reviews?.filter((review) => !matchesId(review.reviewId)),
    );
  }
  queryClient.removeQueries(details);
  await Promise.all(listFilters.map((filter) => queryClient.invalidateQueries(filter)));
}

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
  const remove = useDeleteReview(api, mode);
  const signOut = useMutation({ mutationFn: api.logout });
  return { list, resume, remove, signOut, queryClient };
}

export function useDeleteReview(api, mode) {
  const queryClient = useQueryClient();
  const queryKey = ['review-home', mode];
  return useMutation({
    retry: false,
    mutationFn: (target) =>
      deleteReview(api, target, () => isAnalysisWriteActive(target.reviewId, Array.isArray(mode))),
    async onSuccess(_, { reviewId }) {
      const markers = analysisWriteMarkers(reviewId, Array.isArray(mode));
      markers.pending.clear();
      markers.failed.clear();
      await clearDeletedReview(queryClient, queryKey, reviewId);
    },
    onError: (_, { status }) => {
      if (status === 'IN_PROGRESS') return queryClient.invalidateQueries({ queryKey, exact: true });
    },
  });
}
