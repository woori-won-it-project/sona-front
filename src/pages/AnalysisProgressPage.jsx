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
import documentIllustration from '@/assets/analysis-progress/document.svg';
import runningDot from '@/assets/analysis-progress/status-running.svg';
import failedDot from '@/assets/analysis-progress/status-failed.svg';
import wave from '@/assets/analysis-progress/wave.svg';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import ReviewSteps from '@/components/layout/ReviewSteps';
import { useAnalysisProgress } from '@/hooks/useAnalysisProgress';
import {
  analysisLookupError,
  consumeAnalysisIntent,
  canOpenQuestions,
} from './analysisProgressState';
import { resumePath } from './reviewHomeState';
import { workflowMotionAllowed } from './workflowMotion';
import './analysisProgress.css';

const steps = ['03 문서 등록', '04 분석 진행', '05 검증 질문 선택'];
const runningCopy = {
  reading: ['주요 조항을 확인하고 있어요.', '첨부한 문서에서 근거 문구를 찾아요.'],
  cases: ['관련 분쟁사례를 찾고 있어요.', '보장 조건이 비슷한 사례를 살펴봐요.'],
  wording: ['오해하기 쉬운 문구를 살펴보고 있어요.', '지급 조건과 예외를 확인해요.'],
  finishing: ['분석 마무리 중', '검증 질문을 정리하고 있어요.'],
  analyzing: ['문서를 분석하고 있어요.', '분석이 끝나면 검증 질문을 확인할 수 있어요.'],
};
const mockStages = ['reading', 'reading', 'cases', 'wording', 'finishing'];
const longWaitNote = '문서 분량에 따라 분석 시간이 길어질 수 있어요.';
const timeoutNote = '서버 응답 시간이 초과됐어요. 분석 상태를 다시 확인해 주세요.';
const waitHintDelay = 7000;
const mockProgressBeforeFinishing = 80;

const advanceDelay = 2000;
const actionClass =
  'workflow-control workflow-press inline-flex h-[calc(40*var(--review-pixel))] min-w-[calc(188*var(--review-pixel))] items-center justify-center rounded-[calc(10*var(--review-pixel))] bg-[#0067ac] px-4 text-[length:calc(15*var(--review-pixel))] font-semibold text-white shadow-sm enabled:hover:bg-[#005b99] enabled:active:bg-[#004c80] disabled:opacity-50';

function getCard({ detail, write, completion, review, pending, failed, recoverable }, mock) {
  const timeoutCodes = ['ECONNABORTED', 'ETIMEDOUT'];
  const timedOut = timeoutCodes.includes(write.data?.code);
  if (pending || (review?.currentStep === 'ANALYZING' && !detail.isError)) {
    const displayStage = mock
      ? (review?.displayStage ??
        (pending ? (review?.currentStep === 'QUESTION_SELECT' ? 4 : 0) : undefined))
      : undefined;
    const message = mockStages[displayStage];
    const determinate = message != null && message !== 'finishing';
    return {
      kind: 'running',
      badge: '분석 중',
      message: message ?? 'analyzing',
      timedOut: timedOut && !pending,
      progress: determinate ? (review?.progress ?? 0) : undefined,
      startedAt: determinate ? review?.displayStartedAt : undefined,
      finishingAt: determinate ? review?.displayFinishingAt : undefined,
      action: pending || message ? undefined : 'check',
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
  if (detail.isError || write.data?.kind === 'lookup-error') {
    return {
      kind: 'check',
      badge: '상태 확인',
      title: analysisLookupError,
      description: timedOut || timeoutCodes.includes(detail.error?.code) ? timeoutNote : undefined,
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
      title: timedOut
        ? '분석 요청 시간이 초과됐어요.'
        : recoverable
          ? '분석 완료를 확인하지 못했어요.'
          : '분석을 시작할 수 있어요.',
      description: recoverable
        ? '서버에서 문서 등록 상태를 확인했어요. 첨부한 문서로 다시 시도할 수 있어요.'
        : '등록된 문서로 분석을 시작해 주세요.',
      action: recoverable ? 'retry' : 'start',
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
      action: 'check',
    };
  }
  return {
    kind: 'loading',
    badge: '상태 확인',
    title: '검수 상태를 확인하고 있어요.',
    description: '잠시만 기다려 주세요.',
  };
}

const actionLabels = {
  check: '상태 다시 확인',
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
  const activeDescription = timedOut ? timeoutNote : longWait ? longWaitNote : stageDescription;
  return (
    <>
      <ReviewProgressCopy
        activeTitle={activeTitle}
        activeDescription={activeDescription}
        titles={Object.values(runningCopy).map(([title]) => title)}
        descriptions={[
          ...Object.values(runningCopy).map(([, description]) => description),
          longWaitNote,
          timeoutNote,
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
    action,
  } = card;
  const tone =
    kind === 'complete'
      ? 'text-[#15803d]'
      : kind === 'failed'
        ? 'text-[#dc2626]'
        : 'text-[#0067ac]';
  return (
    <section
      className={
        'workflow-control analysis-motion mt-[calc(54*var(--review-pixel))] grid overflow-hidden rounded-[calc(14*var(--review-pixel))] border bg-white shadow-[0_2px_8px_rgba(23,43,77,0.08)] sm:grid-cols-[minmax(0,1fr)_31.8%] lg:min-h-[calc(265*var(--review-pixel))] ' +
        (kind === 'failed' ? 'border-[#e2e8f0]' : 'border-[#172b4d]')
      }
      aria-label="문서 분석 상태"
      data-state={kind}
      data-progress={kind === 'complete' ? progress : undefined}
    >
      <div className="flex min-w-0 flex-col gap-[calc(11*var(--review-pixel))] pt-[calc(28*var(--review-pixel))] pr-[calc(20*var(--review-pixel))] pb-[calc(24*var(--review-pixel))] pl-[calc(41*var(--review-pixel))]">
        <div
          role={kind === 'failed' || (kind === 'check' && action) ? 'alert' : 'status'}
          className="min-w-0"
        >
          <p
            className={
              'flex h-[calc(24*var(--review-pixel))] items-center gap-[calc(7*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] font-medium ' +
              tone
            }
          >
            {kind === 'complete' ? (
              <span
                aria-hidden="true"
                className="size-[calc(6*var(--review-pixel))] rounded-full bg-current"
              />
            ) : (
              <img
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
            <RunningCopy message={message} timedOut={timedOut} />
          ) : (
            <>
              <h2
                key={title}
                className="workflow-enter mt-[calc(18*var(--review-pixel))] flex min-h-[calc(44*var(--review-pixel))] items-center text-[length:calc(30*var(--review-pixel))] leading-[1.22] font-semibold break-keep text-[#004c80]"
              >
                {title}
              </h2>
              <p
                key={description}
                className="workflow-enter mt-[calc(16*var(--review-pixel))] flex min-h-[calc(24*var(--review-pixel))] items-center text-[length:calc(15*var(--review-pixel))] leading-[1.4] break-keep text-[#64748b]"
              >
                {description}
              </p>
            </>
          )}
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
            disabled={refreshing}
            className={
              actionClass +
              ' self-start ' +
              (kind === 'running' ? 'mt-0' : 'mt-[calc(15*var(--review-pixel))]')
            }
          >
            {refreshing ? '확인 중…' : actionLabels[action]}
          </button>
        )}
      </div>
      <div className="relative grid min-h-[calc(120*var(--review-pixel))] place-items-center overflow-hidden bg-[#eaf5fc]">
        <div className="relative w-full max-w-[calc(311*var(--review-pixel))]">
          <img
            src={documentIllustration}
            alt=""
            width={311}
            height={263}
            className="block h-auto w-full"
          />
          {kind === 'running' && (
            <span
              aria-hidden="true"
              className="analysis-scan pointer-events-none absolute top-[36.88%] left-[37%] h-[25.1%] w-[35%]"
            >
              <span className="block h-[calc(3*var(--review-pixel))] rounded-full bg-[#0067ac]" />
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

function AnalysisProgress({ reviewId, mock, scenario, homeScenario, intent }) {
  const navigate = useNavigate();
  const state = useAnalysisProgress(reviewId, mock, scenario);
  const { detail, completion, pending, review, start, write } = state;
  const card = getCard(state, mock);
  const homeQuery = new URLSearchParams(mock ? { mock: '1' } : {});
  if (mock && homeScenario) homeQuery.set('scenario', homeScenario);
  const homePath = '/reviews' + (mock ? '?' + homeQuery : '');
  const resultQuery = new URLSearchParams(mock ? { mock: '1' } : {});
  if (mock && scenario === 'numeric') resultQuery.set('scenario', 'numeric');
  if (mock && homeScenario) resultQuery.set('homeScenario', homeScenario);
  const resultPath = review && resumePath(review);
  const destination = resultPath ? resultPath + (mock ? '?' + resultQuery : '') : null;
  const analyzing = pending || review?.currentStep === 'ANALYZING';
  const blocker = useBlocker(
    ({ nextLocation }) =>
      analyzing &&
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
        () => navigate(destination, { replace: true, viewTransition: workflowMotionAllowed() }),
        advanceDelay,
      );
      return () => clearTimeout(timer);
    }
    if (canOpenQuestions(review) && review.currentStep !== 'QUESTION_SELECT') {
      void navigate(destination, { replace: true });
    }
  }, [card.kind, destination, mock, navigate, pending, review, scenario]);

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
    if (action === 'check') {
      write.reset();
      void detail.refetch();
    } else if (action === 'results') {
      void completion.refetch();
    } else {
      start();
    }
  }

  const busy = card.kind === 'loading' || card.kind === 'running' || analyzing;
  return (
    <ReviewWorkspaceLayout
      homePath={busy ? undefined : homePath}
      waveSrc={wave}
      headerAction={false}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[length:calc(32*var(--review-pixel))] leading-[calc(38*var(--review-pixel))] font-semibold">
            분석 진행
          </h1>
          <p className="mt-[calc(13*var(--review-pixel))] text-[length:calc(16*var(--review-pixel))] leading-[calc(19*var(--review-pixel))] text-[#64748b]">
            {mock && scenario === 'numeric'
              ? '보험약관과 상품설명서에서 지급 횟수, 면책기간, 감액률, 보장기간을 확인해요.'
              : '등록한 문서의 분석 상태를 확인하세요.'}
          </p>
        </div>
        <div className="mt-[calc(8*var(--review-pixel))]">
          <ReviewSteps steps={steps} current="04 분석 진행" />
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
    />
  );
}
