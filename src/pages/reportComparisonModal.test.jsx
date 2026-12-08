import { fixture, render, control } from '../../test/workflowInteractionHarness';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReportComparisonModal from '@/components/reports/ReportComparisonModal';

describe('리포트 비교 모달', () => {
  const report = { reviewId: 31, experimentId: 8, roundNumber: 1 };
  const candidate = { ...report, experimentId: 9, roundNumber: 2, status: 'COMPLETED' };
  let onClose;
  let page;

  beforeEach(() => {
    onClose = vi.fn();
    page = (
      <ReportComparisonModal
        report={report}
        search={new URLSearchParams()}
        styles={{}}
        onClose={onClose}
      />
    );
    fixture.versions = { refetch: vi.fn() };
  });

  it('재실험 리포트면 바로 앞 회차보다 기준 실험을 먼저(기본으로) 고른다', () => {
    const rerun = { reviewId: 31, experimentId: 96, roundNumber: 5 };
    const version = (experimentId, roundNumber, parentExperimentId = '92') => ({
      reviewId: 31,
      experimentId,
      roundNumber,
      parentExperimentId,
      status: 'COMPLETED',
    });
    fixture.versions.data = {
      supported: true,
      versions: [version('92', 1, null), version('93', 2), version('95', 4), version('96', 5)],
    };
    const html = render(
      <ReportComparisonModal
        report={rerun}
        search={new URLSearchParams()}
        styles={{}}
        onClose={onClose}
      />,
    );
    const order = [...html.matchAll(/<option value="(\d+)">/g)].map((m) => m[1]);
    expect(order).toEqual(['92', '95', '93']);
  });

  it('조회 및 오류 상태에서 비교를 잠그고 재시도 요청을 전달한다', () => {
    Object.assign(fixture.versions, { isPending: true, isFetching: true });
    expect(render(page)).toContain('비교 가능한 버전을 불러오고 있어요.');
    expect(control('select').disabled).toBe(true);
    Object.assign(fixture.versions, { isPending: false, isFetching: false, isError: true });
    expect(render(page)).toContain('비교 가능한 버전 목록을 불러오지 못했어요.');
    control('button', '다시 시도').onClick();
    expect(fixture.versions.refetch).toHaveBeenCalledOnce();
    control('button', '닫기').onClick();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('제출 직전 버전을 재검증하고 목록에서 사라진 버전으로 이동하지 않는다', async () => {
    const data = {
      supported: true,
      versions: [candidate, { ...candidate, experimentId: 10, reviewId: 32 }],
    };
    fixture.versions.data = data;
    fixture.versions.refetch
      .mockResolvedValueOnce({ isSuccess: true, data: { ...data, versions: [] } })
      .mockResolvedValueOnce({ isSuccess: true, data });
    const html = render(page);
    expect(html).toContain('<option value="9">V2</option>');
    expect(html).not.toContain('<option value="10">');
    const dialog = { open: true, showModal: vi.fn(), close: vi.fn() };
    const focus = vi.fn();
    vi.stubGlobal('document', { activeElement: { focus } });
    control('dialog').ref.current = dialog;
    const cleanup = fixture.effects[0]();
    expect(dialog.showModal).toHaveBeenCalledOnce();
    const values = new FormData();
    values.set('comparisonExperimentId', '9');
    vi.stubGlobal('FormData', function () {
      return values;
    });
    const event = { preventDefault: vi.fn() };
    const compare = control('form').onSubmit;
    await compare(event);
    expect(fixture.navigate).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    await compare(event);
    expect(fixture.versions.refetch).toHaveBeenLastCalledWith({ cancelRefetch: false });
    expect(fixture.navigate).toHaveBeenCalledOnce();
    expect(fixture.navigate.mock.calls[0][0]).toBe(
      '/reviews/31/experiments/compare?from=12&returnToBaseline=1&baselineExperimentId=8&targetExperimentId=9',
    );
    expect(onClose).toHaveBeenCalledOnce();
    cleanup();
    expect(dialog.close).toHaveBeenCalledOnce();
    expect(focus).toHaveBeenCalledOnce();
  });
});
