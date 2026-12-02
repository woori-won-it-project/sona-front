import { beforeEach, describe, expect, it, vi } from 'vitest';

const client = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('./client', () => ({ default: client }));

const { personaExperimentApi } = await import('./personaExperiment');

describe('07 실서버 실험 시작 (이슈 #59 후속)', () => {
  beforeEach(() => {
    client.get.mockReset();
    client.put.mockReset();
    client.post.mockReset();
  });

  it('고른 페르소나를 저장한 뒤 첫 실험을 시작한다', async () => {
    client.put.mockResolvedValue({ data: { data: { selectedCount: 2 } } });
    client.post.mockResolvedValue({
      data: { data: { experimentId: 9, reviewId: 5, status: 'RUNNING', totalResponses: 2 } },
    });
    await expect(
      personaExperimentApi.startExperiment({ reviewId: '5', conditions: { personaIds: [1, 2] } }),
    ).resolves.toMatchObject({ experimentId: 9, status: 'RUNNING' });
    expect(client.put).toHaveBeenCalledWith('/reviews/5/personas', { personaIds: [1, 2] });
    expect(client.post).toHaveBeenCalledWith(
      '/reviews/5/experiments',
      { experimentType: 'INITIAL', parentExperimentId: null },
      { timeout: 120_000 },
    );
    expect(client.put.mock.invocationCallOrder[0]).toBeLessThan(
      client.post.mock.invocationCallOrder[0],
    );
  });

  it('페르소나 저장이 실패하면 실험을 시작하지 않는다', async () => {
    client.put.mockRejectedValue({ status: 409, code: 'REVIEW_LOCKED' });
    await expect(
      personaExperimentApi.startExperiment({ reviewId: '5', conditions: { personaIds: [1] } }),
    ).rejects.toMatchObject({ status: 409 });
    expect(client.post).not.toHaveBeenCalled();
  });

  it('완료된 첫 실험은 같은 검수의 리포트가 있어야 결과 저장으로 본다', async () => {
    const completed = { data: { data: { experimentId: 9, status: 'COMPLETED' } } };
    client.get
      .mockResolvedValueOnce(completed)
      .mockRejectedValueOnce({ status: 409, code: 'REPORT_NOT_READY' })
      .mockResolvedValueOnce(completed)
      .mockResolvedValueOnce({ data: { data: { experimentId: 9, reviewId: 5 } } });
    const scope = { reviewId: '5', experimentId: 9 };
    await expect(personaExperimentApi.getInitialExperiment(scope)).resolves.toMatchObject({
      status: 'COMPLETED',
      resultsSaved: null,
    });
    await expect(personaExperimentApi.getInitialExperiment(scope)).resolves.toMatchObject({
      status: 'COMPLETED',
      resultsSaved: true,
    });
  });

  it('실행 중이면 리포트를 조회하지 않는다', async () => {
    client.get.mockResolvedValueOnce({ data: { data: { experimentId: 9, status: 'RUNNING' } } });
    await expect(
      personaExperimentApi.getInitialExperiment({ reviewId: '5', experimentId: 9 }),
    ).resolves.toMatchObject({ status: 'RUNNING' });
    expect(client.get).toHaveBeenCalledTimes(1);
  });
});
