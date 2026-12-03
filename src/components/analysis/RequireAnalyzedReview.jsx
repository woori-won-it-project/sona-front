import { Link, Navigate, useParams, useSearchParams } from 'react-router';
import { getMockAnalysis } from '@/api/mocks/analysisProgress';
import { useAnalysisReview } from '@/hooks/useAnalysisProgress';
import { analysisLookupError, analysisPath, canOpenQuestions } from '@/pages/analysisProgressState';

export default function RequireAnalyzedReview({ children }) {
  const { reviewId } = useParams();
  const [search] = useSearchParams();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const guard = !mock || Boolean(getMockAnalysis(reviewId, search.get('analysisScenario')));
  const { detail } = useAnalysisReview(
    reviewId,
    mock,
    mock ? search.get('analysisScenario') : null,
    guard,
  );

  if (!guard) return children;
  if (!/^[1-9]\d*$/.test(reviewId ?? '') || !Number.isSafeInteger(Number(reviewId))) {
    return <Navigate to="/reviews" replace />;
  }
  if (detail.isError) {
    return (
      <main className="space-y-4 p-8">
        <p role="alert">{analysisLookupError}</p>
        <button
          type="button"
          className="text-(color:--color-link) underline"
          onClick={() => void detail.refetch()}
        >
          상태 다시 확인
        </button>
        <Link
          to={mock ? '/reviews?mock=1' : '/reviews'}
          className="ml-4 text-(color:--color-link) underline"
        >
          검수 홈으로 가기
        </Link>
      </main>
    );
  }
  if (!detail.isFetchedAfterMount || detail.isFetching) {
    return (
      <p role="status" className="p-8 text-(color:--color-sub-text)">
        분석 상태를 확인하고 있어요.
      </p>
    );
  }
  if (detail.data?.reviewId !== Number(reviewId)) return <Navigate to="/reviews" replace />;
  if (!canOpenQuestions(detail.data))
    return <Navigate to={analysisPath(reviewId, search)} replace />;
  return children;
}
