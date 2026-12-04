import { describe, expect, it } from 'vitest';
import { getNumericExperimentReport } from '@/api/mocks/numericExperimentReport';
import { mockPersonaCatalog } from '@/api/mocks/personaCatalog';
import {
  approveNumericQuestion,
  settleNumericRun,
  startNumericRun,
  updateNumericReview,
} from '@/api/mocks/numericReview';
import { segmentGrid, topProblems } from '@/pages/experimentReportState';
import { isReportDownloadReady } from '@/hooks/useReportPdfDownload';
import {
  optionDistribution,
  pdfTextChunks,
  reportPdfFilename,
  reportPdfStats,
} from './reportPdfData';

describe('report PDF', () => {
  it('scales response bars against the highest count and distinguishes zero from missing', () => {
    const options = [{ count: 30 }, null, { count: 15 }, { count: 0 }, { count: null }];
    expect(optionDistribution(options).map((row) => row.shareOfMax)).toEqual([100, 50, 0, null]);
    expect(optionDistribution(null)).toEqual([]);
  });

  it('breaks long table cells and options into bounded blocks without losing text', () => {
    const text = '한글특성'.repeat(290);
    const chunks = pdfTextChunks(text, 80);
    expect(chunks.join('')).toBe(text);
    expect(Math.max(...chunks.map((chunk) => chunk.length))).toBe(80);
  });
  it('uses every row from each selected version and matches the web statistics', () => {
    const reviewId = 'test-report-pdf';
    const questionIds = [1, 2, 3, 4, 5];
    updateNumericReview(reviewId, { selection: questionIds });
    for (const questionId of questionIds) approveNumericQuestion(reviewId, questionId);
    const people = mockPersonaCatalog.slice(0, 81).map(({ personaId }) => personaId);
    startNumericRun(reviewId, 1, people, 0);
    settleNumericRun(reviewId, 1, 3200);
    updateNumericReview(reviewId, { revised: { filename: '합성-v2.pdf', questionIds } });
    startNumericRun(reviewId, 2, undefined, 4000);
    settleNumericRun(reviewId, 2, 7200);

    for (const [experimentId, criticalTotal] of [
      [1, 81],
      [2, 20],
    ]) {
      const report = getNumericExperimentReport({ experimentId, reviewId });
      const stats = reportPdfStats(report);
      expect(stats.questions).toEqual(report.questions);
      expect(stats.personas).toEqual(report.personas);
      expect(stats.top).toEqual(topProblems(report.questions, report.summary.personaCount));
      expect(stats.grid).toEqual(segmentGrid(report.personas));
      expect(stats.criticalGrid).toEqual(segmentGrid(report.personas, { metric: 'critical' }));
      expect(stats.criticalTotal).toBe(criticalTotal);
    }
  });

  it('rejects previous experiment, wrong review, failed queries and placeholder data', () => {
    const scope = {
      reviewId: '201',
      experimentId: '2',
      report: { reviewId: 201, experimentId: 2 },
      query: { isSuccess: true },
    };
    expect(isReportDownloadReady(scope)).toBe(true);
    expect(isReportDownloadReady({ ...scope, experimentId: '1' })).toBe(false);
    expect(isReportDownloadReady({ ...scope, reviewId: '202' })).toBe(false);
    expect(isReportDownloadReady({ ...scope, query: { isSuccess: false } })).toBe(false);
    expect(
      isReportDownloadReady({ ...scope, query: { ...scope.query, isPlaceholderData: true } }),
    ).toBe(false);
  });

  it('handles null lists and uses a safe Korean filename with the KST output date', () => {
    expect(reportPdfStats({ questions: null, personas: null, summary: null })).toMatchObject({
      questions: [],
      personas: [],
      top: [],
      weak: [],
      criticalTotal: null,
    });
    const printedAt = new Date('2026-12-03T16:00:00Z');
    const report = { reviewName: ' 예시:상품/검수 ', roundNumber: 2, reviewId: 201 };
    expect(reportPdfFilename(report, printedAt)).toBe(
      'SONA_분석리포트_예시_상품_검수_V2_2026-12-04.pdf',
    );
    expect(reportPdfFilename({ ...report, reviewName: null }, printedAt)).toContain(
      '_검수 201_V2_',
    );
  });
});
