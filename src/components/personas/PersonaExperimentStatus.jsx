import { useEffect, useState } from 'react';
import { ReviewProgressBar, ReviewProgressCopy } from '@/components/progress/ReviewProgress';
import { reconnectingMessage, useReconnecting } from '@/hooks/statusPolling';
import PersonaProgressBoard from './PersonaProgressBoard';
import {
  experimentActivity,
  experimentProgress,
  hasSavedExperimentResults,
} from '@/pages/personaConfigurationState';

const recheckButton =
  'persona-status-action persona-action--secondary sona-clay mt-4 min-h-[calc(38*var(--review-pixel))] rounded-[calc(12*var(--review-pixel))] px-4 text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] font-semibold';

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
const homeNote = '검수 홈에서 검수 진행 상태를 확인해 주세요.';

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
        className="text-[length:calc(32*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(45*var(--review-pixel))] font-semibold focus:outline-none"
      >
        페르소나 실험 진행
      </h1>
      <p className="mt-[calc(4*var(--review-pixel))] text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(23*var(--review-pixel))] text-(color:--color-sub-text)">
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
  restarting = false,
  restartFailed = false,
  onRestart,
  starting,
  rerun = false,
}) {
  // 일시 오류(배포 중 서버 재시작 등)는 2분까지 실패로 보지 않는다: 마지막으로 읽은 진행 상태를 두고 다시 연결 안내만 보여 준다
  const { reconnecting, lost } = useReconnecting(experiment);
  const result = experiment.data;
  const completed = !uncertain && !lost && hasSavedExperimentResults(result);
  const failed = !uncertain && !lost && result?.status === 'FAILED';
  const disconnected = lost;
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
    description = rerun ? completedNote : '곧 분석 리포트로 이동해요.';
  } else if (uncertain) {
    label = uncertain === 'retry' ? '실험 재시도 상태 미확인' : '실험 시작 상태 미확인';
    title =
      uncertain === 'retry'
        ? '실험 재시도 여부를 확인하지 못했어요.'
        : '실험 시작 여부를 확인하지 못했어요.';
    description = onCheck ? '기존 실험 상태를 확인해 주세요.' : homeNote;
  } else if (failed) {
    label = '페르소나 실험 중단';
    title = rerun
      ? '재실험을 완료하지 못했어요. 다시 시도해 주세요.'
      : '페르소나 실험을 완료하지 못했어요.';
    description = onRetry
      ? '기존 실험 조건으로 다시 시도할 수 있어요.'
      : onRestart
        ? restartFailed
          ? '검수 상태를 확인하지 못했어요. 다시 실험하기를 다시 눌러 주세요.'
          : '다시 실험하기를 누르면 실험 전 단계로 돌아가요.'
        : onCheck
          ? '기존 실험 상태를 확인해 주세요.'
          : homeNote;
  } else if (disconnected) {
    label = '실험 상태 조회 실패';
    title = '실험 상태를 확인하지 못했어요.';
    description = onCheck ? '실험 상태를 다시 확인해 주세요.' : '잠시 후 다시 시도해 주세요.';
  } else if (activity !== 'loading') {
    label = rerun ? '재실험 진행 중' : '실험 진행 중';
    title = activity === 'responding' ? respondingTitle : copy[activity];
  }

  return (
    <section
      className={`persona-status-card mt-[calc(20*var(--review-pixel))] rounded-[calc(16*var(--review-pixel))] bg-(--color-surface) px-[calc(27*var(--review-pixel))] pt-[calc(26*var(--review-pixel))] pb-[calc(36*var(--review-pixel))] ${rerun ? 'min-h-[calc(278*var(--review-pixel))]' : ''}`}
      data-state={completed ? 'completed' : failed ? 'failed' : undefined}
      aria-busy={checking || retrying || restarting || starting}
    >
      <div role={hasError ? 'alert' : 'status'}>
        <p
          className={`workflow-control flex h-[calc(24*var(--review-pixel))] items-center gap-[calc(7*var(--review-pixel))] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] font-medium ${hasError ? 'text-[#dc2626]' : 'text-(color:--color-processing-text)'}`}
        >
          <span
            aria-hidden="true"
            className="size-[calc(6*var(--review-pixel))] rounded-full bg-current"
          />
          <span key={label} className="workflow-feedback">
            {label}
          </span>
        </p>
        <ExperimentCopy
          key={hasError ? 'error' : 'experiment'}
          copy={copy}
          title={title}
          description={description}
          waiting={!hasError && !completed}
        />
      </div>
      {reconnecting && !hasError && (
        <p
          role="status"
          data-reconnecting=""
          className="workflow-feedback mt-[calc(8*var(--review-pixel))] text-[length:calc(13*var(--review-pixel)*var(--sona-font-scale))] text-(color:--color-sub-text)"
        >
          {reconnectingMessage}
        </p>
      )}
      {showProgress && (
        <ReviewProgressBar
          value={progress}
          label={rerun ? '페르소나 재실험 진행률' : '페르소나 실험 진행률'}
          smooth={!failed}
          timeline={timeline}
        />
      )}
      {/* 기다리는 동안 누가 읽고 있는지 보여 준다 (이슈 #149). 서버가 페르소나 목록을 줄 때만 */}
      {!mock && !completed && !hasError && (
        <PersonaProgressBoard
          personaIds={result?.personaIds}
          completedPersonaIds={result?.completedPersonaIds}
        />
      )}
      {onRetry && (
        <button
          type="button"
          data-tone="primary"
          className={recheckButton + ' workflow-control workflow-press workflow-swap'}
          onClick={onRetry}
          disabled={retrying || checking}
        >
          {retrying ? '다시 시도 중…' : '다시 시도'}
        </button>
      )}
      {/* 2분 넘게 연결하지 못했거나 확정 오류: 상태를 다시 읽는다 (실험은 서버에서 계속 돈다) */}
      {disconnected && !uncertain && !onCheck && (
        <button
          type="button"
          data-tone="primary"
          className={recheckButton + ' workflow-control workflow-press workflow-swap'}
          onClick={() => void experiment.refetch()}
          disabled={experiment.isFetching}
        >
          {experiment.isFetching ? '확인 중…' : '다시 시도'}
        </button>
      )}
      {/* 실패한 실험: 검수의 지금 단계(실험 전 단계)에 맞는 화면으로 돌아가 다시 실험한다 (이슈 #210) */}
      {failed && !onRetry && onRestart && (
        <button
          type="button"
          data-tone="primary"
          className={recheckButton + ' workflow-control workflow-press workflow-swap'}
          onClick={onRestart}
          disabled={restarting || checking}
        >
          {restarting ? '이동 중…' : '다시 실험하기'}
        </button>
      )}
      {!starting &&
        !completed &&
        !onRetry &&
        !(failed && onRestart) &&
        onCheck &&
        (hasError || !mock) && (
          <button
            type="button"
            data-tone="mist"
            className={recheckButton + ' workflow-control workflow-press workflow-swap'}
            onClick={() => void onCheck()}
            disabled={checking || retrying}
          >
            {checking ? '상태 확인 중…' : '실험 상태 확인'}
          </button>
        )}
    </section>
  );
}
