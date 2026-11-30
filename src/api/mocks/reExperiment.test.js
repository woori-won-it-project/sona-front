import { startMockRevisedDocument } from './revisedDocument';
import { describe, expect, it } from 'vitest';
import { createMockReExperimentApi } from './reExperiment';
import { experimentProgress } from '@/pages/personaConfigurationState';

const scope = { reviewId: '1', experimentId: '2', documentVersion: '2' };

function fixture(scenario) {
  let time = 0;
  const data = new Map();
  const options = {
    now: () => time,
    storage: { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) },
  };
  const restore = () => createMockReExperimentApi(scenario, options);
  return {
    api: restore(),
    restore,
    advance: (ms) => {
      time += ms;
    },
  };
}

describe('11 rerun handoff and recovery', () => {
  it('requires successful registration and never starts a run from a read', () => {
    const { api } = fixture('no-document');
    expect(() => api.registerAndStart(scope)).toThrow(
      expect.objectContaining({ code: 'REVISED_DOCUMENT_REQUIRED' }),
    );
    expect(() => api.getExperiment(scope)).toThrow(
      expect.objectContaining({ code: 'RERUN_HANDOFF_REQUIRED' }),
    );
  });

  it('restores the same run and preserves the initial conditions except the guide', () => {
    const { api, restore, advance } = fixture();
    const first = api.registerAndStart(scope);
    advance(2100);
    const run = restore().getExperiment(scope);
    expect(api.registerAndStart(scope)).toEqual(run);
    expect(run.startedAt).toBe(first.startedAt);
    expect(run.participantCount).toBe(first.initial.personaIds.length);
    expect(run.conditions).toEqual({
      questions: first.initial.questions,
      personaIds: first.initial.personaIds,
      settings: first.initial.settings,
      documents: [
        first.initial.documents[0],
        { documentId: 'guide-2', documentType: 'PRODUCT_GUIDE', version: 2 },
      ],
    });
    expect(run.initial).toEqual(first.initial);
    for (const change of [{ reviewId: '2' }, { experimentId: '3' }, { documentVersion: '3' }]) {
      expect(() => api.getExperiment({ ...scope, ...change })).toThrow(
        expect.objectContaining({ code: 'RERUN_HANDOFF_REQUIRED' }),
      );
    }
  });

  it('shows unknown progress until results are stored and restores completed results', () => {
    const { api, restore, advance } = fixture('unknown-progress');
    expect(experimentProgress(api.registerAndStart(scope))).toBeNull();
    advance(6800);
    expect(restore().getExperiment(scope)).toMatchObject({
      status: 'COMPLETED',
      resultsSaved: false,
    });
    expect(experimentProgress(api.getExperiment(scope))).toBeNull();
    advance(1000);
    expect(experimentProgress(restore().getExperiment(scope))).toBe(100);
  });

  it.each(['failed', 'retry-response-lost'])(
    'retries the same revision and blocks a duplicate (%s)',
    async (scenario) => {
      const { api, restore, advance } = fixture(scenario);
      const { conditions, documentId } = api.registerAndStart(scope);
      advance(1600);
      const failed = api.getExperiment(scope);
      advance(500);
      expect(api.getExperiment(scope)).toEqual(failed);
      const [retry, duplicate] = await Promise.allSettled([
        api.retryExperiment(scope),
        api.retryExperiment(scope),
      ]);
      expect(duplicate).toMatchObject({
        status: 'rejected',
        reason: { code: 'EXPERIMENT_RETRY_UNAVAILABLE' },
      });
      if (scenario === 'retry-response-lost')
        expect(retry).toMatchObject({ status: 'rejected', reason: { code: 'ERR_NETWORK' } });
      else expect(retry).toMatchObject({ status: 'fulfilled' });
      expect(restore().getExperiment(scope)).toMatchObject({
        ...scope,
        conditions,
        documentId,
        status: 'RUNNING',
        attempt: 2,
      });
    },
  );
});

it('starts an upload-created mock rerun only after preflight and preserves its parent', async () => {
  const source = { reviewId: '999', experimentId: '2', scenario: 'versions' };
  await expect(
    startMockRevisedDocument({ ...source, file: new File(['invalid'], 'guide.pdf') }),
  ).rejects.toMatchObject({ state: 'invalid' });
  const file = new File(['%PDF-1.7\n%%EOF'], 'guide.pdf', { type: 'application/pdf' });
  const run = await startMockRevisedDocument({ ...source, file });
  expect(run).toMatchObject({ reviewId: '999', parentExperimentId: '2', documentVersion: '3' });
  expect(run.experimentId).not.toBe(source.experimentId);
  expect(createMockReExperimentApi(source.scenario).getExperiment(run)).toMatchObject({
    experimentId: run.experimentId,
    documentId: run.documentId,
  });
  expect((await startMockRevisedDocument({ ...source, file })).startedAt).toBe(run.startedAt);
  await expect(
    startMockRevisedDocument({ ...source, scenario: 'no-document', file }),
  ).rejects.toMatchObject({ code: 'REVISED_DOCUMENT_REQUIRED' });
});
