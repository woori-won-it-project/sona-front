import { state, render, button } from '../../test/workflowPageHarness';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockPersonaCatalog } from '@/api/mocks/personaCatalog';
import PersonaConfigurationPage from './PersonaConfigurationPage';
import ReExperimentPage from './ReExperimentPage';

describe('페르소나 실험 및 재실험 화면', () => {
  beforeEach(() => {
    state.params = { reviewId: '31', experimentId: '8', documentVersion: '2' };
    state.hooks.persona = {
      review: { isSuccess: true, data: { currentStep: 'PERSONA_SELECT' } },
      questions: { isSuccess: true, data: [{ status: 'APPROVED' }] },
      approved: true,
      catalog: { isSuccess: true, data: mockPersonaCatalog.slice(0, 3) },
      answers: {},
      experiment: {},
      recovery: {},
      serverRecovery: { isSuccess: true },
    };
    state.hooks.rerun = { experiment: {}, submit: vi.fn() };
  });

  it('승인된 문항이 있을 때만 페르소나를 선택할 수 있다', () => {
    const html = render(<PersonaConfigurationPage />);
    expect(html).toContain('실험 페르소나 선택');
    const [first] = mockPersonaCatalog;
    expect(html).toContain(first.name);
    state.hooks.persona.approved = false;
    const blocked = render(<PersonaConfigurationPage />);
    expect(blocked).toContain('기준답안을 모두 승인한 뒤 실험을 구성할 수 있어요.');
    expect(blocked).not.toContain(first.name);
  });

  it('서버 응답 진행률을 표시하고 저장된 완료 상태에서만 100%로 표시한다', () => {
    state.hooks.persona.currentExperimentId = '8';
    state.hooks.persona.experiment = {
      isSuccess: true,
      data: { status: 'RUNNING', completedResponses: 3, totalResponses: 10 },
    };
    expect(render(<PersonaConfigurationPage />)).toContain('aria-valuenow="30"');
    state.hooks.persona.experiment.data = { status: 'COMPLETED', resultsSaved: false };
    expect(render(<PersonaConfigurationPage />)).not.toContain('aria-valuenow="100"');
    state.hooks.persona.experiment.data.resultsSaved = true;
    expect(render(<PersonaConfigurationPage />)).toContain('aria-valuenow="100"');
  });

  it('실패한 재실험을 같은 수정본으로 실행한 뒤 새 실험 ID로 이동한다', async () => {
    const handoff = {
      reviewId: 31,
      experimentId: 8,
      parentExperimentId: 7,
      documentId: 90,
      documentVersion: 2,
      experimentType: 'RERUN',
    };
    state.location.state = { handoff };
    state.hooks.rerun.experiment = { isSuccess: true, data: { status: 'FAILED' } };
    state.hooks.rerun.submit.mockResolvedValue({ experimentId: 9 });
    expect(render(<ReExperimentPage />)).toContain('재실험을 완료하지 못했어요.');
    button('다시 시도').onClick();
    expect(state.hooks.rerun.submit).toHaveBeenCalledExactlyOnceWith(false);
    await vi.waitFor(() =>
      expect(state.navigate).toHaveBeenCalledWith('/reviews/31/experiments/9/rerun/2', {
        replace: true,
        state: { handoff: { ...handoff, experimentId: '9' } },
      }),
    );
  });

  it('다른 수정본을 가리키는 인계 정보로 재실험을 실행하지 않는다', () => {
    state.location.state = {
      handoff: {
        reviewId: 31,
        experimentId: 8,
        parentExperimentId: 7,
        documentId: 90,
        documentVersion: 3,
        experimentType: 'RERUN',
      },
    };
    expect(render(<ReExperimentPage />)).toContain(
      '수정 상품설명서 등록과 재실험 실행을 확인할 수 없어요.',
    );
    expect(state.hooks.rerunOptions.handoff).toBeNull();
    expect(state.hooks.rerun.submit).not.toHaveBeenCalled();
  });
});
