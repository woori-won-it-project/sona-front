import { lazy, Suspense } from 'react';
import { useParams, useSearchParams } from 'react-router';
import NotFoundPage from '@/pages/NotFoundPage';
import { RouteLoading } from '@/components/LoadingSpinner';

const NumericMockWorkflow = import.meta.env.DEV
  ? lazy(() => import('@/pages/NumericMockWorkflow'))
  : null;

export default function ReviewRoute({ section, children }) {
  const [search] = useSearchParams();
  const { reviewId } = useParams();
  if (NumericMockWorkflow && search.get('mock') === '1' && search.get('scenario') === 'numeric') {
    if (!/^[1-9]\d*$/.test(reviewId ?? '') || !Number.isSafeInteger(Number(reviewId))) {
      return <NotFoundPage />;
    }
    return (
      <Suspense fallback={<RouteLoading />}>
        <NumericMockWorkflow key={reviewId + ':' + section} section={section} />
      </Suspense>
    );
  }
  return children;
}
