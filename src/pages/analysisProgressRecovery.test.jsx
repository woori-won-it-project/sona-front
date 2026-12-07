import { fixture, render, control } from '../../test/workflowInteractionHarness';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AnalysisProgressPage from './AnalysisProgressPage';

describe('분석 진행 화면', () => {
  const page = <AnalysisProgressPage />;
  beforeEach(() => {
    fixture.progress = {
      detail: { refetch: vi.fn() },
      completion: { refetch: vi.fn() },
      write: { reset: vi.fn() },
      start: vi.fn(),
      review: { reviewId: 31, currentStep: 'DOC_UPLOAD', status: 'IN_PROGRESS' },
    };
  });

  it('실패한 요청은 필요한 문서를 안내하고 재실행은 사용자가 선택한다', () => {
    fixture.progress.failed = true;
    fixture.progress.write.data = { code: 'REQUIRED_DOCUMENT_MISSING' };
    expect(render(page)).toContain('등록한 약관과 상품설명서를 확인해 주세요.');
    expect(fixture.progress.start).not.toHaveBeenCalled();
    control('button', '다시 시도').onClick();
    expect(fixture.progress.start).toHaveBeenCalledOnce();
  });

  it('시간 초과 상태 조회 실패에서 다시 시도해도 분석을 재실행하지 않는다', () => {
    fixture.progress.detail.isError = true;
    fixture.progress.detail.error = { code: 'ETIMEDOUT' };
    expect(render(page)).toContain('서버 응답 시간이 초과됐어요.');
    control('button', '다시 시도').onClick();
    expect(fixture.progress.write.reset).toHaveBeenCalledOnce();
    expect(fixture.progress.detail.refetch).toHaveBeenCalledWith({ cancelRefetch: false });
    expect(fixture.progress.start).not.toHaveBeenCalled();
  });

  it('서버 진행 단계에서는 완료 전 이동을 막고 탭 닫기 경고를 정리한다', () => {
    fixture.progress.pending = true;
    fixture.progress.review.currentStep = 'ANALYZING';
    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();
    vi.stubGlobal('window', {
      addEventListener,
      removeEventListener,
      matchMedia: () => ({ matches: true }),
    });
    expect(render(page)).toContain('분석 중');
    expect(fixture.navigate).not.toHaveBeenCalled();
    const cleanups = fixture.effects.map((effect) => effect()).filter(Boolean);
    const listener = addEventListener.mock.calls.find(([name]) => name === 'beforeunload')[1];
    const event = { preventDefault: vi.fn() };
    listener(event);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    cleanups.forEach((cleanup) => cleanup());
    expect(removeEventListener).toHaveBeenCalledWith('beforeunload', listener);
  });
});
