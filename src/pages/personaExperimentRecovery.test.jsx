import { fixture, render, control } from '../../test/workflowInteractionHarness';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PersonaConfigurationPage from './PersonaConfigurationPage';
import { mockPersonaCatalog } from '@/api/mocks/personaCatalog';

describe('페르소나 실험 시작', () => {
  const question = { questionId: 71, status: 'APPROVED', referenceAnswer: 'A' };
  const page = <PersonaConfigurationPage />;
  beforeEach(() => {
    fixture.persona = {
      review: { isSuccess: true, data: { currentStep: 'PERSONA_SELECT', documents: [] } },
      reloadReview: vi.fn(),
      questions: { isSuccess: true, data: [question] },
      approved: true,
      catalog: { isSuccess: true, data: mockPersonaCatalog },
      answers: { isSuccess: true, data: [question] },
      experiment: {},
      recovery: {},
      serverRecovery: { isSuccess: true },
      executing: false,
      canExecute: true,
      execute: vi.fn(),
    };
  });

  function openConfirmation() {
    render(page);
    control('button', '전체 선택').onClick();
    render(page);
    control('button', '실험 진행').onClick();
    return render(page);
  }

  it('사용자 선택만 저장 조건으로 전송하며 응답 유실 후에는 재실행 대신 상태를 확인한다', async () => {
    fixture.persona.execute.mockRejectedValue(new Error('no response'));
    expect(openConfirmation()).toContain('선택한 페르소나');
    const submit = fixture.host.find(
      ({ tag, children, 'aria-busy': busy }) =>
        tag === 'button' && children === '실험 진행' && busy === false,
    );
    expect(submit).toBeDefined();
    expect(submit.disabled).toBeFalsy();
    submit.onClick();
    submit.onClick();
    await vi.waitFor(() => expect(render(page)).toContain('실험 시작 여부를 확인하지 못했어요.'));
    expect(fixture.persona.execute).toHaveBeenCalledOnce();
    expect(fixture.persona.execute.mock.calls[0][0].conditions.personaIds.length).toBeGreaterThan(
      0,
    );
  });
  it('서버가 시작을 거절하면 선택을 유지하고 재시도 시 받은 실험을 연다', async () => {
    fixture.persona.execute
      .mockRejectedValueOnce({ status: 409 })
      .mockResolvedValueOnce({ experimentId: 29 });
    openConfirmation();
    const submit = () =>
      fixture.host.find(
        ({ tag, children, 'aria-busy': busy }) =>
          tag === 'button' && children === '실험 진행' && busy === false,
      );
    submit().onClick();
    await vi.waitFor(() => expect(render(page)).toContain('실험을 시작하지 못했어요.'));
    submit().onClick();
    await vi.waitFor(() => {
      render(page);
      expect(fixture.personaOptions.experimentId).toBe(29);
    });
    const [first, second] = fixture.persona.execute.mock.calls;
    expect(second).toEqual(first);
  });

  it('중단된 실험에서 검수 조회가 실패하면 재조회하고 현재 승인 단계로 이동한다', async () => {
    fixture.persona.currentExperimentId = 28;
    fixture.persona.experiment = { isSuccess: true, data: { status: 'FAILED' } };
    fixture.persona.reloadReview.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({
      reviewId: 31,
      currentStep: 'ANSWER_APPROVE',
      status: 'IN_PROGRESS',
    });
    expect(render(page)).toContain('페르소나 실험을 완료하지 못했어요.');
    control('button', '다시 실험하기').onClick();
    await vi.waitFor(() => expect(render(page)).toContain('검수 상태를 확인하지 못했어요.'));
    control('button', '다시 실험하기').onClick();
    await vi.waitFor(() =>
      expect(fixture.navigate).toHaveBeenCalledWith('/approval/31', { replace: true }),
    );
    expect(fixture.persona.reloadReview).toHaveBeenCalledTimes(2);
    expect(fixture.persona.execute).not.toHaveBeenCalled();
  });
});
