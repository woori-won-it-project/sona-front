import { useEffect, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { documentRegistrationApi } from '@/api/documentRegistration';
import { RouteLoading } from '@/components/LoadingSpinner';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import PersonaExperimentStatus, {
  PersonaExperimentHeading,
} from '@/components/personas/PersonaExperimentStatus';
import '@/components/personas/personaMotion.css';
import './reExperimentMotion.css';
import { useReExperiment } from '@/hooks/useReExperiment';
import { hasSavedExperimentResults } from './personaConfigurationState';
import { activeRerunHandoff, resumePath, reviewHomeRoute } from './reviewHomeState';
import { reportRoute } from './analysisReportState';
import { workflowMotionAllowed } from './workflowMotion';

const reportDelay = 2000;
const demoAction = 'inline-block rounded-md sona-primary px-5 py-2 font-semibold text-white';
const startAction = `workflow-control workflow-press ${demoAction} enabled:hover:bg-(--color-hover) enabled:active:bg-(--color-hover)`;
const motionPreference = '(prefers-reduced-motion: no-preference)';

function subscribeToMotionPreference(listener) {
  const preference = window.matchMedia(motionPreference);
  preference.addEventListener('change', listener);
  return () => preference.removeEventListener('change', listener);
}

function ReExperiment({ scope, mock, scenario, mode, handoff, homePath, getReportPath }) {
  const navigate = useNavigate();
  const animateNavigation = useSyncExternalStore(
    subscribeToMotionPreference,
    workflowMotionAllowed,
  );
  const [search] = useSearchParams();
  const path = `/reviews/${scope.reviewId}/experiments/${scope.experimentId}/rerun/${scope.documentVersion}`;
  const suffix = `?${search}`;
  const demoHome = `${path}/home${suffix}`;
  const demoRun = `${path}${suffix}`;
  const { experiment, pending, submit, uncertain, actionError } = useReExperiment({
    scope,
    handoff,
    mock,
    scenario,
    mode,
  });
  const saved = !uncertain && experiment.isSuccess && hasSavedExperimentResults(experiment.data);
  const reportPath = saved
    ? (getReportPath?.({
        ...scope,
        documentId: handoff?.documentId ?? experiment.data.documentId,
        parentExperimentId: handoff?.parentExperimentId ?? experiment.data.parentExperimentId,
      }) ??
      (mock
        ? experiment.data.reportSource
          ? reportRoute({ ...scope, search })
          : `${path}/report${suffix}`
        : `/reviews/${encodeURIComponent(scope.reviewId)}/experiments/${encodeURIComponent(scope.experimentId)}/report`))
    : undefined;
  const redirect = mode == null ? reportPath : undefined;

  useEffect(() => {
    if (!redirect) return;
    const timer = window.setTimeout(
      () => navigate(redirect, { replace: true, viewTransition: workflowMotionAllowed() }),
      reportDelay,
    );
    return () => window.clearTimeout(timer);
  }, [navigate, redirect]);

  const missing = (!mock && !handoff) || experiment.error?.code === 'RERUN_HANDOFF_REQUIRED';
  const canRetry = mock
    ? !uncertain && experiment.isSuccess && experiment.data?.retryable === true
    : // 실서버: 재실험이 실패하면 같은 수정본으로 다시 시작할 수 있다
      !uncertain &&
      Boolean(handoff) &&
      experiment.isSuccess &&
      experiment.data?.status === 'FAILED';

  async function retry() {
    const result = await submit(false);
    if (mock || !result?.experimentId) return;
    // 새 재실험 화면으로 옮긴다. 인계 정보는 실험 ID 만 바꾼다
    const next = { ...handoff, experimentId: String(result.experimentId) };
    navigate(
      `/reviews/${encodeURIComponent(scope.reviewId)}/experiments/${encodeURIComponent(next.experimentId)}/rerun/${encodeURIComponent(scope.documentVersion)}`,
      { replace: true, state: { handoff: next } },
    );
  }

  return (
    <ReviewWorkspaceLayout
      // 재실험 요청을 보내는 동안만 메뉴 이동을 막는다 (04·06과 같음)
      homePath={
        pending
          ? undefined
          : scenario === 'numeric'
            ? reviewHomeRoute(mock, search)
            : mock
              ? demoHome
              : homePath
      }
      activeSection="report"
      workflowStep="11"
      scrollContent
      viewTransition={animateNavigation}
    >
      <div
        className={`persona-motion experiment-progress-motion ${mode === 'report' ? '' : 'workflow-swap'}`}
      >
        {import.meta.env.DEV && mock && mode === 'home' ? (
          <section className="space-y-4">
            <h1 className="text-2xl font-semibold">재실험 목업 · 검수 {scope.reviewId}</h1>
            <p>수정 문서 V{scope.documentVersion} 등록과 10번 인계를 확인합니다.</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className={startAction}
                aria-busy={pending}
                disabled={pending}
                onClick={async () => {
                  if (await submit(true))
                    navigate(demoRun, { viewTransition: workflowMotionAllowed() });
                }}
              >
                {pending ? <span className="workflow-feedback">재실험 하기</span> : '재실험 하기'}
              </button>
              <Link to={demoRun} className={startAction} viewTransition={animateNavigation}>
                기존 재실험 열기
              </Link>
            </div>
            {actionError && <p role="alert">수정 상품설명서 등록이 완료되지 않았어요.</p>}
          </section>
        ) : import.meta.env.DEV && mock && mode === 'report' ? (
          <section className="space-y-4">
            <h1 className="text-2xl font-semibold">12 재실험 분석 리포트 목업</h1>
            {saved ? (
              <p role="status">
                검수 {scope.reviewId} · 실험 {scope.experimentId} · 수정 문서 V
                {scope.documentVersion}
              </p>
            ) : (
              <p role="status">저장된 재실험 결과를 확인할 수 없어요.</p>
            )}
            <Link to={demoHome} className={demoAction} viewTransition={animateNavigation}>
              검수 홈 목업
            </Link>
          </section>
        ) : (
          <div className="lg:-mt-[calc(3*var(--review-pixel))]">
            <PersonaExperimentHeading />
            {missing ? (
              <p className="workflow-swap mt-6" role="status">
                수정 상품설명서 등록과 재실험 실행을 확인할 수 없어요.
              </p>
            ) : (
              <PersonaExperimentStatus
                rerun
                experiment={experiment}
                mock={mock}
                uncertain={uncertain ? 'retry' : null}
                checking={experiment.isFetching}
                retrying={pending}
                onRetry={canRetry ? () => void retry() : undefined}
              />
            )}
          </div>
        )}
      </div>
    </ReviewWorkspaceLayout>
  );
}

export default function ReExperimentPage({ handoff: handoffProp, homePath, getReportPath } = {}) {
  const { reviewId, experimentId, documentVersion, mode } = useParams();
  // 10 수정본 등록 화면이 navigate state 로 넘긴 인계 정보 (라우터는 prop 을 주지 않는다)
  const location = useLocation();
  const handoff = handoffProp ?? location.state?.handoff ?? null;
  const [search] = useSearchParams();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const scenario = mock ? search.get('scenario') : null;
  const scope = { reviewId, experimentId, documentVersion };
  const valid =
    [reviewId, experimentId, documentVersion].every((id) => /^[1-9]\d*$/.test(id)) &&
    Number(documentVersion) > 1;
  const verifiedHandoff =
    handoff?.experimentType === 'RERUN' &&
    handoff.documentId != null &&
    handoff.parentExperimentId != null &&
    String(handoff.parentExperimentId) !== experimentId &&
    Object.entries(scope).every(([key, value]) => String(handoff[key]) === value);
  // 인계 정보 없이 들어온 경우(검수 홈 이어하기·새 탭): 검수 상세의 진행 중 재실험으로 다시 만든다
  const recover = !mock && valid && !mode && !verifiedHandoff;
  const detail = useQuery({
    queryKey: ['rerun-recovery', reviewId],
    queryFn: ({ signal }) => documentRegistrationApi.getReview({ reviewId, signal }),
    enabled: recover,
    retry: false,
    gcTime: 0,
  });
  const recovered = recover && detail.isSuccess ? activeRerunHandoff(detail.data) : null;
  const recoveredHandoff =
    recovered && Object.entries(scope).every(([key, value]) => String(recovered[key]) === value)
      ? recovered
      : null;

  if (recover && detail.isPending) return <RouteLoading />;
  if (recover && detail.isSuccess && !recoveredHandoff) {
    // 이 재실험이 이미 끝났거나 다른 실험이 진행 중이다: 검수의 지금 단계 화면으로 보낸다
    const path =
      resumePath(detail.data) ??
      (detail.data?.status === 'COMPLETED' ? `/reviews/${reviewId}/report` : null);
    if (path) return <Navigate replace to={path} state={{ resumedReviewId: reviewId }} />;
  }

  if (!valid || (mode && (!mock || !['home', 'report'].includes(mode)))) {
    return (
      <ReviewWorkspaceLayout
        homePath={mock ? reviewHomeRoute(mock, search) : homePath}
        workflowStep="11"
        activeSection="report"
        scrollContent
      >
        <p role="alert">재실험 정보를 확인할 수 없어요.</p>
      </ReviewWorkspaceLayout>
    );
  }
  return (
    <ReExperiment
      key={JSON.stringify([scope, mock, scenario, mode])}
      {...{ scope, mock, scenario, mode, homePath, getReportPath }}
      handoff={verifiedHandoff ? handoff : recoveredHandoff}
    />
  );
}
