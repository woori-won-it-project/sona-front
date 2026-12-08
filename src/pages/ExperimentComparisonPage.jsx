import NavigationArrow from '@/components/NavigationArrow';
import FigmaImage from '@/components/FigmaImage';
import { Link, useParams, useSearchParams } from 'react-router';
import clayBackArrow from '@/assets/figma-icons/arrow-right.png';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import { ClauseComparison, ComparisonSummary } from '@/components/reports/ExperimentComparison';
import { RevisionLink } from '@/components/revisions/DocumentRevisionContent';
import '@/components/personas/personaMotion.css';
import { isComparisonSelectionValid, isComparisonUnavailable } from '@/api/experimentComparison';
import { useExperimentComparison } from '@/hooks/useExperimentComparison';
import { comparisonNextSteps, reportRoute } from './analysisReportState';
import { reviewHomeRoute } from './reviewHomeState';

const reportButton =
  'sona-clay inline-flex min-h-[calc(38*var(--review-pixel))] min-w-[calc(166*var(--review-pixel))] items-center justify-center rounded-[calc(14*var(--review-pixel))] px-3 text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] font-semibold';
const notice =
  'rounded-[calc(12*var(--review-pixel))] bg-(--color-cream) px-[calc(20*var(--review-pixel))] py-[calc(18*var(--review-pixel))] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))]';

/** 비교할 문항이 없을 때: 비교 조건과 다음 할 일 (이슈 #285) */
function EmptyComparisonGuide({ scope, baselineRound, search }) {
  const { revisionPath, uploadPath } = comparisonNextSteps({
    reviewId: scope.reviewId,
    baselineExperimentId: scope.baselineExperimentId,
    baselineRound,
    search,
  });
  const version = `V${baselineRound}`;
  const step = 'font-semibold text-(color:--color-link) underline-offset-2 hover:underline';
  return (
    <div role="status" className={notice}>
      <p className="font-semibold">
        {version} 실험에서 수정 제안을 받은 문항이 없어 비교할 항목이 없어요.
      </p>
      <p className="mt-2">
        전후 비교는 수정 전 실험({version})에서 AI 수정 제안을 연 문항만 보여 줘요. 아래 순서로
        진행하면 다음 재실험부터 비교할 수 있어요.
      </p>
      <ol className="mt-2 list-decimal ps-5">
        <li>
          <Link to={revisionPath} className={step}>
            {version} 리포트에서 수정 제안 열기
          </Link>
        </li>
        <li>제안 문구를 상품설명서에 반영해 수정본 PDF 만들기</li>
        <li>
          <Link to={uploadPath} className={step}>
            {version} 기준으로 수정본 올리고 재실험하기
          </Link>
        </li>
      </ol>
    </div>
  );
}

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
      headerAction={false}
      activeSection="report"
      scrollContent
      workflowStep="13"
      contentClassName="comparison-workspace"
      headerStart={
        demoReport && (
          <RevisionLink
            to={`?${returnToComparison}`}
            className="review-header-previous mr-auto inline-flex items-center text-left text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] font-semibold text-(color:--color-sub-text) focus-visible:outline-2 focus-visible:outline-(--color-primary) disabled:opacity-60"
          >
            <NavigationArrow /> 이전 단계 · 재실험 분석 리포트
          </RevisionLink>
        )
      }
    >
      <div className="persona-motion persona-screen comparison-screen">
        <h1
          className={
            demoReport
              ? 'shrink-0 text-[length:calc(38*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(45*var(--review-pixel))] font-bold'
              : 'report-page-title shrink-0'
          }
        >
          {demoReport ? '12 재실험 분석 리포트 목업' : '실험 비교'}
        </h1>
        <div
          className="comparison-results mt-[calc(22*var(--review-pixel))]"
          aria-busy={query.isFetching}
        >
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
                data-tone="primary"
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
              {query.data.rows?.length ? (
                <>
                  <p className="mb-3">
                    수정 제안 {query.data.rows.length}개 문항 기준 (수정본에서 바뀐 곳 확인{' '}
                    {query.data.rows.filter((row) => row.revised !== false).length}개)
                  </p>
                  <ComparisonSummary baseline={query.data.baseline} target={query.data.target} />
                </>
              ) : (
                <EmptyComparisonGuide
                  scope={scope}
                  baselineRound={query.data.baseline.roundNumber}
                  search={search}
                />
              )}
              <ClauseComparison {...query.data} />
            </>
          )}
        </div>
        <div className="mt-[calc(20*var(--review-pixel))] shrink-0">
          {demoReport ? (
            <Link to={`?${returnToComparison}`} data-tone="mist" className={reportButton}>
              실험 비교로
            </Link>
          ) : (
            <RevisionLink
              to={backPath}
              tone="primary"
              className={reportButton + ' gap-[calc(6*var(--review-pixel))]'}
            >
              <FigmaImage
                src={clayBackArrow}
                alt=""
                width={22}
                height={18}
                className="relative -top-[calc(1*var(--review-pixel))] h-[calc(18*var(--review-pixel))] w-[calc(22*var(--review-pixel))] shrink-0 object-contain"
              />
              분석 리포트로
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
