import { useEffect, useSyncExternalStore } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import PersonaExperimentStatus from '@/components/personas/PersonaExperimentStatus';
import '@/components/personas/personaMotion.css';
import './reExperimentMotion.css';
import { useReExperiment } from '@/hooks/useReExperiment';
import { hasSavedExperimentResults } from './personaConfigurationState';
import { reviewHomeRoute } from './reviewHomeState';
import { reportRoute } from './analysisReportState';

const reportDelay = 2000;
const demoAction =
  'inline-block rounded-md bg-[#0067ac] px-5 py-2 font-semibold text-white disabled:opacity-60';
const motionPreference = '(prefers-reduced-motion: no-preference)';

function subscribeToMotionPreference(listener) {
  const preference = window.matchMedia(motionPreference);
  preference.addEventListener('change', listener);
  return () => preference.removeEventListener('change', listener);
}

function allowsMotion() {
  return window.matchMedia(motionPreference).matches;
}

function ReExperiment({ scope, mock, scenario, mode, handoff, homePath, getReportPath }) {
  const navigate = useNavigate();
  const animateNavigation = useSyncExternalStore(subscribeToMotionPreference, allowsMotion);
  const [search] = useSearchParams();
  const path = `/reviews/${scope.reviewId}/experiments/${scope.experimentId}/rerun/${scope.documentVersion}`;
  const suffix = `?${search}`;
  const demoHome = `${path}/home${suffix}`;
  const demoRun = `${path}${suffix}`;
  const { experiment, pending, submit, check, uncertain, actionError } = useReExperiment({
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
      () => navigate(redirect, { replace: true, viewTransition: allowsMotion() }),
      reportDelay,
    );
    return () => window.clearTimeout(timer);
  }, [navigate, redirect]);

  const missing = (!mock && !handoff) || experiment.error?.code === 'RERUN_HANDOFF_REQUIRED';
  const canRetry =
    mock && !uncertain && experiment.isSuccess && experiment.data?.retryable === true;

  return (
    <ReviewWorkspaceLayout
      homePath={mock ? demoHome : homePath}
      reportPath={reportPath ?? false}
      viewTransition={animateNavigation}
    >
      <div className="persona-motion rerun-motion">
        {import.meta.env.DEV && mock && mode === 'home' ? (
          <section className="space-y-4">
            <h1 className="text-2xl font-semibold">재실험 목업 · 검수 {scope.reviewId}</h1>
            <p>수정 문서 V{scope.documentVersion} 등록과 10번 인계를 확인합니다.</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className={demoAction}
                disabled={pending}
                onClick={async () => {
                  if (await submit(true)) navigate(demoRun, { viewTransition: allowsMotion() });
                }}
              >
                재실험 하기
              </button>
              <Link to={demoRun} className={demoAction} viewTransition={animateNavigation}>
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
            <h1 className="text-[length:calc(32*var(--review-pixel))] leading-[calc(45*var(--review-pixel))] font-semibold">
              페르소나 실험 진행
            </h1>
            <p className="mt-[calc(4*var(--review-pixel))] text-[length:calc(16*var(--review-pixel))] leading-[calc(23*var(--review-pixel))] text-[#64748b]">
              선택한 페르소나별 응답을 생성하고 담당자 기준답안과 비교해요.
            </p>
            {missing ? (
              <p className="mt-6" role="status">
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
                onCheck={check}
                onRetry={canRetry ? () => void submit(false) : undefined}
              />
            )}
          </div>
        )}
      </div>
    </ReviewWorkspaceLayout>
  );
}

export default function ReExperimentPage({ handoff, homePath, getReportPath } = {}) {
  const { reviewId, experimentId, documentVersion, mode } = useParams();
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

  if (!valid || (mode && (!mock || !['home', 'report'].includes(mode)))) {
    return (
      <ReviewWorkspaceLayout homePath={mock ? reviewHomeRoute(mock, search) : homePath}>
        <p role="alert">재실험 정보를 확인할 수 없어요.</p>
      </ReviewWorkspaceLayout>
    );
  }
  return (
    <ReExperiment
      key={JSON.stringify([scope, mock, scenario, mode])}
      {...{ scope, mock, scenario, mode, homePath, getReportPath }}
      handoff={verifiedHandoff ? handoff : null}
    />
  );
}
