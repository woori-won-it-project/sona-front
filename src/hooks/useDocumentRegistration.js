import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { documentRegistrationApi } from '@/api/documentRegistration';
import {
  checkPendingRegistration,
  createRegistrationSubmission,
  documentReviewKey,
  hasRequiredDocuments,
  registrationFailure,
  reviewDocuments,
  validateDocumentFiles,
} from '@/pages/documentRegistrationState';

export function useDocumentRegistration({ reviewId, mock, scenario, fromQuestionSelection }) {
  const queryClient = useQueryClient();
  const mockApi = useRef(null);
  const [files, setFiles] = useState({});
  const [fileErrors, setFileErrors] = useState({});
  const [progress, setProgress] = useState(null);
  const [failure, setFailure] = useState(null);
  const scope = mock ? ['mock', scenario] : 'server';
  const [submission] = useState(() => createRegistrationSubmission(scope));

  useEffect(() => () => submission.abort(), [submission]);

  async function getApi() {
    if (import.meta.env.DEV && mock) {
      mockApi.current ??= import('@/api/mocks/documentRegistration').then(
        ({ createMockDocumentRegistrationApi }) => createMockDocumentRegistrationApi(scenario),
      );
      return mockApi.current;
    }
    return documentRegistrationApi;
  }

  const detail = useQuery({
    queryKey: documentReviewKey(reviewId, mock),
    enabled: Boolean(reviewId),
    queryFn: async ({ signal }) => (await getApi()).getReview({ reviewId, signal }),
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: async (request) => {
      const api = await getApi();
      request.signal.throwIfAborted();
      return api.createReview(request);
    },
    gcTime: 0,
    retry: false,
    networkMode: 'always',
  });

  const savedDocuments = reviewDocuments(detail.data);
  const canEditSaved =
    fromQuestionSelection &&
    detail.isSuccess &&
    (mock || detail.data?.currentStep === 'QUESTION_SELECT');
  const locked = mutation.isSuccess || Boolean(reviewId && !canEditSaved);
  const hasSavedChanges = Boolean(reviewId && Object.keys(files).length);

  function attach(kind, selected) {
    if (!selected.length || locked || submission.isPending()) return;
    const error = validateDocumentFiles(selected, files[kind], kind);
    setFileErrors((current) => ({ ...current, [kind]: error }));
    if (error) {
      if (!reviewId && error !== 'duplicate') {
        setFiles((current) => {
          const next = { ...current };
          delete next[kind];
          return next;
        });
      }
      return;
    }
    setFiles((current) => ({ ...current, [kind]: selected[0] }));
    setFailure(null);
  }

  function remove(kind) {
    if (locked || submission.isPending()) return;
    setFiles((current) => {
      const next = { ...current };
      if (savedDocuments[kind]) next[kind] = undefined;
      else delete next[kind];
      return next;
    });
    setFileErrors((current) => ({ ...current, [kind]: null }));
    setFailure(null);
  }

  function reportRegistrationFailure(error) {
    if (error?.code !== 'ERR_CANCELED' && error?.name !== 'AbortError') {
      setFailure(registrationFailure(error));
    }
  }

  async function register() {
    if (
      reviewId ||
      locked ||
      failure?.uncertain ||
      submission.isPending() ||
      !hasRequiredDocuments(files)
    )
      return null;
    setProgress(null);
    setFailure(null);
    try {
      const review = await submission.submit({
        files,
        createReview: mutation.mutateAsync,
        onProgress: setProgress,
      });
      if (review) {
        queryClient.setQueryData(documentReviewKey(review.reviewId, mock), review);
        setFiles({});
      }
      return review;
    } catch (error) {
      reportRegistrationFailure(error);
      return null;
    }
  }

  return {
    detail,
    documents: { ...savedDocuments, ...files },
    isSavedDocument: (kind) => Boolean(savedDocuments[kind] && !Object.hasOwn(files, kind)),
    hasSavedChanges,
    errors: fileErrors,
    failure,
    uploading: mutation.isPending,
    progress,
    locked,
    canRegister:
      !reviewId &&
      !locked &&
      !failure?.uncertain &&
      !mutation.isPending &&
      hasRequiredDocuments(files),
    hasPendingWork: submission.isPending,
    checkPendingRegistration: () => checkPendingRegistration(scope, files),
    reportRegistrationFailure,
    attach,
    remove,
    register,
  };
}
