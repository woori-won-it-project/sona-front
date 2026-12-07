import { fixture, render } from '../../test/workflowInteractionHarness';
import { describe, expect, it, vi } from 'vitest';
import { ReviewProgressBar } from '@/components/progress/ReviewProgress';

describe('진행 막대', () => {
  it('표시용 타임라인은 최대 94%이고 서버 완료 이후에만 100%를 표시한다', () => {
    const frames = [];
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback) => frames.push(callback)),
    );
    const cancel = vi.fn();
    vi.stubGlobal('cancelAnimationFrame', cancel);
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
    const props = {
      label: '분석 진행률',
      timeline: { startedAt: 1000, duration: 400, stoppedAt: 1500 },
    };
    const page = <ReviewProgressBar {...props} value={10} />;
    expect(render(page)).toContain('aria-valuenow="10"');
    const cleanup = fixture.effects[0]();
    frames[0]();
    expect(render(page)).toContain('aria-valuenow="94"');
    expect(frames).toHaveLength(1);
    cleanup();
    expect(cancel).toHaveBeenCalledWith(1);
    expect(render(<ReviewProgressBar {...props} value={100} />)).toContain('aria-valuenow="100"');
  });

  it('부드러운 전환은 중간 값을 표시하고 알 수 없는 진행률에는 수치를 붙이지 않는다', () => {
    const frames = [];
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback) => frames.push(callback)),
    );
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    render(<ReviewProgressBar label="재실험" value={0} smooth />);
    const page = <ReviewProgressBar label="재실험" value={80} smooth />;
    render(page);
    fixture.effects[0]();
    frames[0](0);
    frames[1](200);
    expect(render(page)).toContain('aria-valuenow="40"');
    frames[2](400);
    expect(render(page)).toContain('aria-valuenow="80"');
    const unknown = render(<ReviewProgressBar label="재실험" />);
    expect(unknown).toContain('role="progressbar"');
    expect(unknown).not.toContain('aria-valuenow');
  });
});
