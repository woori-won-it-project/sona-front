import { describe, expect, it } from 'vitest';
import { createMockDocumentRevisionApi } from './documentRevision';

const scope = { reviewId: 'one', experimentId: '1', questionId: '1' };

function fixture(scenario) {
  let time = 0;
  const data = new Map();
  const options = {
    storage: { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) },
    now: () => time,
    wait: async (ms) => {
      time += ms;
    },
  };
  return {
    api: createMockDocumentRevisionApi(scenario, options),
    restore: () => createMockDocumentRevisionApi(scenario, options),
    data,
  };
}

describe('09 revision mock', () => {
  it('distinguishes an empty list from a list request that can be retried', async () => {
    await expect(fixture('empty').api.getContext()).resolves.toEqual({
      available: true,
      questions: [],
    });
    const { api } = fixture('list-error');
    await expect(api.getContext()).rejects.toMatchObject({ code: 'MOCK_READ_FAILED' });
    const { questions } = await api.getContext();
    expect(questions).toHaveLength(3);
  });

  it('uses the report question IDs and document version for a linked revision', async () => {
    const api = createMockDocumentRevisionApi('question-ids', {
      reportSource: true,
      wait: async () => {},
    });
    const reportScope = { reviewId: '201', experimentId: '2' };
    const { questions } = await api.getContext(reportScope);
    expect(questions.map(({ questionId }) => questionId)).toEqual(['101', '205', '309']);
    await expect(api.getDetail({ ...reportScope, questionId: '1' })).rejects.toMatchObject({
      code: 'QUESTION_NOT_FOUND',
    });
    await expect(api.getDetail({ ...reportScope, questionId: '101' })).resolves.toMatchObject({
      original: { version: 2 },
      nextVersion: 3,
    });
  });

  it('generates long mock content for the proposal and both review notes', async () => {
    const { api } = fixture('long-content');
    const loaded = await api.getDetail(scope);
    const generated = await api.generate(scope);
    expect(generated.original).toEqual(loaded.original);
    expect(generated.state).toBe('saved');
    const { text, reason, checks } = generated.suggestion;
    for (const content of [text, reason, ...checks]) {
      expect(content.split('\n\n')).toHaveLength(12);
    }
    expect(checks).toHaveLength(3);
  });

  it('loads numbered rows and reports no source distinctly from a read failure', async () => {
    const { api } = fixture('long-content');
    const { questions } = await api.getContext();
    expect(questions.map(({ number }) => number)).toEqual(
      Array.from({ length: 18 }, (_, i) => i + 1),
    );
    const noSource = fixture('no-source').api;
    await expect(noSource.getContext(scope)).resolves.toMatchObject({
      questions: expect.arrayContaining([
        expect.objectContaining({
          questionId: '1',
          sourceUnavailableReason: 'EXCERPT_UNAVAILABLE',
        }),
      ]),
    });
    await expect(noSource.getDetail(scope)).resolves.toMatchObject({
      original: null,
      state: 'idle',
    });
    await expect(noSource.generate(scope)).rejects.toMatchObject({
      code: 'REVISION_RECHECK_REQUIRED',
    });
    const failure = fixture('source-error').api;
    await expect(failure.getDetail(scope)).rejects.toMatchObject({ code: 'MOCK_READ_FAILED' });
    await expect(failure.getDetail(scope)).resolves.toMatchObject({ original: { page: 2 } });
  });

  it('restores a saved suggestion by scope, without storing contents or changing the source', async () => {
    const { api, restore, data } = fixture('');
    const before = await api.getDetail(scope);
    const saved = await api.generate(scope);
    expect(saved.original).toEqual(before.original);
    expect(saved.suggestion).toMatchObject({
      text: expect.any(String),
      reason: expect.any(String),
      checks: expect.any(Array),
    });
    await expect(restore().getDetail(scope)).resolves.toEqual(saved);
    for (const other of [{ reviewId: 'two' }, { experimentId: '2' }, { questionId: '2' }]) {
      await expect(restore().getDetail({ ...scope, ...other })).resolves.toMatchObject({
        state: 'idle',
        suggestion: null,
      });
    }
    await expect(restore().getDetail({ ...scope, experimentId: '2' })).resolves.toMatchObject({
      original: { version: 2 },
      nextVersion: 3,
    });
    expect(JSON.parse([...data.values()][0])).toEqual({ finishesAt: 850, outcome: 'saved' });
  });

  it('blocks a concurrent duplicate and recovers a lost response by reading', async () => {
    const { api, restore } = fixture('response-lost');
    const results = await Promise.allSettled([api.generate(scope), api.generate(scope)]);
    expect(results).toMatchObject([
      { status: 'rejected', reason: { code: 'ERR_NETWORK' } },
      { status: 'rejected', reason: { code: 'REVISION_RECHECK_REQUIRED' } },
    ]);
    await expect(restore().getDetail(scope)).resolves.toMatchObject({ state: 'saved' });
    await expect(restore().generate(scope)).rejects.toMatchObject({
      code: 'REVISION_RECHECK_REQUIRED',
    });
  });

  it('restores mixed bulk results and retries a failed row only with its latest job ID', async () => {
    const { api, restore } = fixture('bulk-mixed');
    const reply = await api.generateBulk({
      ...scope,
      items: [{ questionId: 1 }, { questionId: 2 }],
    });
    expect(reply.map(({ outcome }) => outcome)).toEqual(['ACCEPTED', 'ACCEPTED']);
    expect(
      (await restore().getContext(scope)).questions.map(({ generating }) => generating),
    ).toEqual([true, true, false]);
    await expect(api.generate({ ...scope, questionId: '3' })).resolves.toMatchObject({
      state: 'saved',
    });

    const restored = restore();
    const { questions } = await restored.getContext(scope);
    expect(questions.map(({ generationStatus }) => generationStatus)).toEqual([
      'SUCCEEDED',
      'FAILED',
      'SUCCEEDED',
    ]);
    const retry = { questionId: 2, failedJobId: reply[1].jobId };
    await expect(
      restored.generateBulk({ ...scope, items: [{ questionId: 1 }, { questionId: 2 }] }),
    ).resolves.toMatchObject([{ outcome: 'ALREADY_SUGGESTED' }, { outcome: 'RETRY_REQUIRED' }]);
    await expect(restored.generateBulk({ ...scope, items: [retry] })).resolves.toMatchObject([
      { outcome: 'ACCEPTED' },
    ]);
    await expect(restored.generateBulk({ ...scope, items: [retry] })).resolves.toMatchObject([
      { outcome: 'ALREADY_RUNNING' },
    ]);
  });

  it('permits an explicit retry after definite failure and keeps the original source', async () => {
    const { api, restore } = fixture('generate-error');
    const before = await api.getDetail(scope);
    await expect(api.generate(scope)).rejects.toMatchObject({ code: 'AI_GENERATION_FAILED' });
    await expect(restore().getDetail(scope)).resolves.toMatchObject({
      original: before.original,
      state: 'failed',
    });
    await expect(restore().generate(scope)).resolves.toMatchObject({
      original: before.original,
      state: 'saved',
    });
  });
});
