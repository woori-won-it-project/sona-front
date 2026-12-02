import { beforeEach, describe, expect, it, vi } from 'vitest';
import client from './client';
import { getReExperiment } from './reExperiment';

vi.mock('./client', () => ({ default: { get: vi.fn() } }));
vi.mock('./documentRegistration', () => ({ documentRegistrationApi: {} }));
vi.mock('./questionSelection', () => ({ questionSelectionApi: {} }));

const scope = { reviewId: '10', experimentId: '20', participantCount: 3 };
const completed = {
  data: { data: { status: 'COMPLETED', completedResponses: 9, totalResponses: 9 } },
};

describe('11 read-only server status', () => {
  beforeEach(() => client.get.mockReset());

  it('reads running status without consulting a report or generating an experiment', async () => {
    client.get.mockResolvedValueOnce({ data: { data: { status: 'RUNNING' } } });
    await expect(getReExperiment(scope)).resolves.toMatchObject({
      status: 'RUNNING',
      participantCount: 3,
      resultsSaved: null,
    });
    expect(client.get).toHaveBeenCalledTimes(1);
    expect(client.get).toHaveBeenCalledWith('/experiments/20', expect.any(Object));
  });

  it('waits until the rerun report is available for the same review and experiment', async () => {
    client.get
      .mockResolvedValueOnce(completed)
      .mockRejectedValueOnce({ code: 'EXPERIMENT_NOT_COMPLETED' })
      .mockResolvedValueOnce(completed)
      .mockResolvedValueOnce({
        data: { data: { reviewId: 10, experimentId: 20, roundNumber: 2 } },
      });
    await expect(getReExperiment(scope)).resolves.toMatchObject({ resultsSaved: null });
    await expect(getReExperiment(scope)).resolves.toMatchObject({ resultsSaved: true });
    expect(client.get).toHaveBeenLastCalledWith('/experiments/20/report', expect.any(Object));
  });

  it('treats the server REPORT_NOT_READY code as a report that is not saved yet', async () => {
    client.get
      .mockResolvedValueOnce(completed)
      .mockRejectedValueOnce({ status: 409, code: 'REPORT_NOT_READY' });
    await expect(getReExperiment(scope)).resolves.toMatchObject({
      status: 'COMPLETED',
      resultsSaved: null,
    });
  });

  it('rejects a report that belongs to another review', async () => {
    client.get.mockResolvedValueOnce(completed).mockResolvedValueOnce({
      data: { data: { reviewId: 11, experimentId: 20, roundNumber: 2 } },
    });
    await expect(getReExperiment(scope)).rejects.toMatchObject({ code: 'RERUN_CONTEXT_MISMATCH' });
  });
});
