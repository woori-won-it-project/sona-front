import { useRef, useState } from 'react';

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
  const scope = JSON.stringify([reviewId, experimentId, mock, scenario]);
  const active = useRef(false);
  const [pending, setPending] = useState(false);
  const [failedScope, setFailedScope] = useState(null);
  const ready = isReportDownloadReady(context);

  async function download() {
    if (active.current || !ready) return;
    active.current = true;
    setPending(true);
    setFailedScope(null);
    const printedAt = new Date();
    try {
      const { downloadReportPdf } = await import('@/components/reports/pdf/downloadReportPdf');
      await downloadReportPdf(report, printedAt);
    } catch {
      setFailedScope(scope);
    } finally {
      active.current = false;
      setPending(false);
    }
  }

  return { download, pending, canDownload: ready && !pending, failed: failedScope === scope };
}
