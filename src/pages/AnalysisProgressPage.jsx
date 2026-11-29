import { useEffect } from 'react';
import {
  Link,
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
import homeIcon from '@/assets/document-registration/home-blue.svg';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import ReviewSteps from '@/components/layout/ReviewSteps';
import { useAnalysisProgress } from '@/hooks/useAnalysisProgress';
import {
  analysisLookupError,
  consumeAnalysisIntent,
  canOpenQuestions,
} from './analysisProgressState';
import { resumePath } from './reviewHomeState';

const steps = ['03 문서 등록', '04 분석 진행', '05 검증 질문 선택'];
const stages = [
  ['첨부한 문서를 읽고 있어요.', '파일을 열어 분석할 문서와 페이지를 확인해요.'],
  [
    '주요 조항과 근거가 되는 문장을 찾고 있어요.',
    '검증 질문의 근거가 될 원문과 페이지를 함께 찾아요.',
  ],
  ['조항과 관련된 분쟁사례를 찾고 있어요.', '문서의 보장 조건과 비슷한 쟁점을 다룬 사례를 찾아요.'],
  [
    '소비자가 오해할 수 있는 표현을 살펴보고 있어요.',
    '지급 조건이나 예외를 놓치기 쉬운 문구를 확인해요.',
  ],
  [
    '분석한 내용을 바탕으로 검증 질문을 만들고 있어요.',
    '찾아낸 쟁점을 예·아니오로 답할 수 있는 질문으로 정리해요.',
  ],
];

const advanceDelay = 2000;
const actionClass =
  'inline-flex h-[calc(40*var(--review-pixel))] min-w-[calc(188*var(--review-pixel))] items-center justify-center rounded-[calc(10*var(--review-pixel))] bg-[#0067ac] px-4 text-[length:calc(15*var(--review-pixel))] font-semibold text-white shadow-sm hover:bg-[#005b99] disabled:opacity-50';

function getCard({ detail, write, completion, review, pending, failed, recoverable }, mock) {
  if (pending || (review?.currentStep === 'ANALYZING' && !detail.isError)) {
    const displayStage = mock
      ? (review?.displayStage ??
        (pending
          ? (review?.failedStage ?? (review?.currentStep === 'QUESTION_SELECT' ? 4 : 0))
          : undefined))
      : undefined;
    const stage = stages[displayStage];
    return {
      kind: 'running',
      badge: '분석 중',
      title: stage?.[0] ?? '등록한 문서를 분석하고 있어요.',
      description: stage?.[1] ?? '분석이 끝나면 검증 질문을 확인할 수 있어요.',
      progress: stage ? (review?.progress ?? Math.min(99, (displayStage + 1) * 20)) : undefined,
      scanY: displayStage % 2 === 1 ? 163 : 97,
      action: pending || stage ? undefined : 'check',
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
      title: recoverable ? '분석 완료를 확인하지 못했어요.' : '분석을 시작할 수 있어요.',
      description: recoverable
        ? '서버에서 문서 등록 상태를 확인했어요. 첨부한 문서로 분석을 요청할 수 있어요.'
        : '등록된 문서로 분석을 시작해 주세요.',
      action: 'start',
    };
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

function AnalysisCard({ card, refreshing, onAction }) {
  const { kind, badge, title, description, progress, scanY, action } = card;
  const tone =
    kind === 'complete'
      ? 'text-[#15803d]'
      : kind === 'failed'
        ? 'text-[#dc2626]'
        : 'text-[#0067ac]';
  return (
    <section
      className={
        'mt-[calc(54*var(--review-pixel))] grid overflow-hidden rounded-[calc(14*var(--review-pixel))] border bg-white shadow-[0_2px_8px_rgba(23,43,77,0.08)] sm:grid-cols-[minmax(0,1fr)_31.8%] lg:min-h-[calc(265*var(--review-pixel))] ' +
        (kind === 'failed' ? 'border-[#e2e8f0]' : 'border-[#172b4d]')
      }
      aria-label="문서 분석 상태"
      data-state={kind}
      data-progress={progress}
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
            {badge}
          </p>
          <h2 className="mt-[calc(18*var(--review-pixel))] flex min-h-[calc(44*var(--review-pixel))] items-center text-[length:calc(30*var(--review-pixel))] leading-[1.22] font-semibold break-keep text-[#004c80]">
            {title}
          </h2>
          <p className="mt-[calc(16*var(--review-pixel))] flex min-h-[calc(24*var(--review-pixel))] items-center text-[length:calc(15*var(--review-pixel))] leading-[1.4] break-keep text-[#64748b]">
            {description}
          </p>
        </div>
        {kind === 'running' && (
          <div
            role="progressbar"
            aria-label="문서 분석 진행"
            aria-valuenow={progress}
            className="mt-[calc(8*var(--review-pixel))] h-[calc(6*var(--review-pixel))] w-full max-w-[calc(544*var(--review-pixel))] overflow-hidden rounded-full bg-[#eaf5fc] lg:mt-[calc(35*var(--review-pixel))]"
          >
            <div
              className={
                'h-full rounded-full bg-[#0067ac] ' +
                (progress == null
                  ? 'animate-pulse motion-reduce:animate-none'
                  : 'motion-safe:transition-[width]')
              }
              style={{ width: (progress ?? 20) + '%' }}
            />
          </div>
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
              className="absolute left-[37%] h-[calc(3*var(--review-pixel))] w-[35%] rounded-full bg-[#0067ac] motion-safe:transition-[top]"
              style={{ top: (scanY / 263) * 100 + '%' }}
            />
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
      const timer = setTimeout(() => navigate(destination, { replace: true }), advanceDelay);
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

  const busy = card.kind === 'loading' || analyzing;
  return (
    <ReviewWorkspaceLayout
      homePath={busy ? undefined : homePath}
      waveSrc={wave}
      headerAction={
        <Link
          to={homePath}
          className="flex h-[calc(44*var(--review-pixel))] items-center gap-[calc(6*var(--review-pixel))] text-[length:calc(13*var(--review-pixel))] text-[#0067ac]"
        >
          <img src={homeIcon} alt="" className="size-[calc(18*var(--review-pixel))]" />
          검수 홈으로 가기
        </Link>
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[length:calc(32*var(--review-pixel))] leading-[calc(38*var(--review-pixel))] font-semibold">
            분석 진행
          </h1>
          <p className="mt-[calc(13*var(--review-pixel))] text-[length:calc(16*var(--review-pixel))] leading-[calc(19*var(--review-pixel))] text-[#64748b]">
            등록한 문서의 분석 상태를 확인하세요.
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
