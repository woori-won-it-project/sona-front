const attempts = new Map();
const waitingStates = ['PENDING', 'QUEUED', 'RUNNING'];
const knownWriteFailures = ['AI_CALL_FAILED', 'STORAGE_UNAVAILABLE', 'UNTRUSTED_API_URL'];
const pollInterval = 2_000;
const pollLimit = 5 * 60_000;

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
      return { jobId: saved.jobId, questionId: saved.questionId ?? null };
    }
  } catch {
    // Storage can be unavailable or contain an invalid value.
  }
  return null;
}

export function storeManualAttempt(reviewId, attempt) {
  const key = storageKey(reviewId);
  const saved = attempt && { jobId: attempt.jobId, questionId: attempt.questionId };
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

function pause(signal) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    function abort() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, pollInterval);
    signal.addEventListener('abort', abort, { once: true });
  });
}

export async function resolveManualJob({ api, jobId, questionId, signal, onStatus }) {
  const deadline = Date.now() + pollLimit;
  do {
    signal.throwIfAborted();
    const job = await api.getJob({ jobId, signal });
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
  } while (Date.now() < deadline);
  throw new Error(manualJobCheckMessage);
}
