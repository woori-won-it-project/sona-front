import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router';
import { getMockAnalysis } from '@/api/mocks/analysisProgress';
import { useAnalysisReview } from '@/hooks/useAnalysisProgress';
import { analysisLookupError, analysisPath, canOpenQuestions } from '@/pages/analysisProgressState';
import { resumePath } from '@/pages/reviewHomeState';
import { closeStepBack, isStepBackOpen } from '@/pages/questionStepBack';

export default function RequireAnalyzedReview({ children }) {
  const { reviewId } = useParams();
  const [search] = useSearchParams();
  const location = useLocation();
  const stepBack = location.state?.stepBack;
  // 이번 진입이 06 의 되돌리기 버튼으로 온 것인지 처음 그릴 때 정하고, 표시는 바로 닫는다
  const [steppingBack] = useState(() => isStepBackOpen(stepBack));
  useEffect(() => closeStepBack(stepBack), [stepBack]);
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
  // 뒤로 가기·직접 진입: 이미 다음 단계(승인·페르소나·실험…)로 넘어간 검수는 그 화면으로 바꿔 간다
  // 승인·페르소나 단계에서 되돌리기 버튼으로 온 경우만 05 화면이 단계를 되돌린다 (prepareSelection)
  const returning =
    steppingBack && ['ANSWER_APPROVE', 'PERSONA_SELECT'].includes(detail.data.currentStep);
  if (!mock && !returning && detail.data.currentStep !== 'QUESTION_SELECT') {
    const path = resumePath(detail.data);
    if (path && path !== '/questions/' + reviewId) return <Navigate to={path} replace />;
  }
  return children;
}
