import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { createInitialExperimentConditions } from '@/api/personaExperiment';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import ReviewSteps from '@/components/layout/ReviewSteps';
import {
  PersonaConfirmation,
  PersonaOptionsPanel,
} from '@/components/personas/PersonaConfiguration';
import PersonaExperimentStatus, {
  PersonaExperimentHeading,
} from '@/components/personas/PersonaExperimentStatus';
import '@/components/personas/personaMotion.css';
import { usePersonaExperiment } from '@/hooks/usePersonaExperiment';
import {
  getMockApprovalPreviewStep,
  questionApprovalMockContext,
} from '@/api/mocks/questionApproval';
import { getMockQuestionReview } from '@/api/mocks/questionSelection';
import { reportRoute } from './analysisReportState';
import { approvalFromPersonaRoute } from './questionApprovalState';
import {
  activeRerunHandoff,
  restartPath,
  reviewHomeRoute,
  reviewStepPath,
} from './reviewHomeState';
import { workflowMotionAllowed } from './workflowMotion';
import {
  getPersonaPanel,
  hasSavedExperimentResults,
  readPersonaIds,
  savePersonaIds,
  togglePersonaId,
} from './personaConfigurationState';

const steps = ['06 검증 문항 승인', '07 페르소나 실험', '08 분석 리포트'];
const currentStep = steps[1];
const PersonaHandoffDemo = import.meta.env.DEV
  ? lazy(() => import('@/components/personas/PersonaHandoffDemo'))
  : null;
const reportDelay = 2000;
const backClass =
  'review-header-previous workflow-control workflow-press mr-auto text-left text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] font-bold text-(color:--color-sub-text) hover:enabled:text-(color:--color-link) focus-visible:outline-2 focus-visible:outline-(--color-primary)';

function QueryNotice({ query, label }) {
  if (query.isError) {
    return (
      <p role="alert" className="my-3 text-red-700">
        {label} 정보를 불러오지 못했어요.{' '}
        <button
          type="button"
          className="font-semibold text-(color:--color-link) underline"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          다시 시도
        </button>
      </p>
    );
  }
  return query.isPending || query.isFetching ? (
    <p role="status" className="my-3 text-(color:--color-sub-text)">
      {label} 정보를 불러오고 있어요.
    </p>
  ) : null;
}

function PersonaConfiguration({
  reviewId,
  mock,
  scenario,
  homePath,
  approvalPath,
  getReportPath,
  activeExperimentId,
  approvalMock,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const heading = useRef(null);
  const executionInFlight = useRef(false);
  const draftKey = 'sona:persona-ids:' + JSON.stringify([reviewId, mock, scenario]);
  const [draftIds, setDraftIds] = useState(() => readPersonaIds(draftKey));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [experimentId, setExperimentId] = useState(activeExperimentId ?? null);
  const [uncertain, setUncertain] = useState(null);
  const [startState, setStartState] = useState(null);
  const [restartState, setRestartState] = useState(null);
  const {
    review,
    reloadReview,
    questions,
    approved,
    catalog,
    answers,
    experiment,
    currentExperimentId,
    recovery,
    serverRecovery,
    canExecute,
    executing,
    execute,
  } = usePersonaExperiment({
    reviewId,
    mock,
    scenario,
    answersRequested: confirmOpen,
    experimentId,
    uncertain,
    approvalMock,
  });
  const experimenting = uncertain || currentExperimentId != null;
  const starting = startState === 'pending';
  const screen = experimenting ? 'experiment' : 'configure';
  const canConfigure =
    review.isSuccess && !review.isFetching && review.data?.currentStep === 'PERSONA_SELECT';
  const restoring = mock
    ? !recovery.isSuccess || recovery.isFetching
    : experimentId == null && (!serverRecovery.isSuccess || serverRecovery.isFetching);
  const canEnter = !restoring && canConfigure && approved && !questions.isFetching;
  const personas = useMemo(() => getPersonaPanel(catalog.data), [catalog.data]);
  const selected = useMemo(
    () =>
      new Set(
        personas
          .filter(({ personaId }) => draftIds.has(personaId))
          .map(({ personaId }) => personaId),
      ),
    [draftIds, personas],
  );
  const approvedCount = questions.data?.filter(({ status }) => status === 'APPROVED').length ?? 0;
  const readyToStart =
    canExecute &&
    canEnter &&
    selected.size > 0 &&
    answers.isSuccess &&
    !answers.isFetching &&
    answers.data.length > 0;
  const canRetry =
    canExecute &&
    !uncertain &&
    experiment.isSuccess &&
    experiment.data?.status === 'FAILED' &&
    experiment.data.retryable === true;
  // 실서버는 실패한 실험에 retryable 을 주지 않는다: 검수의 지금 단계 화면으로 돌아가 다시 실험한다 (이슈 #210)
  const canRestart =
    !canRetry && !uncertain && experiment.isSuccess && experiment.data?.status === 'FAILED';
  const completed =
    !uncertain && experiment.isSuccess && hasSavedExperimentResults(experiment.data);
  const reportPath = completed
    ? getReportPath?.({ reviewId, experimentId: currentExperimentId })
    : undefined;

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [screen]);

  // 뒤로 가기·직접 진입·새로고침: 검수가 다른 단계면 그 화면으로 바꿔 간다 (첫 실험 진행 중은 이 화면에서 복원).
  // 실험이 끝나 검수가 완료(COMPLETED, REPORT)됐으면 방금 끝난 실험의 리포트, 앞 단계면 그 단계 화면 (이슈 #210)
  const latest =
    !mock && !experimenting && review.isSuccess && !review.isFetching ? review.data : null;
  const movedOn =
    latest &&
    latest.currentStep !== 'PERSONA_SELECT' &&
    latest.activeExperiment?.experimentType !== 'INITIAL'
      ? reviewStepPath(latest)
      : null;
  const movedPath = movedOn && movedOn !== '/personas/' + reviewId ? movedOn : null;
  useEffect(() => {
    if (!movedPath) return;
    const handoff = activeRerunHandoff(latest);
    navigate(movedPath, {
      replace: true,
      state: handoff && movedPath.includes('/rerun/') ? { handoff } : location.state,
    });
  }, [movedPath, latest, navigate, location.state]);

  useEffect(() => {
    if (!reportPath) return;
    const timeout = window.setTimeout(
      () =>
        navigate(reportPath, {
          replace: true,
          viewTransition: workflowMotionAllowed(),
        }),
      reportDelay,
    );
    return () => window.clearTimeout(timeout);
  }, [navigate, reportPath]);

  function updateSelection(next) {
    setDraftIds(next);
    savePersonaIds(draftKey, next);
    setStartState(null);
  }

  function dismissConfirmation() {
    if (executionInFlight.current) return;
    setConfirmOpen(false);
    setStartState(null);
  }

  async function runExperiment(retryId = null) {
    if (executionInFlight.current || (retryId == null ? !readyToStart : !canRetry)) return;
    executionInFlight.current = true;
    if (retryId == null) setStartState('pending');
    try {
      const conditions =
        retryId == null
          ? createInitialExperimentConditions({
              personaIds: [...selected],
              questions: answers.data,
              documents: review.data.documents ?? [],
            })
          : undefined;
      const result = await execute({ conditions, retryId });
      setConfirmOpen(false);
      setExperimentId(result.experimentId);
      setStartState(null);
    } catch (error) {
      // 서버가 분명히 거절(4xx)했으면 다시 시도할 수 있게 모달에 남긴다. 응답이 없거나 5xx 면 시작 여부를 알 수 없다
      const rejectedByServer =
        !mock && typeof error?.status === 'number' && error.status >= 400 && error.status < 500;
      if (error?.code === 'MOCK_START_REJECTED' || rejectedByServer) {
        setStartState('rejected');
      } else {
        const restored = mock ? await recovery.refetch({ cancelRefetch: false }) : null;
        setStartState(null);
        setConfirmOpen(false);
        if (restored?.isSuccess && restored.data?.experimentId != null) {
          setExperimentId(restored.data.experimentId);
        } else {
          setUncertain(retryId == null ? 'start' : 'retry');
        }
      }
    } finally {
      executionInFlight.current = false;
    }
  }

  async function restartExperiment() {
    if (restartState === 'pending') return;
    setRestartState('pending');
    try {
      const latest = await reloadReview();
      const path = restartPath(latest);
      if (path) {
        navigate(path, { replace: true });
        return;
      }
      // 페르소나 선택 단계: 진행 화면을 닫고 고른 페르소나가 남은 설정 화면으로 돌아간다
      setExperimentId(null);
      setStartState(null);
      setRestartState(null);
    } catch {
      setRestartState('failed');
    }
  }

  const headerStart =
    screen === 'configure' ? (
      approvalPath ? (
        <Link
          className={backClass}
          to={approvalPath}
          state={location.state?.resumedReviewId === String(reviewId) ? location.state : undefined}
        >
          {'<  이전 단계 · 검증 문항 승인'}
        </Link>
      ) : (
        <button type="button" disabled className={backClass}>
          {'<  이전 단계 · 검증 문항 승인'}
        </button>
      )
    ) : undefined;

  return (
    <ReviewWorkspaceLayout
      // 실험 시작 요청을 보내는 동안만 메뉴 이동을 막는다 (04·06과 같음)
      homePath={starting || executing ? undefined : homePath}
      headerStart={headerStart}
      headerAction={completed ? false : undefined}
      contentClassName="persona-workspace"
      alignWorkflowHeading
    >
      {screen === 'experiment' ? (
        <div className="persona-experiment-progress workflow-enter">
          <div>
            <div className="persona-page-heading review-design-heading">
              <div>
                <PersonaExperimentHeading headingRef={heading} />
              </div>
              <div className="review-design-steps">
                <ReviewSteps clay steps={steps} current={currentStep} />
              </div>
            </div>
            <PersonaExperimentStatus
              experiment={experiment}
              mock={mock}
              uncertain={uncertain}
              checking={experiment.isFetching || recovery.isFetching}
              starting={starting}
              retrying={executing && !starting}
              onRetry={canRetry ? () => void runExperiment(currentExperimentId) : undefined}
              restarting={restartState === 'pending'}
              restartFailed={restartState === 'failed'}
              onRestart={canRestart ? () => void restartExperiment() : undefined}
            />
          </div>
        </div>
      ) : (
        <div className="persona-configure workflow-enter">
          <div className="persona-configure-content min-h-0">
            <div className="persona-page-heading review-design-heading">
              <div>
                <h1 ref={heading} tabIndex={-1} className="review-design-title focus:outline-none">
                  실험 페르소나 선택
                </h1>
                <p className="text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(23*var(--review-pixel))] text-(color:--color-sub-text)">
                  보험상품 이해도 검증에 참여할 페르소나를 선택해 주세요.
                </p>
              </div>
              <div className="review-design-steps">
                <ReviewSteps clay steps={steps} current={currentStep} />
              </div>
            </div>
            {restoring && <QueryNotice query={recovery} label="실험 상태" />}
            <QueryNotice query={review} label="검수" />
            {/* 단계를 판단할 수 없을 때만 (다른 단계 화면으로 옮기는 중이면 보이지 않는다) */}
            {review.isSuccess && !review.isFetching && !canConfigure && !movedPath && (
              <p role="alert" className="mt-5 text-red-700">
                현재 검수 단계에서는 페르소나를 구성할 수 없어요.
              </p>
            )}
            {canConfigure && <QueryNotice query={questions} label="검증 문항 승인" />}
            {canConfigure && questions.isSuccess && !questions.isFetching && !approved && (
              <p role="alert" className="mt-5 text-red-700">
                선택한 검증 문항의 기준답안을 모두 승인한 뒤 실험을 구성할 수 있어요.
              </p>
            )}
            {canEnter && <QueryNotice query={catalog} label="페르소나" />}
            {canEnter && catalog.isSuccess && (
              <PersonaOptionsPanel
                personas={personas}
                selected={selected}
                onToggle={(id) => updateSelection(togglePersonaId(selected, id))}
                onSelectAll={(ids) => updateSelection(new Set([...selected, ...ids]))}
                onClear={() => updateSelection(new Set())}
                onConfirm={() => setConfirmOpen(true)}
              />
            )}
          </div>
        </div>
      )}
      <PersonaConfirmation
        open={confirmOpen}
        count={selected.size}
        questionCount={approvedCount}
        answers={answers}
        busy={starting || executing}
        ready={readyToStart}
        rejected={startState === 'rejected'}
        live={!canExecute}
        onDismiss={dismissConfirmation}
        onStart={() => void runExperiment()}
      />
    </ReviewWorkspaceLayout>
  );
}

export default function PersonaConfigurationPage(props) {
  const { reviewId } = useParams();
  const [search] = useSearchParams();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const scenario = mock ? search.get('scenario') : null;
  const homeScenario = mock ? search.get('homeScenario') : null;
  if (!/^[1-9]\d*$/.test(reviewId ?? '') || !Number.isSafeInteger(Number(reviewId))) {
    return <Navigate replace to={reviewHomeRoute(mock, search)} />;
  }
  const approvalMock =
    mock &&
    search.get('approvalSource') !== 'persona' &&
    (search.has('approvalSource') ||
      getMockQuestionReview(reviewId) ||
      getMockApprovalPreviewStep(reviewId, search.get('approvalScenario') ?? scenario))
      ? questionApprovalMockContext(search, reviewId)
      : undefined;
  const demo = PersonaHandoffDemo && scenario === 'handoff';
  const resumePath = `/personas/${encodeURIComponent(reviewId)}?mock=1&scenario=handoff`;
  const destination = search.get('demo');
  if (demo && ['home', 'report'].includes(destination)) {
    return (
      <Suspense fallback={<p role="status">목업 인계 화면을 불러오고 있어요.</p>}>
        <PersonaHandoffDemo
          reviewId={reviewId}
          destination={destination}
          experimentId={search.get('experimentId')}
          resumePath={resumePath}
        />
      </Suspense>
    );
  }
  return (
    <PersonaConfiguration
      key={JSON.stringify([reviewId, mock, scenario, props.activeExperimentId, approvalMock])}
      reviewId={reviewId}
      mock={mock}
      scenario={scenario}
      getReportPath={
        demo
          ? ({ experimentId }) =>
              `${resumePath}&demo=report&experimentId=${encodeURIComponent(experimentId)}`
          : ({ experimentId }) => {
              const reportSearch = new URLSearchParams();
              if (mock) {
                reportSearch.set('mock', '1');
                reportSearch.set('personaSource', '1');
                if (scenario) reportSearch.set('personaScenario', scenario);
                if (homeScenario) reportSearch.set('homeScenario', homeScenario);
              }
              return reportRoute({ reviewId, experimentId, search: reportSearch });
            }
      }
      {...props}
      approvalPath={
        props.approvalPath ?? approvalFromPersonaRoute(reviewId, mock, approvalMock, search)
      }
      approvalMock={approvalMock}
      homePath={
        demo
          ? `${resumePath}&demo=home`
          : mock && props.homePath
            ? props.homePath +
              '?mock=1' +
              (homeScenario ? '&scenario=' + encodeURIComponent(homeScenario) : '')
            : props.homePath
      }
    />
  );
}
