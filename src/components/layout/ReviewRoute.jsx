import { lazy, Suspense } from 'react';
import { useParams, useSearchParams } from 'react-router';
import NotFoundPage from '@/pages/NotFoundPage';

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
      <Suspense fallback={<p role="status">검수 화면을 불러오고 있어요.</p>}>
        <NumericMockWorkflow key={reviewId + ':' + section} section={section} />
      </Suspense>
    );
  }
  return children;
}
