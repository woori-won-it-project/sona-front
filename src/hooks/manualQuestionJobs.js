import { RECONNECT_LIMIT_MS, isTransientError, reconnectDelay } from './statusPolling';
import { onResume } from './useResumeRefetch';

const attempts = new Map();
const waitingStates = ['PENDING', 'QUEUED', 'RUNNING'];
const knownWriteFailures = ['AI_CALL_FAILED', 'STORAGE_UNAVAILABLE', 'UNTRUSTED_API_URL'];
const pollInterval = 2_000;

export const manualJobCheckMessage =
  '질문 처리 상태를 확인하지 못했어요. 상태를 다시 확인해 주세요.';
export const manualWriteUnknownMessage =
  '저장 결과를 확인하지 못했어요. 다시 작성하기 전에 질문 목록에서 저장 여부를 확인해 주세요.';

const storageKey = (reviewId) => 'sona:manual-question:' + reviewId;

export function readManualAttempt(reviewId) {
  const key = storageKey(reviewId);
  if (attempts.has(key)) return attempts.get(key);
  try {
    const saved = JSON.parse(globalThis.sessionStorage?.getItem(key) ?? 'null');
    if (saved && (saved.jobId === null || typeof saved.jobId === 'string')) {
      return {
        jobId: saved.jobId,
        questionId: saved.questionId ?? null,
        text: typeof saved.text === 'string' ? saved.text : null,
      };
    }
  } catch {
    // Storage can be unavailable or contain an invalid value.
  }
  return null;
}

export function storeManualAttempt(reviewId, attempt) {
  const key = storageKey(reviewId);
  const saved = attempt && {
    jobId: attempt.jobId,
    questionId: attempt.questionId,
    // 새로고침 뒤 처리 중 팝업에 다시 보여 줄 작성 내용 (같은 탭에서만 남는다)
    text: attempt.text ?? null,
  };
  if (saved) attempts.set(key, saved);
  else attempts.delete(key);
  try {
    if (saved) globalThis.sessionStorage?.setItem(key, JSON.stringify(saved));
    else globalThis.sessionStorage?.removeItem(key);
  } catch {
    // The in-memory state protects navigation within this session.
  }
}

export function isUncertainManualWrite(error) {
  if (knownWriteFailures.includes(error?.code)) return false;
  return !error?.status || error.status === 408 || error.status >= 500;
}

/** 작업 상태 조회가 일시 오류일 때 onStatus 로 알리는 값 (처리 중 팝업이 다시 연결 안내를 보여 준다) */
export const RECONNECTING_JOB_STATUS = 'RECONNECTING';

/** 다음 확인까지 기다린다. 잠금·절전에서 돌아오거나 네트워크가 다시 연결되면 바로 깨운다 */
function pause(signal, delay = pollInterval) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    let stopResume = () => {};
    function finish() {
      clearTimeout(timer);
      stopResume();
      signal.removeEventListener('abort', abort);
    }
    function abort() {
      finish();
      reject(signal.reason);
    }
    const timer = setTimeout(() => {
      finish();
      resolve();
    }, delay);
    stopResume = onResume(() => {
      finish();
      resolve();
    });
    signal.addEventListener('abort', abort, { once: true });
  });
}

/**
 * 직접 작성 질문 작업을 끝날 때까지 확인한다. 서버가 PENDING·QUEUED·RUNNING 이라고 하는 동안은 시간 한도 없이 확인하고,
 * 완료·실패이거나 작업이 없어졌을 때(404)만 멈춘다.
 * 응답을 못 받는 동안(연결 끊김·5xx·시간 초과)은 07·11 실험 진행 화면과 같은 기준으로 3초 → 6초 → 10초 간격으로 다시 확인하고,
 * 2분 넘게 이어질 때만 오류로 끝낸다 (statusPolling). 작업은 서버에 그대로 있어 상태 확인으로 이어 볼 수 있다.
 */
export async function resolveManualJob({ api, jobId, questionId, signal, onStatus }) {
  let outageSince = null;
  let failures = 0;
  for (;;) {
    signal.throwIfAborted();
    let job;
    try {
      job = await api.getJob({ jobId, signal });
    } catch (error) {
      if (signal.aborted) throw error;
      if (error?.status === 404) return { missing: true };
      if (!isTransientError(error)) throw error;
      outageSince ??= Date.now();
      failures += 1;
      if (Date.now() - outageSince >= RECONNECT_LIMIT_MS) throw error;
      onStatus?.(RECONNECTING_JOB_STATUS);
      await pause(signal, reconnectDelay(failures));
      continue;
    }
    outageSince = null;
    failures = 0;
    if (job?.jobId !== jobId) throw new Error(manualJobCheckMessage);
    if (waitingStates.includes(job.status)) onStatus?.(job.status);
    if (job.status === 'FAILED') return { failure: job.failure ?? {} };
    if (job.status === 'SUCCEEDED') {
      if (!job.questionId || (questionId != null && questionId !== job.questionId)) {
        throw new Error(manualJobCheckMessage);
      }
      const question = await api.evidence({ questionId: job.questionId, signal });
      if (question?.questionId !== job.questionId || typeof question.questionText !== 'string') {
        throw new Error(manualJobCheckMessage);
      }
      return { question };
    }
    if (!waitingStates.includes(job.status)) throw new Error(manualJobCheckMessage);
    await pause(signal);
  }
}
