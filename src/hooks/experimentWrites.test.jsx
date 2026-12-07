import {
  reviewId,
  experimentId,
  approved,
  review,
  signal,
  readHook,
  queryEnding,
} from '../../test/workflowHookHarness';
import { useQuery } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { personaExperimentApi } from '@/api/personaExperiment';
import { getReExperiment, restartRerun } from '@/api/reExperiment';
import { usePersonaExperiment } from './usePersonaExperiment';
import { useReExperiment } from './useReExperiment';

vi.mock('@/api/personaExperiment', async (original) => ({
  ...(await original()),
  personaExperimentApi: {
    getReview: vi.fn(),
    getInitialExperiment: vi.fn(),
    listQuestions: vi.fn(),
    listPersonas: vi.fn(),
    getQuestion: vi.fn(),
    startExperiment: vi.fn(),
    retryExperiment: vi.fn(),
  },
}));

vi.mock('@/api/reExperiment', () => ({ getReExperiment: vi.fn(), restartRerun: vi.fn() }));

describe('최초 실험과 재실험 요청', () => {
  it('새 탭에서 활성 최초 실험을 복원하고 결과 저장까지 동일한 ID만 조회한다', async () => {
    useQuery.mockImplementation(({ queryKey }) =>
      queryKey.at(3) === 'review'
        ? {
            isSuccess: true,
            data: { ...review, activeExperiment: { experimentType: 'INITIAL', experimentId: 8 } },
          }
        : {},
    );
    const hook = readHook(() => usePersonaExperiment({ reviewId }));
    const options = queryEnding('status', 8);
    const finalizing = { status: 'COMPLETED', resultsSaved: false };
    personaExperimentApi.getInitialExperiment.mockResolvedValue(finalizing);
    expect(hook.currentExperimentId).toBe(8);
    expect(queryEnding('questions').enabled).toBe(false);
    await expect(options.queryFn({ signal })).resolves.toEqual(finalizing);
    expect(personaExperimentApi.getInitialExperiment).toHaveBeenCalledExactlyOnceWith({
      reviewId,
      experimentId: 8,
      signal,
    });
    expect(options.refetchInterval({ state: { data: finalizing } })).toBe(2000);
    expect(
      options.refetchInterval({ state: { data: { ...finalizing, resultsSaved: true } } }),
    ).toBe(false);
    expect(personaExperimentApi.startExperiment).not.toHaveBeenCalled();
  });

  it('승인 조건 확인 뒤 시작과 재시도를 서로 다른 API에 보낸다', async () => {
    useQuery.mockImplementation(({ queryKey }) => {
      if (queryKey.at(3) === 'review')
        return { isSuccess: true, data: { ...review, currentStep: 'PERSONA_SELECT' } };
      if (queryKey.at(3) === 'questions') return { isSuccess: true, data: [approved] };
      return {};
    });
    const hook = readHook(() => usePersonaExperiment({ reviewId, answersRequested: true }));
    expect(queryEnding('catalog').enabled).toBe(true);
    expect(useQuery.mock.calls.find(([{ queryKey }]) => queryKey[3] === 'answers')[0].enabled).toBe(
      true,
    );
    const conditions = { personaIds: [19], questionIds: [16] };
    await hook.execute({ conditions });
    await hook.execute({ retryId: 8 });
    expect(personaExperimentApi.startExperiment).toHaveBeenCalledExactlyOnceWith({
      reviewId,
      conditions,
    });
    expect(personaExperimentApi.retryExperiment).toHaveBeenCalledExactlyOnceWith({
      reviewId,
      experimentId: 8,
    });
  });

  it('재실험 동시 클릭은 하나의 요청만 보내며 기준 실험으로 재시도한다', async () => {
    const scope = { reviewId, experimentId, documentVersion: '2' };
    const handoff = { participantCount: 5, parentExperimentId: 7 };
    const hook = readHook(() => useReExperiment({ scope, handoff }));
    const [options] = useQuery.mock.calls[0];
    const running = { status: 'RUNNING', completedResponses: 3 };
    getReExperiment.mockResolvedValue(running);
    await expect(options.queryFn({ signal })).resolves.toEqual(running);
    expect(getReExperiment).toHaveBeenCalledExactlyOnceWith({
      ...scope,
      participantCount: 5,
      signal,
    });
    expect(options.refetchInterval({ state: { data: running } })).toBe(2000);
    expect(options.refetchInterval({ state: { data: { status: 'FAILED' } } })).toBe(false);
    restartRerun.mockResolvedValue({ experimentId: 9 });
    const first = hook.submit(false);
    await expect(hook.submit(false)).resolves.toBe(false);
    await expect(first).resolves.toEqual({ experimentId: 9 });
    await expect(hook.submit(true)).resolves.toBe(false);
    expect(restartRerun).toHaveBeenCalledExactlyOnceWith({ reviewId, parentExperimentId: 7 });
  });
});
