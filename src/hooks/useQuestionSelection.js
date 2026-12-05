import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { questionSelectionApi } from '@/api/questionSelection';
import {
  isUncertainManualWrite,
  manualJobCheckMessage,
  manualWriteUnknownMessage,
  readManualAttempt,
  resolveManualJob,
  storeManualAttempt,
} from './manualQuestionJobs';
import { analysisReviewKey } from './useAnalysisProgress';
import {
  validateQuestion,
  validationErrors,
  validationWarningKey,
} from '@/utils/questionValidation';
import {
  canManageQuestion,
  confirmQuestionSelection,
  getSelectedQuestions,
  maxSelectedQuestions,
  selectAllQuestions,
  selectionAttempt,
  storedQuestionIds,
  toEvidence,
  toQuestion,
  toggleQuestionSelection,
  verifyQuestionSelection,
} from '@/pages/questionSelectionState';
import { manualQuestionFailureMessage } from '@/utils/manualQuestionFailure';

// 서버가 질문 내용 때문에 거절한 경우: 화면에 서버 문구(사유별 안내)를 그대로 띄운다
const serverQuestionIssues = [
  'QUESTION_VALIDATION_FAILED',
  'QUESTION_VALIDATION_WARNING',
  'QUESTION_VALIDATION_CONTEXT_UNAVAILABLE',
  'QUESTION_VALIDATION_CONFLICT',
  'QUESTION_CORRECTION_CONFIRMATION_REQUIRED',
  'AI_CALL_FAILED',
  'STORAGE_UNAVAILABLE',
];

export function useQuestionSelection({ reviewId, mock, scenario, evidenceId }) {
  const queryClient = useQueryClient();
  const scope = ['question-selection', reviewId, mock ? ['mock', scenario] : 'server'];
  const listKey = [...scope, 'list'];
  const mockApi = useRef(null);
  const activeRequest = useRef(null);
  const [localIds, setLocalIds] = useState(null);
  const attemptScope = mock ? ['mock', scenario] : 'server';
  const [confirmation, setConfirmation] = useState(() =>
    selectionAttempt(attemptScope, reviewId).isPending() ? { status: 'unconfirmed' } : null,
  );
  const [removeFailed, setRemoveFailed] = useState(false);
  const [pendingManual, setPendingManual] = useState(() =>
    mock ? null : readManualAttempt(reviewId),
  );
  const [manualFeedback, setManualFeedback] = useState('');
  // 직접 작성 질문 작업 상태 (PENDING/QUEUED/RUNNING). 처리 중 팝업 안내에 쓴다
  const [manualStatus, setManualStatus] = useState(null);
  const restoredAttempt = useRef(pendingManual);
  // 이미 이어서 확인한 작업. 같은 작업을 두 번 복원하지 않는다
  const restoredJobId = useRef(pendingManual?.jobId ?? null);
  // 검수 상세의 진행 중 직접 작성 작업 (sona-server activeManualQuestionJob). 05 화면 가드가 들어올 때 새로 읽은 상세를 쓴다
  // (여기서 같은 조회를 또 구독하면 가드가 다시 읽는 동안 화면을 내렸다 올리므로 캐시만 읽는다)
  const [serverJob] = useState(() =>
    mock
      ? null
      : (queryClient.getQueryData(analysisReviewKey(reviewId, false))?.activeManualQuestionJob ??
        null),
  );

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function getApi() {
    if (import.meta.env.DEV && mock) {
      mockApi.current ??= import('@/api/mocks/questionSelection').then(
        ({ createMockQuestionSelectionApi }) => createMockQuestionSelectionApi(scenario),
      );
      return mockApi.current;
    }
    return questionSelectionApi;
  }

  const list = useQuery({
    queryKey: listKey,
    queryFn: async ({ signal }) => {
      const api = await getApi();
      if (api.prepareSelection && (await api.prepareSelection({ reviewId, signal }))) {
        signal.throwIfAborted();
        selectionAttempt(attemptScope, reviewId).clear();
        setConfirmation(null);
      }
      return (await api.list({ reviewId, signal })).map(toQuestion);
    },
    refetchOnMount: 'always',
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    networkMode: 'always',
    retry: false,
  });
  const evidence = useQuery({
    queryKey: [...scope, 'evidence', evidenceId],
    queryFn: async ({ signal }) =>
      toEvidence(await (await getApi()).evidence({ reviewId, questionId: evidenceId, signal })),
    enabled: evidenceId !== null,
    networkMode: 'always',
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: async ({ operation, signal, ...values }) => {
      const api = await getApi();
      signal.throwIfAborted();
      const request = { api, reviewId, signal, scope: attemptScope, ...values };
      if (operation === 'confirm') return confirmQuestionSelection(request);
      if (operation === 'verify') return verifyQuestionSelection(request);
      if (operation === 'manualResult') return resolveManualJob(request);
      return api[operation](request);
    },
    networkMode: 'always',
    gcTime: 0,
    retry: false,
  });

  const ready = list.isSuccess && list.isFetchedAfterMount;
  const questions = list.isFetchedAfterMount ? (list.data ?? []) : [];
  const selected = getSelectedQuestions(questions, localIds ?? storedQuestionIds(questions));
  const selectedIds = selected.map(({ id }) => id);
  const locked = ['saved', 'unconfirmed'].includes(confirmation?.status);
  const busy = mutation.isPending || Boolean(pendingManual);
  const canConfirm = !busy && (locked || (ready && selectedIds.length > 0));

  async function execute(operation, values = {}) {
    if (activeRequest.current) return { aborted: true };
    const controller = new AbortController();
    activeRequest.current = controller;
    try {
      const data = await mutation.mutateAsync({ operation, signal: controller.signal, ...values });
      return controller.signal.aborted ? { aborted: true } : { data };
    } catch (error) {
      return controller.signal.aborted ? { aborted: true } : { error };
    } finally {
      activeRequest.current = null;
    }
  }

  function toggle(id) {
    if (
      activeRequest.current ||
      pendingManual ||
      locked ||
      !questions.some((question) => question.id === id)
    )
      return true;
    const next = toggleQuestionSelection(selectedIds, id);
    if (next === selectedIds) return false;
    setLocalIds(next);
    return true;
  }

  function selectAll() {
    if (activeRequest.current || pendingManual || locked || !ready) return true;
    const next = selectAllQuestions(questions, selectedIds);
    if (!next) return false;
    setLocalIds(next);
    return true;
  }

  async function submitCustom(text, questionId, { confirmedWarning, acceptAdvisory } = {}) {
    if (activeRequest.current || pendingManual || locked || !ready) return { status: 'ignored' };
    const editing = questionId != null;
    if (editing && !canManageQuestion(questions.find(({ id }) => id === questionId))) {
      return { status: 'invalid', reason: 'status' };
    }
    if (!editing && selectedIds.length >= maxSelectedQuestions) return { status: 'limit' };
    const validation = validateQuestion(text, questions, questionId);
    if (validation.status === 'BLOCK') {
      return { status: 'invalid', reason: validation.reason, match: validation.match };
    }
    if (validation.status === 'WARNING' && validationWarningKey(validation) !== confirmedWarning) {
      return { status: 'warning', reason: validation.reason, match: validation.match };
    }

    const questionText = text.trim();
    const attempt = { jobId: null, questionId: questionId ?? null, text: questionText };
    setManualFeedback('');
    setManualStatus(null);
    if (!mock) saveAttempt(attempt);
    const { data, error, aborted } = await execute(editing ? 'update' : 'create', {
      questionId,
      questionText,
      onStatus: setManualStatus,
      ...(import.meta.env.DEV && mock ? { acceptAdvisory } : {}),
    });
    if (aborted) return { status: 'ignored' };
    if (!mock && typeof data?.jobId === 'string' && data.jobId) {
      const accepted = { ...attempt, jobId: data.jobId };
      restoredJobId.current = data.jobId;
      saveAttempt(accepted);
      return checkManualJob(accepted);
    }
    if (!mock) {
      if ((!data || !data.questionId) && isUncertainManualWrite(error)) {
        void list.refetch();
        return { status: 'check', message: manualWriteUnknownMessage };
      }
      saveAttempt(null);
    }
    if (error || !data?.questionId) return manualError(error);

    // A synchronous POST may return only the ID of the new draft.
    applyManualQuestion(
      editing ? data : { sourceType: 'MANUAL', questionText, status: 'DRAFT', ...data },
      questionId,
    );
    return { status: 'success' };
  }

  function manualError(error, jobFailed = false) {
    const mockIssue =
      import.meta.env.DEV && mock && error?.code === 'INVALID_INPUT'
        ? error.mockQuestionIssue
        : undefined;
    if (mockIssue?.reason === 'spellingAdvisory') {
      return { status: 'advisory', reason: mockIssue.reason };
    }
    const reason =
      error?.code === 'INVALID_INPUT'
        ? (mockIssue?.reason ?? 'input')
        : error?.code === 'INVALID_QUESTION_STATUS'
          ? 'status'
          : 'request';
    const serverMessage =
      jobFailed || serverQuestionIssues.includes(error?.code)
        ? (manualQuestionFailureMessage(error) ?? error?.message)
        : undefined;
    return { status: 'invalid', reason, message: mockIssue?.message ?? serverMessage };
  }

  function saveAttempt(attempt) {
    storeManualAttempt(reviewId, attempt);
    setPendingManual(attempt);
  }

  function applyManualQuestion(data, questionId) {
    const question = toQuestion(data);
    queryClient.setQueryData(listKey, (current = []) =>
      current.some((item) => item.id === question.id)
        ? current.map((item) => (item.id === question.id ? question : item))
        : [...current, question],
    );
    const nextIds =
      questionId == null && selectedIds.length < maxSelectedQuestions
        ? [...new Set([...selectedIds, question.id])]
        : selectedIds;
    setLocalIds(nextIds);
    if (questionId != null) {
      void queryClient.invalidateQueries({ queryKey: [...scope, 'evidence', questionId] });
    }
  }

  async function checkManualJob(attempt = pendingManual) {
    if (!attempt || activeRequest.current) return { status: 'ignored' };
    if (!attempt.jobId) {
      const { data, aborted } = await execute('list');
      if (aborted) return { status: 'ignored' };
      if (!Array.isArray(data)) return { status: 'check', message: manualWriteUnknownMessage };
      queryClient.setQueryData(listKey, () => data.map(toQuestion));
      saveAttempt(null);
      return { status: 'unconfirmed', message: manualWriteUnknownMessage };
    }

    const { data, aborted } = await execute('manualResult', {
      ...attempt,
      onStatus: setManualStatus,
    });
    if (aborted) return { status: 'ignored' };
    if (!data) return { status: 'check', message: manualJobCheckMessage };
    if (data.missing) {
      // 작업이 없어졌다(404): 결과를 알 수 없으니 목록을 새로 읽고 확인을 안내한다
      saveAttempt(null);
      void list.refetch();
      return { status: 'unconfirmed', message: manualWriteUnknownMessage };
    }
    if (data.failure) {
      saveAttempt(null);
      return manualError(data.failure, true);
    }
    applyManualQuestion(data.question, attempt.questionId);
    saveAttempt(null);
    // 다른 탭·이전 방문에서 접수한 작업이면 그 사이 바뀐 목록도 함께 새로 읽는다
    if (attempt.restored) void list.refetch();
    return { status: 'success' };
  }

  async function resumeManualJob(attempt) {
    const result = await checkManualJob(attempt);
    if (result.status === 'ignored') return;
    setManualFeedback(
      result.status === 'success' ? '' : (result.message ?? validationErrors[result.reason]),
    );
  }

  const restoreManualJob = useEffectEvent((attempt) => {
    void resumeManualJob(attempt);
  });
  useEffect(() => {
    if (!ready || !restoredAttempt.current) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const attempt = restoredAttempt.current;
      restoredAttempt.current = null;
      restoreManualJob({ ...attempt, restored: true });
    });
    return () => {
      cancelled = true;
    };
  }, [ready]);

  // 같은 탭의 기록이 없어도(새 탭·다른 브라우저) 서버에 진행 중인 작업이 있으면 이어서 확인한다
  const restoreServerJob = useEffectEvent((job) => {
    if (pendingManual || activeRequest.current || restoredJobId.current === job.jobId) return;
    restoredJobId.current = job.jobId;
    const attempt = {
      jobId: job.jobId,
      questionId: job.questionId ?? null,
      text: typeof job.questionText === 'string' && job.questionText ? job.questionText : null,
    };
    saveAttempt(attempt);
    void resumeManualJob({ ...attempt, restored: true });
  });
  const serverJobId = typeof serverJob?.jobId === 'string' ? serverJob.jobId : null;
  useEffect(() => {
    if (!ready || !serverJobId || pendingManual) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) restoreServerJob(serverJob);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, serverJobId, pendingManual, serverJob]);

  async function remove(id) {
    if (
      activeRequest.current ||
      pendingManual ||
      locked ||
      !canManageQuestion(questions.find((item) => item.id === id))
    )
      return;
    setRemoveFailed(false);
    const { error, aborted } = await execute('remove', { questionId: id });
    if (aborted) return;
    if (error) {
      setRemoveFailed(true);
      return;
    }
    queryClient.setQueryData(listKey, (current) => current.filter((item) => item.id !== id));
    setLocalIds(selectedIds.filter((selectedId) => selectedId !== id));
  }

  async function confirm() {
    if (activeRequest.current || !canConfirm) return null;
    if (confirmation?.status === 'saved') return confirmation;
    const verifying = confirmation?.status === 'unconfirmed';
    const { data, aborted } = await execute(verifying ? 'verify' : 'confirm', {
      questionIds: selectedIds,
    });
    if (aborted) return null;
    setConfirmation(data ?? { status: 'unconfirmed' });
    if (data?.status !== 'saved') return null;
    void queryClient.invalidateQueries({ queryKey: listKey, refetchType: 'none' });
    return data;
  }

  const operation = mutation.variables?.operation;
  return {
    list,
    questions,
    selected,
    evidence,
    ready,
    locked,
    confirmation,
    removeFailed,
    busy,
    canConfirm,
    validating:
      mutation.isPending && ['create', 'update', 'manualResult', 'list'].includes(operation),
    pendingManual,
    manualStatus,
    manualFeedback,
    checkManualJob,
    resumeManualJob,
    saving: mutation.isPending && operation === 'confirm',
    verifying: mutation.isPending && operation === 'verify',
    toggle,
    selectAll,
    submitCustom,
    confirm,
    remove,
  };
}
