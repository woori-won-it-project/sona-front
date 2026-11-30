import { useEffect, useState } from 'react';
import { ReviewProgressBar, ReviewProgressCopy } from '@/components/progress/ReviewProgress';
import {
  experimentActivity,
  experimentProgress,
  hasSavedExperimentResults,
} from '@/pages/personaConfigurationState';
import { personaCard } from './PersonaConfiguration';

const recheckButton =
  'persona-status-action persona-action--secondary mt-4 rounded-md border border-[#dce5ef] bg-white px-4 py-2 font-semibold text-[#0067ac] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067ac] disabled:opacity-60';

const experimentCopy = {
  initial: {
    preparing: '실험을 준비하고 있어요.',
    finalizing: '실험 결과를 정리하고 있어요.',
    completed: '페르소나 실험이 완료됐어요.',
  },
  rerun: {
    preparing: '수정된 문서를 읽고 있어요.',
    finalizing: '재실험 결과를 정리하고 있어요.',
    completed: '페르소나 재실험이 완료됐어요.',
  },
};
const loadingTitle = '실험 상태를 불러오고 있어요.';
const respondingTitle = '페르소나가 질문에 응답하고 있어요.';
const steps = '문항별 응답 생성 → 기준답안 대조 → 조항별 결과 정리';
const waitNote = '문항과 페르소나 수에 따라 실험 시간이 길어질 수 있어요.';
const completedNote = '문항별 응답과 기준답안 대조가 끝났습니다. 리포트에서 결과를 확인하세요.';

function ExperimentCopy({ copy, title, description, waiting }) {
  const [longWait, setLongWait] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setLongWait(true), 7000);
    return () => clearTimeout(timer);
  }, []);

  const descriptions = [...new Set([steps, waitNote, completedNote, description])];
  const titles = [...new Set([loadingTitle, respondingTitle, ...Object.values(copy), title])];
  return (
    <ReviewProgressCopy
      activeTitle={title}
      activeDescription={waiting && longWait ? waitNote : description}
      titles={titles}
      descriptions={descriptions}
    />
  );
}

export function PersonaExperimentHeading({ headingRef }) {
  return (
    <>
      <h1
        ref={headingRef}
        tabIndex={headingRef ? -1 : undefined}
        className="text-[length:calc(32*var(--review-pixel))] leading-[calc(45*var(--review-pixel))] font-semibold focus:outline-none"
      >
        페르소나 실험 진행
      </h1>
      <p className="mt-[calc(4*var(--review-pixel))] text-[length:calc(16*var(--review-pixel))] leading-[calc(23*var(--review-pixel))] text-[#64748b]">
        선택한 페르소나별 응답을 생성하고 담당자 기준답안과 비교해요.
      </p>
    </>
  );
}

export default function PersonaExperimentStatus({
  experiment,
  mock,
  uncertain,
  checking,
  onCheck,
  retrying,
  onRetry,
  starting,
  rerun = false,
}) {
  const result = experiment.data;
  const completed = !uncertain && !experiment.isError && hasSavedExperimentResults(result);
  const failed = !uncertain && !experiment.isError && result?.status === 'FAILED';
  const disconnected = experiment.isError;
  const copy = rerun ? experimentCopy.rerun : experimentCopy.initial;
  const activity = experimentActivity(result, starting);
  const timeline = mock ? result?.progressTimeline : null;
  const progress = completed
    ? 100
    : activity === 'finalizing'
      ? null
      : timeline
        ? 0
        : experimentProgress(result);
  const hasError = uncertain || failed || disconnected;
  const showProgress = !uncertain && !disconnected && (!failed || progress !== null);
  let label = '실험 상태 확인 중';
  let title = loadingTitle;
  let description = steps;
  if (starting) {
    label = '실험 시작 중';
    title = copy.preparing;
  } else if (completed) {
    label = rerun ? '페르소나 재실험 완료' : '페르소나 실험 완료';
    title = copy.completed;
    description = completedNote;
  } else if (uncertain) {
    label = uncertain === 'retry' ? '실험 재시도 상태 미확인' : '실험 시작 상태 미확인';
    title =
      uncertain === 'retry'
        ? '실험 재시도 여부를 확인하지 못했어요.'
        : '실험 시작 여부를 확인하지 못했어요.';
    description = '기존 실험 상태를 확인해 주세요.';
  } else if (failed) {
    label = '페르소나 실험 중단';
    title = rerun
      ? '재실험을 완료하지 못했어요. 다시 시도해 주세요.'
      : '페르소나 실험을 완료하지 못했어요.';
    description = onRetry
      ? '기존 실험 조건으로 다시 시도할 수 있어요.'
      : '기존 실험 상태를 확인해 주세요.';
  } else if (disconnected) {
    label = '실험 상태 조회 실패';
    title = '실험 상태를 확인하지 못했어요.';
    description = '실험 상태를 다시 확인해 주세요.';
  } else if (activity !== 'loading') {
    label = rerun ? '재실험 진행 중' : '실험 진행 중';
    title = activity === 'responding' ? respondingTitle : copy[activity];
  }

  return (
    <section
      className={
        personaCard +
        ' persona-status-card bg-white pb-[calc(36*var(--review-pixel))] ' +
        (rerun
          ? 'mt-[calc(20*var(--review-pixel))] min-h-[calc(278*var(--review-pixel))] px-[calc(26*var(--review-pixel))] pt-[calc(26*var(--review-pixel))]'
          : 'mt-[calc(58*var(--review-pixel))] min-h-[calc(330*var(--review-pixel))] px-[calc(39*var(--review-pixel))] pt-[calc(37*var(--review-pixel))]')
      }
      aria-busy={checking || retrying || starting}
    >
      <div role={hasError ? 'alert' : 'status'}>
        <p
          className={`${rerun ? 'workflow-control ' : ''}flex h-[calc(24*var(--review-pixel))] items-center gap-[calc(7*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] font-medium ${completed ? 'text-[#15803d]' : hasError ? 'text-[#dc2626]' : 'text-[#0067ac]'}`}
        >
          <span
            aria-hidden="true"
            className="size-[calc(6*var(--review-pixel))] rounded-full bg-current"
          />
          {rerun ? (
            <span key={label} className="workflow-feedback">
              {label}
            </span>
          ) : (
            label
          )}
        </p>
        <ExperimentCopy
          key={hasError ? 'error' : 'experiment'}
          copy={copy}
          title={title}
          description={description}
          waiting={!hasError && !completed}
        />
      </div>
      {showProgress && (
        <ReviewProgressBar
          value={progress}
          label={rerun ? '페르소나 재실험 진행률' : '페르소나 실험 진행률'}
          smooth={!failed}
          timeline={timeline}
        />
      )}
      {onRetry && (
        <button
          type="button"
          className={
            recheckButton +
            (rerun
              ? ' workflow-control workflow-press workflow-swap'
              : ' persona-content-fade persona-action')
          }
          onClick={onRetry}
          disabled={retrying || checking}
        >
          {retrying ? '다시 시도 중…' : '다시 시도'}
        </button>
      )}
      {!starting && !completed && !onRetry && onCheck && (hasError || !mock) && (
        <button
          type="button"
          className={
            recheckButton +
            (rerun
              ? ' workflow-control workflow-press workflow-swap'
              : ' persona-content-fade persona-action')
          }
          onClick={() => void onCheck()}
          disabled={checking || retrying}
        >
          {checking ? '상태 확인 중…' : '실험 상태 확인'}
        </button>
      )}
    </section>
  );
}
