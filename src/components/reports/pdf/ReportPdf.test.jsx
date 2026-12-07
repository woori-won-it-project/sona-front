import { Font, renderToBuffer } from '@react-pdf/renderer';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildMockExperimentReport } from '@/api/mocks/experimentReport';
import ReportPdf from './ReportPdf';

Font.register({
  family: 'SonaReportSans',
  fonts: [
    { src: resolve('public/fonts/SonaReportSans-Regular.ttf') },
    { src: resolve('public/fonts/SonaReportSans-Bold.ttf'), fontWeight: 700 },
  ],
});

const printedAt = new Date('2026-12-07T05:00:00Z');
const report = buildMockExperimentReport({ reviewId: '31', experimentId: '8' });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('분석 리포트 PDF', () => {
  it('한글 글꼴을 포함한 실제 PDF에 요약, 문항, 고객 유형, 페르소나 페이지를 생성한다', async () => {
    const data = {
      ...report,
      questions: report.questions.slice(0, 2),
      personas: report.personas.slice(0, 2),
    };
    const pdf = (await renderToBuffer(<ReportPdf report={data} printedAt={printedAt} />)).toString(
      'latin1',
    );
    expect(pdf).toMatch(/^%PDF-1\./);
    expect(pdf.match(/\/Type \/Page\b/g).length).toBeGreaterThanOrEqual(4);
    expect(pdf).toContain('/FontFile2');
    expect(pdf).toMatch(/%%EOF\s*$/);
  });

  it('브라우저 다운로드에 PDF Blob과 확장자를 전달하고 객체 URL을 해제한다', async () => {
    const { downloadReportPdf } = await import('./downloadReportPdf');
    const anchor = { click: vi.fn(), remove: vi.fn() };
    const append = vi.fn();
    vi.stubGlobal('document', { createElement: vi.fn(() => anchor), body: { append } });
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:report');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await downloadReportPdf({ ...report, questions: [], personas: [] }, printedAt);
    expect(create.mock.calls[0][0].type).toBe('application/pdf');
    expect(anchor.href).toBe('blob:report');
    expect(anchor.download).toMatch(/\.pdf$/);
    expect(append).toHaveBeenCalledExactlyOnceWith(anchor);
    expect(anchor.click).toHaveBeenCalledOnce();
    expect(anchor.remove).toHaveBeenCalledOnce();
    expect(revoke).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:report');
  });
});
