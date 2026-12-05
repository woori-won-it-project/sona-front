import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PersonaExperimentStatus from './PersonaExperimentStatus';

const failed = { isSuccess: true, isError: false, data: { status: 'FAILED' } };
const running = {
  isSuccess: true,
  isError: false,
  data: { status: 'RUNNING', completedResponses: 3, totalResponses: 9 },
};
const noop = () => {};

describe('07 실험 실패 화면 다시 실험하기 (이슈 #210)', () => {
  it('shows the restart action on a failed experiment when in-place retry is unavailable', () => {
    const markup = renderToStaticMarkup(
      <PersonaExperimentStatus experiment={failed} onRestart={noop} />,
    );
    expect(markup).toContain('페르소나 실험 중단');
    expect(markup).toContain('다시 실험하기를 누르면 실험 전 단계로 돌아가요.');
    expect(markup).toMatch(/<button[^>]*>다시 실험하기<\/button>/);
  });

  it('disables the action while moving and explains a failed review lookup', () => {
    expect(
      renderToStaticMarkup(
        <PersonaExperimentStatus experiment={failed} onRestart={noop} restarting />,
      ),
    ).toMatch(/disabled="">이동 중…/);
    expect(
      renderToStaticMarkup(
        <PersonaExperimentStatus experiment={failed} onRestart={noop} restartFailed />,
      ),
    ).toContain('검수 상태를 확인하지 못했어요.');
  });

  it('keeps the existing in-place retry when it is available', () => {
    const markup = renderToStaticMarkup(
      <PersonaExperimentStatus experiment={failed} onRetry={noop} onRestart={noop} />,
    );
    expect(markup).toContain('>다시 시도<');
    expect(markup).not.toContain('다시 실험하기');
  });

  it('does not offer a restart while the experiment is running', () => {
    const markup = renderToStaticMarkup(
      // mock: 진행 중 페르소나 보드(서버 조회)를 그리지 않는다
      <PersonaExperimentStatus experiment={running} mock onRestart={noop} />,
    );
    expect(markup).not.toContain('다시 실험하기');
  });
});

describe('07·11 실험 상태 일시 오류 (이슈 #210)', () => {
  const at = Date.now();
  const refetch = () => {};

  it('keeps the progress and shows a reconnect note on a transient error', () => {
    const markup = renderToStaticMarkup(
      <PersonaExperimentStatus
        mock
        experiment={{
          ...running,
          isSuccess: false,
          isError: true,
          error: { status: 503 },
          errorUpdatedAt: at,
          refetch,
        }}
      />,
    );
    expect(markup).toContain('서버와 다시 연결하고 있어요.');
    expect(markup).toContain('실험 진행 중');
    expect(markup).not.toContain('실험 상태 조회 실패');
  });

  it('shows the failure and a retry button on a definite error', () => {
    const markup = renderToStaticMarkup(
      <PersonaExperimentStatus
        experiment={{
          isSuccess: false,
          isError: true,
          error: { status: 403 },
          errorUpdatedAt: at,
          refetch,
        }}
      />,
    );
    expect(markup).toContain('실험 상태 조회 실패');
    expect(markup).toMatch(/<button[^>]*>다시 시도<\/button>/);
    expect(markup).not.toContain('서버와 다시 연결하고 있어요.');
  });
});
