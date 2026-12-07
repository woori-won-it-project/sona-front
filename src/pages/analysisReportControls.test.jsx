import { fixture, render, control } from '../../test/workflowInteractionHarness';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AnalysisReportPage from './AnalysisReportPage';
import { buildMockExperimentReport } from '@/api/mocks/experimentReport';

describe('리포트 조작', () => {
  const page = <AnalysisReportPage />;
  beforeEach(() => {
    fixture.versions = {};
    fixture.report = { data: buildMockExperimentReport({ reviewId: 31, experimentId: 8 }) };
    fixture.pdf = { canDownload: true, download: vi.fn() };
  });

  it('PDF 생성이 실패했을 때 같은 리포트를 다시 다운로드하고 읽기 도움말을 닫는다', () => {
    fixture.pdf.failed = true;
    expect(render(page)).toContain('PDF를 만들지 못했어요.');
    control('button', '다시 시도').onClick();
    expect(fixture.pdf.download).toHaveBeenCalledOnce();
    const help = fixture.host.find(
      ({ tag, 'aria-describedby': description }) =>
        tag === 'button' && description === 'report-guide-tooltip',
    );
    expect(help).toBeDefined();
    help.onClick();
    expect(render(page)).toContain('report-howto-title');
    expect(render(page)).toContain('치명적 오답');
    const event = { preventDefault: vi.fn() };
    control('dialog').onCancel(event);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(render(page)).not.toContain('report-howto-title');
  });

  it('완료된 버전만 선택할 수 있고 버전 전환 시 같은 검수의 리포트로 이동한다', () => {
    fixture.versions.data = {
      versions: [
        { reviewId: 31, experimentId: 8, status: 'COMPLETED', roundNumber: 1 },
        { reviewId: 31, experimentId: 9, status: 'COMPLETED', roundNumber: 2 },
        { reviewId: 31, experimentId: 10, status: 'RUNNING', roundNumber: 3 },
      ],
    };
    const html = render(page);
    expect(html).toContain('<option value="9">V2 수정</option>');
    expect(html).not.toContain('<option value="10">');
    control('select').onChange({ target: { value: '9' } });
    expect(fixture.navigate).toHaveBeenCalledWith('/reviews/31/experiments/9/report');
  });

  it.each([
    ['NOT_FOUND', '해당 검수에 속한 분석 리포트를 찾을 수 없어요.'],
    ['REPORT_DATA_MISMATCH', '리포트 데이터 형식이 맞지 않아 표시할 수 없어요.'],
  ])('리포트 오류 %s에 해당하는 메시지와 조회 재시도를 제공한다', (code, message) => {
    fixture.report = { isError: true, error: { code }, refetch: vi.fn() };
    expect(render(page)).toContain(message);
    control('button', '다시 시도').onClick();
    expect(fixture.report.refetch).toHaveBeenCalledWith({ cancelRefetch: false });
  });
});
