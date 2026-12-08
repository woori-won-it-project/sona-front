import { state, render, button, uploaded, completed } from '../../test/workflowPageHarness';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReviewHomePage from './ReviewHomePage';

const rerunDetail = {
  ...completed,
  currentStep: 'EXPERIMENT',
  activeExperiment: {
    experimentId: 12,
    experimentType: 'RERUN',
    parentExperimentId: 11,
    roundNumber: 2,
    status: 'RUNNING',
    documentId: 7,
    documentVersion: 2,
  },
};

describe('검수 홈', () => {
  beforeEach(() => {
    state.hooks.home = {
      list: { refetch: vi.fn() },
      resume: { mutateAsync: vi.fn() },
      remove: { reset: vi.fn() },
      signOut: {},
    };
  });

  it('진행 중 검수와 이전 검수를 나누고 실패한 분석은 분석 화면으로 이어간다', async () => {
    const failed = { ...uploaded, failedStage: 'ANALYSIS' };
    state.hooks.home.list.data = [
      failed,
      completed,
      { ...uploaded, reviewId: 33, currentStep: 'ANALYZING', filename: '진행.pdf' },
    ];
    state.hooks.home.resume.mutateAsync.mockResolvedValue(failed);
    const html = render(<ReviewHomePage />);
    expect(html).toContain('최근 작업 · 분석 미완료');
    expect(html).toContain('data-review-running');
    expect(html).toContain('보험 약관');
    button('설명서.pdf 검수 이어하기').onClick();
    await vi.waitFor(() =>
      expect(state.navigate).toHaveBeenCalledWith(
        '/analysis/31',
        expect.objectContaining({ state: { resumedReviewId: '31' } }),
      ),
    );
    button('완료.pdf 리포트 보기').onClick();
    expect(state.navigate).toHaveBeenLastCalledWith('/reviews/32/report');
  });

  it('재실험 중인 이전 검수는 진행 화면으로 돌아간다 (이슈 #283)', async () => {
    state.hooks.home.list.data = [{ ...completed, currentStep: 'EXPERIMENT' }];
    state.hooks.home.resume.mutateAsync.mockResolvedValue(rerunDetail);
    const html = render(<ReviewHomePage />);
    expect(html).toContain('재실험 진행 중 · 진행 화면으로');
    button('완료.pdf 재실험 진행 화면으로').onClick();
    await vi.waitFor(() =>
      expect(state.navigate).toHaveBeenCalledWith('/reviews/32/experiments/12/rerun/2', {
        state: {
          resumedReviewId: '32',
          handoff: {
            experimentType: 'RERUN',
            reviewId: '32',
            experimentId: '12',
            documentVersion: '2',
            documentId: 7,
            parentExperimentId: 11,
          },
        },
        viewTransition: false,
      }),
    );
  });

  it('재실험이 그 사이 끝났으면 이동하지 않고 목록을 갱신한다', async () => {
    state.hooks.home.list.data = [{ ...completed, currentStep: 'EXPERIMENT' }];
    state.hooks.home.resume.mutateAsync.mockResolvedValue({ ...completed, activeExperiment: null });
    render(<ReviewHomePage />);
    button('완료.pdf 재실험 진행 화면으로').onClick();
    await vi.waitFor(() => expect(state.hooks.home.list.refetch).toHaveBeenCalledOnce());
    expect(state.navigate).not.toHaveBeenCalled();
  });

  it('끝난 이전 검수에는 재실험 진행 링크를 보이지 않는다', () => {
    state.hooks.home.list.data = [completed];
    expect(render(<ReviewHomePage />)).not.toContain('재실험 진행 중');
  });

  it('상세 응답의 검수 ID가 다르면 다른 검수로 이동하지 않는다', async () => {
    state.hooks.home.list.data = [uploaded];
    state.hooks.home.resume.mutateAsync.mockResolvedValue({ ...uploaded, reviewId: 99 });
    render(<ReviewHomePage />);
    const resume = button('설명서.pdf 검수 이어하기');
    resume.onClick();
    resume.onClick();
    await Promise.resolve();
    expect(state.hooks.home.resume.mutateAsync).toHaveBeenCalledExactlyOnceWith(31);
    expect(state.navigate).not.toHaveBeenCalled();
    expect(state.hooks.home.list.refetch).not.toHaveBeenCalled();
  });

  it('다른 사용자가 완료한 검수는 이어하기 시 목록을 갱신한다', async () => {
    state.hooks.home.list.data = [uploaded];
    state.hooks.home.resume.mutateAsync.mockResolvedValue({ ...completed, reviewId: 31 });
    render(<ReviewHomePage />);
    button('설명서.pdf 검수 이어하기').onClick();
    await vi.waitFor(() => expect(state.hooks.home.list.refetch).toHaveBeenCalledOnce());
    expect(state.navigate).not.toHaveBeenCalled();
  });

  it('조회 실패 화면에서 목록을 재요청한다', () => {
    state.hooks.home.list.isError = true;
    expect(render(<ReviewHomePage />)).toContain('검수 내역을 불러오지 못했어요.');
    button('다시 시도').onClick();
    expect(state.hooks.home.list.refetch).toHaveBeenCalledOnce();
  });

  it('진행 중과 완료된 검수가 모두 없으면 각 목록의 빈 상태를 표시한다', () => {
    state.hooks.home.list.data = [];
    const html = render(<ReviewHomePage />);
    expect(html).toContain('진행 중인 검수가 없어요.');
    expect(html).toContain('이전 검수 내역이 없어요.');
  });
});
