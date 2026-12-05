import FigmaImage from '@/components/FigmaImage';
import { ReviewProgressBar, ReviewProgressCopy } from '@/components/progress/ReviewProgress';
import { useEffect, useState } from 'react';
import {
  Navigate,
  useBlocker,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router';
import clayDocument from '@/assets/figma-icons/analysis-document.png';
import clayMagnifier from '@/assets/figma-icons/analysis-magnifier.png';
import runningDot from '@/assets/analysis-progress/status-running.svg';
import failedDot from '@/assets/analysis-progress/status-failed.svg';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import ReviewSidebarLogout from '@/components/layout/ReviewSidebarLogout';
import ReviewSteps from '@/components/layout/ReviewSteps';
import { useAnalysisProgress } from '@/hooks/useAnalysisProgress';
import {
  analysisLookupError,
  analysisPhaseCopy,
  analysisRequestTimedOut,
  consumeAnalysisIntent,
  canOpenQuestions,
  getVisibleAnalysisPhase,
} from './analysisProgressState';
import { resumePath } from './reviewHomeState';
import { reconnectingMessage, useReconnecting } from '@/hooks/statusPolling';
import { workflowMotionAllowed } from './workflowMotion';
import './analysisProgress.css';

const steps = ['03 문서 등록', '04 분석 진행', '05 검증 질문 선택'];
const runningCopy = {
  ...analysisPhaseCopy,
  reading: ['주요 조항을 확인하고 있어요.', '첨부한 문서에서 근거 문구를 찾아요.'],
  cases: ['관련 분쟁사례를 찾고 있어요.', '보장 조건이 비슷한 사례를 살펴봐요.'],
  wording: ['오해하기 쉬운 문구를 살펴보고 있어요.', '지급 조건과 예외를 확인해요.'],
  finishing: ['분석 마무리 중', '검증 질문을 정리하고 있어요.'],
  analyzing: ['문서를 분석하고 있어요.', '분석이 끝나면 검증 질문을 확인할 수 있어요.'],
};
const mockStages = ['reading', 'reading', 'cases', 'wording', 'finishing'];
const longWaitNote = '문서 분량에 따라 분석 시간이 길어질 수 있어요.';
const timeoutNote = '서버 응답 시간이 초과됐어요.';
const recoveryNote = timeoutNote + ' 분석 상태를 자동으로 확인하고 있어요.';
const waitHintDelay = 7000;
const mockProgressBeforeFinishing = 80;

const advanceDelay = 2000;
const actionClass =
  'workflow-control workflow-press inline-flex h-[calc(38*var(--review-pixel))] min-w-[calc(117*var(--review-pixel))] items-center justify-center rounded-[calc(12*var(--review-pixel))] sona-clay px-4 text-[length:calc(15*var(--review-pixel)*var(--sona-font-scale))] font-semibold text-white shadow-sm';

function getCard(
  { detail, write, completion, review, pending, failed, unconfirmed },
  mock,
  reconnecting = false,
) {
  const timeoutCodes = ['ECONNABORTED', 'ETIMEDOUT'];
  const timedOut = analysisRequestTimedOut(write.data, review);
  // 분석 중에 난 일시 오류(배포 중 서버 재시작 등)는 2분까지 진행 화면을 두고 다시 연결 안내만 보여 준다
  if (pending || (review?.currentStep === 'ANALYZING' && (!detail.isError || reconnecting))) {
    const displayStage = mock
      ? (review?.displayStage ??
        (pending ? (review?.currentStep === 'QUESTION_SELECT' ? 4 : 0) : undefined))
      : undefined;
    const message = mockStages[displayStage];
    const determinate = message != null && message !== 'finishing';
    return {
      kind: 'running',
      badge: '분석 중',
      message: getVisibleAnalysisPhase(review) ?? message ?? 'analyzing',
      timedOut: timedOut && !pending,
      reconnecting: reconnecting && !pending,
      progress: determinate ? (review?.progress ?? 0) : undefined,
      startedAt: determinate ? review?.displayStartedAt : undefined,
      finishingAt: determinate ? review?.displayFinishingAt : undefined,
    };
  }
  if (review?.currentStep === 'QUESTION_SELECT' && completion.isSuccess) {
    return {
      kind: 'complete',
      badge: '분석 완료',
      title: '검증 질문이 준비됐어요.',
      description: '다음 화면에서 검증에 사용할 질문을 골라 주세요.',
      progress: 100,
    };
  }
  if (unconfirmed && !canOpenQuestions(review)) {
    return {
      kind: 'check',
      badge: '분석 상태 확인',
      title: '분석 요청 결과를 아직 확인하지 못했어요.',
      description: '등록한 문서는 그대로 있어요. 분석 상태를 다시 확인할 수 있어요.',
      action: 'check-analysis',
    };
  }
  if (detail.isError || write.data?.kind === 'lookup-error') {
    return {
      kind: 'check',
      badge: '상태 확인',
      title: analysisLookupError,
      description: reconnecting
        ? reconnectingMessage
        : timedOut || timeoutCodes.includes(detail.error?.code)
          ? timeoutNote
          : undefined,
      action: 'check',
    };
  }
  if (completion.isError) {
    return {
      kind: 'check',
      badge: '결과 확인',
      title: '저장된 검증 질문을 확인하지 못했어요.',
      description: '분석을 다시 실행하지 않고 검증 질문을 조회할 수 있어요.',
      action: 'results',
    };
  }
  if (failed) {
    return {
      kind: 'failed',
      badge: '오류 발생',
      title: '분석을 마치지 못했어요.',
      description:
        write.data?.code === 'REQUIRED_DOCUMENT_MISSING'
          ? '등록한 약관과 상품설명서를 확인해 주세요.'
          : '첨부한 문서로 다시 시도할 수 있어요.',
      action: 'retry',
    };
  }
  if (review?.currentStep === 'DOC_UPLOAD' && review.status === 'IN_PROGRESS') {
    return {
      kind: 'ready',
      badge: '분석 대기',
      title: '분석을 시작할 수 있어요.',
      description: '등록된 문서로 분석을 시작해 주세요.',
      action: 'start',
    };
  }
  if (review?.currentStep === 'QUESTION_SELECT') {
    return { kind: 'running', badge: '분석 중', message: mock ? 'finishing' : 'analyzing' };
  }
  if (canOpenQuestions(review) && review.currentStep !== 'QUESTION_SELECT') {
    return {
      kind: 'check',
      badge: '분석 이후 단계',
      title: '검수가 다음 단계로 진행됐어요.',
      description: '검수 홈에서 현재 작업 단계를 확인해 주세요.',
    };
  }
  if (review && review.currentStep !== 'QUESTION_SELECT') {
    return {
      kind: 'check',
      badge: '상태 확인',
      title: '검수 상태를 확인해 주세요.',
      description: '검수 홈에서 현재 작업 단계를 확인할 수 있어요.',
    };
  }
  return {
    kind: 'loading',
    badge: '검수 상태 확인 중',
  };
}

const actionLabels = {
  check: '다시 시도',
  'check-analysis': '분석 상태 확인',
  results: '결과 다시 확인',
  start: '분석 시작',
  retry: '다시 시도',
};

function AnalysisProgressBar({ progress, startedAt, finishingAt }) {
  const [animatedValue, setAnimatedValue] = useState(0);

  useEffect(() => {
    if (startedAt == null) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = requestAnimationFrame(function animate() {
      const fraction = Math.max(
        0,
        Math.min(1, (Date.now() - startedAt) / (finishingAt - startedAt)),
      );
      const value = fraction * mockProgressBeforeFinishing;
      setAnimatedValue(motion.matches ? Math.floor(value) : value);
      if (fraction < 1) frame = requestAnimationFrame(animate);
    });
    return () => cancelAnimationFrame(frame);
  }, [startedAt, finishingAt]);

  const value = startedAt == null ? progress : animatedValue;
  return (
    <ReviewProgressBar
      value={value}
      label={startedAt == null && progress == null ? '문서 분석 진행' : '목업 문서 분석 진행'}
    />
  );
}

function RunningCopy({ message, timedOut }) {
  const [longWait, setLongWait] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setLongWait(true), waitHintDelay);
    return () => clearTimeout(timer);
  }, []);

  const [activeTitle, stageDescription] = runningCopy[message];
  const activeDescription =
    message === 'analyzing' && timedOut
      ? recoveryNote
      : message === 'analyzing' && longWait
        ? longWaitNote
        : stageDescription;
  return (
    <>
      <ReviewProgressCopy
        activeTitle={activeTitle}
        activeDescription={activeDescription}
        titles={Object.values(runningCopy).map(([title]) => title)}
        descriptions={[
          ...Object.values(runningCopy).map(([, description]) => description),
          longWaitNote,
          recoveryNote,
        ]}
      />
    </>
  );
}

function AnalysisCard({ card, refreshing, onAction }) {
  const {
    kind,
    badge,
    title,
    description,
    progress,
    startedAt,
    finishingAt,
    message,
    timedOut,
    reconnecting,
    action,
  } = card;
  const tone =
    kind === 'complete'
      ? 'text-(color:--color-correct-text)'
      : kind === 'failed'
        ? 'text-[#dc2626]'
        : 'text-(color:--color-processing-text)';
  return (
    <section
      className="workflow-control analysis-motion mt-[calc(20*var(--review-pixel))] grid overflow-hidden rounded-[calc(16*var(--review-pixel))] bg-(--color-surface) sm:grid-cols-[minmax(0,1fr)_calc(296*var(--review-pixel))] lg:min-h-[calc(224*var(--review-pixel))]"
      aria-label="문서 분석 상태"
      data-state={kind}
      data-progress={kind === 'complete' ? progress : undefined}
    >
      <div className="flex min-w-0 flex-col gap-[calc(11*var(--review-pixel))] p-[calc(24*var(--review-pixel))]">
        <div
          role={kind === 'failed' || (kind === 'check' && action) ? 'alert' : 'status'}
          className="min-w-0"
        >
          <p
            className={
              'analysis-status sona-clay flex h-[calc(34*var(--review-pixel))] items-center gap-[calc(7*var(--review-pixel))] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] font-medium ' +
              tone
            }
          >
            {kind === 'loading' ? (
              <span
                aria-hidden="true"
                className="size-[calc(12*var(--review-pixel))] rounded-full border border-current border-t-transparent motion-safe:animate-[spin_600ms_linear_2]"
              />
            ) : kind === 'complete' ? (
              <span
                aria-hidden="true"
                className="size-[calc(6*var(--review-pixel))] rounded-full bg-current"
              />
            ) : (
              <FigmaImage
                src={kind === 'failed' ? failedDot : runningDot}
                alt=""
                className="size-[calc(6*var(--review-pixel))]"
              />
            )}
            <span key={badge} className="workflow-feedback">
              {badge}
            </span>
          </p>
          {kind === 'running' ? (
            <>
              <RunningCopy message={message} timedOut={timedOut} />
              {reconnecting && (
                <p
                  role="status"
                  data-reconnecting=""
                  className="workflow-feedback mt-[calc(8*var(--review-pixel))] text-[length:calc(13*var(--review-pixel)*var(--sona-font-scale))] text-(color:--color-sub-text)"
                >
                  {reconnectingMessage}
                </p>
              )}
            </>
          ) : title ? (
            <>
              <h2
                key={title}
                className="workflow-enter mt-[calc(18*var(--review-pixel))] flex min-h-[calc(44*var(--review-pixel))] items-center text-[length:calc(30*var(--review-pixel)*var(--sona-font-scale))] leading-[1.22] font-semibold break-keep text-(color:--color-processing-text)"
              >
                {title}
              </h2>
              {description && (
                <p
                  key={description}
                  className="workflow-enter mt-[calc(16*var(--review-pixel))] flex min-h-[calc(24*var(--review-pixel))] items-center text-[length:calc(15*var(--review-pixel)*var(--sona-font-scale))] leading-[1.4] break-keep text-(color:--color-sub-text)"
                >
                  {description}
                </p>
              )}
            </>
          ) : null}
        </div>
        {kind === 'running' && (
          <AnalysisProgressBar
            progress={progress}
            startedAt={startedAt}
            finishingAt={finishingAt}
          />
        )}
        {action && (
          <button
            type="button"
            onClick={() => onAction(action)}
            data-tone="primary"
            disabled={refreshing}
            className={actionClass + ' mt-[calc(15*var(--review-pixel))] self-start'}
          >
            {refreshing ? '확인 중…' : actionLabels[action]}
          </button>
        )}
      </div>
      <div className="analysis-art" aria-hidden="true">
        <FigmaImage src={clayDocument} alt="" className="analysis-document" />
        <FigmaImage
          src={clayMagnifier}
          alt=""
          className="analysis-magnifier"
          data-scanning={kind === 'running'}
        />
      </div>
    </section>
  );
}

function AnalysisProgress({ reviewId, mock, scenario, homeScenario, intent, resumeState }) {
  const navigate = useNavigate();
  const state = useAnalysisProgress(reviewId, mock, scenario);
  const { detail, completion, pending, review, start, write } = state;
  const { reconnecting } = useReconnecting(detail);
  const card = getCard(state, mock, reconnecting);
  const homeQuery = new URLSearchParams(mock ? { mock: '1' } : {});
  if (mock && homeScenario) homeQuery.set('scenario', homeScenario);
  const homePath = '/reviews' + (mock ? '?' + homeQuery : '');
  const resultQuery = new URLSearchParams(mock ? { mock: '1' } : {});
  if (mock && scenario === 'numeric') resultQuery.set('scenario', 'numeric');
  if (mock && homeScenario) resultQuery.set('homeScenario', homeScenario);
  const resultPath = review && resumePath(review);
  const destination = resultPath ? resultPath + (mock ? '?' + resultQuery : '') : null;
  const blocker = useBlocker(
    ({ nextLocation }) =>
      pending &&
      (/^\/(documents|questions|approval|personas)(\/|$)/.test(nextLocation.pathname) ||
        /^\/reviews\/[^/]+\/experiments\/[^/]+\/revision(\/|$)/.test(nextLocation.pathname)),
  );

  useEffect(() => {
    if (blocker.state === 'blocked') blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (
      !detail.isFetchedAfterMount ||
      detail.isFetching ||
      detail.isError ||
      pending ||
      review?.currentStep !== 'DOC_UPLOAD'
    )
      return;
    if (consumeAnalysisIntent(reviewId, intent)) start();
  }, [
    detail.isFetchedAfterMount,
    detail.isFetching,
    detail.isError,
    pending,
    review,
    intent,
    reviewId,
    start,
  ]);

  useEffect(() => {
    if (!destination || pending || (mock && scenario === 'completed')) return;
    if (card.kind === 'complete') {
      const timer = setTimeout(
        () =>
          navigate(destination, {
            replace: true,
            viewTransition: workflowMotionAllowed(),
            state: resumeState,
          }),
        advanceDelay,
      );
      return () => clearTimeout(timer);
    }
    if (canOpenQuestions(review) && review.currentStep !== 'QUESTION_SELECT') {
      void navigate(destination, { replace: true, state: resumeState });
    }
  }, [card.kind, destination, mock, navigate, pending, review, scenario, resumeState]);

  useEffect(() => {
    if (!pending || mock) return;
    function warn(event) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [mock, pending]);

  function handleAction(action) {
    if (action === 'check' || action === 'check-analysis') {
      write.reset();
      void detail.refetch({ cancelRefetch: false });
    } else if (action === 'results') {
      void completion.refetch();
    } else {
      start();
    }
  }

  const busy = pending || card.kind === 'loading';
  return (
    <ReviewWorkspaceLayout
      homePath={busy ? undefined : homePath}
      sidebarStyle="clay"
      contentClassName="analysis-progress-content"
      sidebarFooter={<ReviewSidebarLogout mock={mock} disabled={busy} />}
      headerAction={false}
    >
      <div className="review-design-heading">
        <div>
          <h1 className="review-design-title">분석 진행</h1>
          <p className="review-design-description">
            {mock && scenario === 'numeric'
              ? '보험약관과 상품설명서에서 지급 횟수, 면책기간, 감액률, 보장기간을 확인해요.'
              : '등록한 문서의 분석 상태를 확인하세요.'}
          </p>
        </div>
        <div className="review-design-steps">
          <ReviewSteps clay steps={steps} current="04 분석 진행" />
        </div>
      </div>
      <AnalysisCard
        card={card}
        refreshing={detail.isFetching || completion.isFetching || pending}
        onAction={handleAction}
      />
    </ReviewWorkspaceLayout>
  );
}

export default function AnalysisProgressPage() {
  const { reviewId } = useParams();
  const [search] = useSearchParams();
  const location = useLocation();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const scenario = mock ? (search.get('analysisScenario') ?? search.get('scenario')) : null;
  if (!/^[1-9]\d*$/.test(reviewId ?? '') || !Number.isSafeInteger(Number(reviewId))) {
    return <Navigate replace to={mock ? '/reviews?mock=1' : '/reviews'} />;
  }
  return (
    <AnalysisProgress
      key={JSON.stringify([reviewId, mock, scenario])}
      reviewId={reviewId}
      mock={mock}
      scenario={scenario}
      homeScenario={mock ? search.get('homeScenario') : null}
      intent={location.state?.analysisIntent}
      resumeState={
        location.state?.resumedReviewId === String(reviewId) ? location.state : undefined
      }
    />
  );
}
