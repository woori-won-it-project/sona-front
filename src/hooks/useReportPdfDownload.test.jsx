import { QueryClient, useQuery } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { documentRegistrationApi } from '@/api/documentRegistration';
import { downloadReportPdf } from '@/components/reports/pdf/downloadReportPdf';
import { reportPdfFilename, reportPdfTitle } from '@/components/reports/pdf/reportPdfData';
import { documentReviewKey } from '@/pages/documentRegistrationState';
import { useReportPdfDownload } from './useReportPdfDownload';

vi.mock('@tanstack/react-query', async (original) => ({
  ...(await original()),
  useQuery: vi.fn(),
}));
vi.mock('@/api/documentRegistration', () => ({
  documentRegistrationApi: { getReview: vi.fn() },
}));
vi.mock('@/components/reports/pdf/downloadReportPdf', () => ({ downloadReportPdf: vi.fn() }));

const savedTitle = '합성 한글 검수명';
const date = new Date('2026-12-03T16:00:00Z');

function renderDownload(detail, { reviewId = '201', version = 1, mock = false } = {}) {
  useQuery.mockReturnValue(detail);
  let download;
  function Harness() {
    download = useReportPdfDownload({
      reviewId,
      experimentId: String(version),
      report: { reviewId: Number(reviewId), experimentId: version, roundNumber: version },
      query: { isSuccess: true },
      mock,
    });
    return null;
  }
  renderToStaticMarkup(<Harness />);
  return { ...download, options: useQuery.mock.lastCall[0] };
}

describe('report PDF review title', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shares the detail query across versions and uses its title in the same PDF model', async () => {
    const detail = { isSuccess: true, data: { reviewId: 201, title: ` ${savedTitle} ` } };
    const client = new QueryClient();
    documentRegistrationApi.getReview.mockResolvedValue(detail.data);
    for (const version of [1, 2]) {
      const pdf = renderDownload(detail, { version });
      expect(pdf.options.queryKey).toEqual(documentReviewKey(201, false));
      await client.fetchQuery({ ...pdf.options, staleTime: Infinity });
      expect(pdf.canDownload).toBe(true);
      await pdf.download();
      const [model] = downloadReportPdf.mock.lastCall;
      expect(reportPdfTitle({ ...model, productName: '다른 상품명' })).toBe(savedTitle);
      expect(reportPdfFilename(model, date)).toBe(
        `SONA_분석리포트_${savedTitle}_V${version}_2026-12-04.pdf`,
      );
    }
    expect(documentRegistrationApi.getReview).toHaveBeenCalledTimes(1);
    expect(documentRegistrationApi.getReview).toHaveBeenCalledWith({
      reviewId: '201',
      signal: expect.any(AbortSignal),
    });
    expect(renderDownload(detail, { mock: true }).options.queryKey).toEqual(
      documentReviewKey(201, true),
    );
    client.clear();
  });

  it('blocks download while the report is ready and the new review detail is loading', async () => {
    const pdf = renderDownload(
      {
        isSuccess: true,
        isPlaceholderData: true,
        isFetching: true,
        data: { reviewId: 201, title: savedTitle },
      },
      { reviewId: '202' },
    );
    expect(pdf.options.queryKey).toEqual(documentReviewKey(202, false));
    expect(pdf.canDownload).toBe(false);
    await pdf.download();
    expect(renderDownload({ isPending: true }).canDownload).toBe(false);
    expect(downloadReportPdf).not.toHaveBeenCalled();
  });

  it.each([
    {
      isSuccess: true,
      data: { reviewId: 202, title: '  ', documents: [{ filename: '문서.pdf' }] },
    },
    { isError: true, data: { reviewId: 202, title: savedTitle } },
    { isSuccess: true, data: { reviewId: 201, title: savedTitle } },
  ])('falls back safely when the current title is unusable (%j)', async (detail) => {
    const pdf = renderDownload(detail, { reviewId: '202' });
    expect(pdf.canDownload).toBe(true);
    await pdf.download();
    const [model] = downloadReportPdf.mock.lastCall;
    expect(reportPdfTitle(model)).toBe('검수 202');
    expect(reportPdfFilename(model, date)).toContain('_검수 202_V1_');
  });
});
