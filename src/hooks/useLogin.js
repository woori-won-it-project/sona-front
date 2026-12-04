import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clearCurrentMember } from './useCurrentMember';
import {
  createLoginSubmission,
  csrfUnavailable,
  loginCsrfQueryOptions,
  loginMutationOptions,
} from './loginMutation';

export function useLogin(onLoginSuccess, mock) {
  const mockEnabled = import.meta.env.DEV && mock;
  const [{ requestLogin, submitLogin }] = useState(() =>
    createLoginSubmission(
      import.meta.env.DEV && mock
        ? {
            authenticate: async (input) => (await import('@/api/mocks/auth')).loginMock(input),
            isOnline: () => true,
          }
        : undefined,
    ),
  );
  const [loginError, setLoginError] = useState('');
  const csrf = useQuery({ ...loginCsrfQueryOptions, enabled: !mockEnabled });
  const queryClient = useQueryClient();
  const login = useMutation(
    loginMutationOptions({
      requestLogin,
      async onLoginSuccess() {
        await clearCurrentMember(queryClient, mockEnabled);
        return onLoginSuccess?.();
      },
      setLoginError,
    }),
  );
  const csrfRejected = login.error?.code === 'INVALID_CSRF_TOKEN';
  const csrfReady = mockEnabled || (csrf.isSuccess && !csrf.isFetching && !csrfRejected);

  async function retryCsrf() {
    if (mockEnabled || login.isPending) return;
    const result = await csrf.refetch({ cancelRefetch: false });
    if (result.isSuccess) {
      login.reset();
      setLoginError('');
    }
  }

  return {
    pending: login.isPending,
    complete: login.isSuccess,
    csrfPreparing: !mockEnabled && csrf.isFetching,
    csrfError: mockEnabled
      ? ''
      : csrf.isError
        ? csrfUnavailable
        : csrfRejected
          ? login.error.message
          : '',
    loginError,
    retryCsrf,
    submitLogin: (values) => {
      if (!login.isSuccess) {
        return submitLogin(values, {
          mutateAsync: login.mutateAsync,
          setLoginError,
          canAuthenticate: csrfReady,
        });
      }
    },
    clearLoginError: () => setLoginError(''),
  };
}
