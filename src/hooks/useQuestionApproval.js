import { useMemo, useRef } from 'react';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { questionApprovalApi } from '@/api/questionApproval';
import { createMockQuestionApprovalApi } from '@/api/mocks/questionApproval';
import { approvalTargets, isReferenceAnswer } from '@/pages/questionApprovalState';

const uncertain = (error) => !error?.status || error.code === 'REVIEW_PROCESSING';
const unconfirmed = () => ({ code: 'APPROVAL_RESPONSE_UNCONFIRMED' });

export function useQuestionApproval({ reviewId, mockContext, selectedId }) {
  const queryClient = useQueryClient();
  const actionLock = useRef(false);
  const { source, questionScenario, scenario } = mockContext ?? {};
  const api = useMemo(
    () =>
      source
        ? createMockQuestionApprovalApi({ source, questionScenario, scenario })
        : questionApprovalApi,
    [source, questionScenario, scenario],
  );
  const scope = [
    'question-approval',
    reviewId,
    source ? ['mock', source, questionScenario, scenario] : 'server',
  ];
  const reviewKey = [...scope, 'review'];
  const listKey = [...scope, 'list'];
  const review = useQuery({
    queryKey: reviewKey,
    queryFn: async ({ signal }) => {
      const result = await api.getReview({ reviewId, signal });
      if (result?.reviewId !== Number(reviewId)) throw unconfirmed();
      return result;
    },
    retry: false,
  });
  const step = review.data?.currentStep;
  const available = step === 'ANSWER_APPROVE' || step === 'PERSONA_SELECT';
  const list = useQuery({
    queryKey: listKey,
    queryFn: async ({ signal }) => {
      const result = await api.list({ reviewId, signal });
      if (!Array.isArray(result)) throw unconfirmed();
      return approvalTargets(result);
    },
    enabled: review.isSuccess && available,
    retry: false,
  });
  const questions = list.data ?? [];
  const selected = questions.find(({ questionId }) => questionId === selectedId) ?? questions[0];
  const questionId = selected?.questionId;
  const detailKey = [...scope, 'detail', questionId];
  const mutationKey = [...scope, 'write'];
  const pendingWrites = useIsMutating({ mutationKey, exact: true });
  async function readDetail(id, signal) {
    const result = await api.detail({ reviewId, questionId: id, signal });
    if (result?.questionId !== id || !approvalTargets([result]).length) throw unconfirmed();
    const previous = queryClient.getQueryData([...scope, 'detail', id]);
    return {
      ...result,
      aiReferenceAnswer:
        result.aiReferenceAnswer ??
        (result.status === 'SELECTED' ? result.referenceAnswer : previous?.aiReferenceAnswer),
    };
  }
  const detail = useQuery({
    queryKey: detailKey,
    queryFn: ({ signal }) => readDetail(questionId, signal),
    enabled: available && questionId != null,
    retry: false,
  });
  const mutation = useMutation({
    mutationKey,
    retry: false,
    networkMode: 'always',
    async mutationFn({ action, targetId, referenceAnswer }) {
      if (action === 'approve') {
        if (!isReferenceAnswer(referenceAnswer)) throw unconfirmed();
        const matches = (item) =>
          item?.questionId === targetId &&
          item.status === 'APPROVED' &&
          item.referenceAnswer === referenceAnswer;
        try {
          const result = await api.approve({ reviewId, questionId: targetId, referenceAnswer });
          if (!matches(result)) throw unconfirmed();
          return result;
        } catch (error) {
          if (!uncertain(error)) throw error;
          const latest = await readDetail(targetId, new AbortController().signal).catch(() => null);
          if (matches(latest)) return latest;
          throw error;
        }
      }
      const expected = action === 'back' ? 'QUESTION_SELECT' : 'PERSONA_SELECT';
      try {
        const result = await api[action]({ reviewId });
        if (result?.reviewId !== Number(reviewId) || result.currentStep !== expected)
          throw unconfirmed();
        return result;
      } catch (error) {
        if (!uncertain(error)) throw error;
        const latest = await api.getReview({ reviewId }).catch(() => null);
        if (latest?.reviewId === Number(reviewId) && latest.currentStep === expected) return latest;
        throw error;
      }
    },
    async onSuccess(result, { action, targetId }) {
      if (action === 'approve') {
        const targetKey = [...scope, 'detail', targetId];
        await Promise.all([
          queryClient.cancelQueries({ queryKey: listKey, exact: true }),
          queryClient.cancelQueries({ queryKey: targetKey, exact: true }),
        ]);
        queryClient.setQueryData(listKey, (rows) =>
          rows?.map((row) => (row.questionId === targetId ? { ...row, ...result } : row)),
        );
        queryClient.setQueryData(targetKey, (current) =>
          current ? { ...current, ...result } : current,
        );
        for (const queryKey of [
          ['persona-experiment', reviewId],
          ['question-selection', reviewId],
        ])
          void queryClient.invalidateQueries({ queryKey, refetchType: 'none' });
        return;
      }
      queryClient.setQueryData(reviewKey, (current) => ({ ...current, ...result }));
      for (const queryKey of [
        ['review-home'],
        ['question-selection', reviewId],
        ['persona-experiment', reviewId],
        ['analysis-review', source ? 'mock' : 'server', reviewId],
      ])
        void queryClient.invalidateQueries({ queryKey });
    },
  });

  async function perform(input) {
    if (actionLock.current || queryClient.isMutating({ mutationKey, exact: true })) return null;
    actionLock.current = true;
    try {
      return await mutation.mutateAsync(input);
    } finally {
      actionLock.current = false;
    }
  }

  return {
    review,
    list,
    detail,
    questions,
    selected,
    available,
    busy: mutation.isPending || pendingWrites > 0,
    perform,
  };
}
