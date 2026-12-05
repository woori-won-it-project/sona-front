import { useLayoutEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { reviewHomeApi } from '@/api/reviewHome';
import { createReviewFilenameCheck, hasMatchingGuideFilename } from './reviewFilenameCheck';

export function useReviewFilenameConfirmation({
  mock,
  homeScenario,
  locationKey,
  documents: { summary, policy },
  canRegister,
  checkPendingRegistration,
  reportRegistrationFailure,
  register,
}) {
  const [phase, setPhase] = useState(null);
  const [check] = useState(() => createReviewFilenameCheck(setPhase));

  useLayoutEffect(() => {
    check.updateSelection({
      key: locationKey,
      summary,
      policy,
      canRegister,
      checkPendingRegistration,
      reportRegistrationFailure,
      register,
    });
  });
  useLayoutEffect(() => () => check.cancel(false), [check]);

  const { mutateAsync } = useMutation({
    async mutationFn({ signal, filename }) {
      // Read through the current session on every attempt, bypassing the Home query cache.
      const api =
        import.meta.env.DEV && mock
          ? (await import('@/api/mocks/reviewHome')).createMockReviewHomeApi(homeScenario)
          : reviewHomeApi;
      signal.throwIfAborted();
      return hasMatchingGuideFilename(await api.list({ signal }), filename);
    },
    gcTime: 0,
    retry: false,
    networkMode: 'always',
  });

  const active =
    phase?.attempt.key === locationKey &&
    phase.attempt.summary === summary &&
    phase.attempt.policy === policy;
  return {
    busy: active && !phase.confirming,
    confirming: active && phase.confirming && canRegister,
    start: () => check.start(mutateAsync),
    cancel: () => check.cancel(),
    confirm: check.confirm,
  };
}
