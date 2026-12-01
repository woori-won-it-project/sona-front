import { Link, useParams, useSearchParams } from 'react-router';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import { ClauseComparison, ComparisonSummary } from '@/components/reports/ExperimentComparison';
import { RevisionLink } from '@/components/revisions/DocumentRevisionContent';
import '@/components/personas/personaMotion.css';
import { isComparisonSelectionValid, isComparisonUnavailable } from '@/api/experimentComparison';
import { useExperimentComparison } from '@/hooks/useExperimentComparison';
import { reportRoute } from './analysisReportState';
import { reviewHomeRoute } from './reviewHomeState';

const reportButton =
  'inline-flex min-h-[calc(38*var(--review-pixel))] min-w-[calc(166*var(--review-pixel))] items-center justify-center rounded-[calc(6*var(--review-pixel))] border border-[#dce5ef] bg-white px-3 text-[length:calc(14*var(--review-pixel))] font-semibold text-[#64748b] hover:bg-[#eef6fb] focus-visible:outline-2 focus-visible:outline-[#0067ac] disabled:opacity-60';
const notice = 'mt-6 rounded-xl border border-[#dce5ef] bg-white p-5 text-[#52647a]';

function ExperimentComparison({ scope, mock, scenario, search, getReportPath }) {
  const valid = isComparisonSelectionValid(scope);
  const query = useExperimentComparison({
    scope,
    mock,
    scenario,
    personaSource: search.get('personaSource') === '1',
    personaScenario: search.get('personaScenario'),
    enabled: valid,
  });
  const demoReport = import.meta.env.DEV && mock && search.get('view') === 'report';
  const reportPath = valid
    ? getReportPath?.({
        reviewId: scope.reviewId,
        experimentId: scope.targetExperimentId,
        roundNumber: query.data?.target.roundNumber,
      })
    : undefined;
  const reportSearch = new URLSearchParams(search);
  reportSearch.set('view', 'report');
  const fromReport = valid && search.get('from') === '12';
  const returnExperimentId =
    fromReport && search.get('returnToBaseline') === '1'
      ? scope.baselineExperimentId
      : scope.targetExperimentId;
  const backPath =
    reportPath ??
    (fromReport || (!mock && query.data)
      ? reportRoute({ reviewId: scope.reviewId, experimentId: returnExperimentId, search })
      : mock && valid
        ? `?${reportSearch}`
        : undefined);
  const returnToComparison = new URLSearchParams(search);
  returnToComparison.delete('view');
  const unavailable = !valid || isComparisonUnavailable(query.error);

  return (
    <ReviewWorkspaceLayout
      homePath={reviewHomeRoute(mock, search)}
      reportPath={backPath}
      activeSection="report"
      headerStart={
        <RevisionLink
          to={demoReport ? `?${returnToComparison}` : backPath}
          className="mr-auto inline-flex h-[calc(44*var(--review-pixel))] items-center text-left text-[length:calc(14*var(--review-pixel))] font-semibold text-[#64748b] focus-visible:outline-2 focus-visible:outline-[#0067ac] disabled:opacity-60"
        >
          ‹ 이전 단계 · 재실험 분석 리포트
        </RevisionLink>
      }
    >
      <div className="persona-motion persona-screen pt-[calc(7*var(--review-pixel))]">
        <h1 className="text-[length:calc(32*var(--review-pixel))] leading-[calc(44*var(--review-pixel))] font-semibold">
          {demoReport ? '12 재실험 분석 리포트 목업' : '실험 비교'}
        </h1>
        <div className="mt-[calc(22*var(--review-pixel))]" aria-busy={query.isFetching}>
          {unavailable ? (
            <p role="status" className={notice}>
              같은 검수에 속한 서로 다른 완료 실험 중 비교 조건이 일치하는 이전 버전과 현재 버전을
              선택해 주세요.
            </p>
          ) : query.isError ? (
            <div className={notice}>
              <p role="alert">비교 결과를 불러오지 못했어요. 다시 시도해 주세요.</p>
              <button
                type="button"
                className={`${reportButton} mt-3`}
                disabled={query.isFetching}
                onClick={() => void query.refetch({ cancelRefetch: false })}
              >
                다시 시도
              </button>
            </div>
          ) : query.isPending ? (
            <p role="status" className={notice}>
              비교 결과를 불러오고 있어요.
            </p>
          ) : !query.data ? (
            <p role="status" className={notice}>
              표시할 비교 결과를 확인할 수 없어요.
            </p>
          ) : demoReport ? (
            <p role="status" className={notice}>
              검수 {scope.reviewId} · 실험 {scope.targetExperimentId} · V
              {query.data.target.roundNumber}
            </p>
          ) : (
            <>
              <ComparisonSummary baseline={query.data.baseline} target={query.data.target} />
              <ClauseComparison {...query.data} />
            </>
          )}
        </div>
        <div className="mt-[calc(20*var(--review-pixel))]">
          {demoReport ? (
            <Link to={`?${returnToComparison}`} className={reportButton}>
              실험 비교로
            </Link>
          ) : (
            <RevisionLink to={backPath} className={reportButton}>
              ← 분석 리포트로
            </RevisionLink>
          )}
        </div>
      </div>
    </ReviewWorkspaceLayout>
  );
}

export default function ExperimentComparisonPage({ getReportPath } = {}) {
  const { reviewId } = useParams();
  const [search] = useSearchParams();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const scenario = mock ? search.get('scenario') : null;
  const scope = {
    reviewId,
    baselineExperimentId:
      search.get('baselineExperimentId') ?? (scenario === 'numeric' ? '1' : null),
    targetExperimentId: search.get('targetExperimentId') ?? (scenario === 'numeric' ? '2' : null),
  };
  return (
    <ExperimentComparison
      key={JSON.stringify([
        scope,
        mock,
        scenario,
        search.get('personaSource'),
        search.get('personaScenario'),
      ])}
      {...{ scope, mock, scenario, search, getReportPath }}
    />
  );
}
