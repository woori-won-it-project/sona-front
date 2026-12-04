import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { isReportId } from '@/api/analysisReport';
import { documentRegistrationApi } from '@/api/documentRegistration';
import { documentReviewKey } from '@/pages/documentRegistrationState';

export function isReportDownloadReady({ report, query, reviewId, experimentId }) {
  return (
    query.isSuccess &&
    !query.isPlaceholderData &&
    report?.reviewId != null &&
    report?.experimentId != null &&
    String(report.reviewId) === String(reviewId) &&
    String(report.experimentId) === String(experimentId)
  );
}

export function useReportPdfDownload(context) {
  const { report, reviewId, experimentId, mock, scenario } = context;
  const detail = useQuery({
    queryKey: documentReviewKey(reviewId, mock),
    enabled: isReportId(reviewId) && isReportId(experimentId),
    queryFn: async ({ signal }) => {
      const api =
        import.meta.env.DEV && mock
          ? (await import('@/api/mocks/documentRegistration')).createMockDocumentRegistrationApi(
              scenario,
            )
          : documentRegistrationApi;
      return api.getReview({ reviewId, signal });
    },
    retry: false,
  });
  const reviewTitle =
    detail.isSuccess &&
    !detail.isPlaceholderData &&
    String(detail.data?.reviewId) === String(reviewId) &&
    typeof detail.data?.title === 'string'
      ? detail.data.title.trim()
      : '';
  const scope = JSON.stringify([reviewId, experimentId, mock, scenario]);
  const active = useRef(false);
  const [pending, setPending] = useState(false);
  const [failedScope, setFailedScope] = useState(null);
  const waitingForTitle = !reviewTitle && (detail.isPending || detail.isFetching);
  const ready = isReportDownloadReady(context) && !waitingForTitle;

  async function download() {
    if (active.current || !ready) return;
    active.current = true;
    setPending(true);
    setFailedScope(null);
    const printedAt = new Date();
    try {
      const { downloadReportPdf } = await import('@/components/reports/pdf/downloadReportPdf');
      await downloadReportPdf({ ...report, reviewTitle }, printedAt);
    } catch {
      setFailedScope(scope);
    } finally {
      active.current = false;
      setPending(false);
    }
  }

  return { download, pending, canDownload: ready && !pending, failed: failedScope === scope };
}
