import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import client from '@/api/client';
import { readManualAttempt, storeManualAttempt } from './manualQuestionJobs';
import { useQuestionSelection } from './useQuestionSelection';

vi.mock('@tanstack/react-query', () => ({
  useMutation: vi.fn(),
  useQuery: vi.fn(),
  useQueryClient: vi.fn(),
}));

vi.mock('@/api/client', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const questionText = '감액기간 중 수술보험금의 지급률은 몇 %인가요?';
const createdQuestion = { id: 9, text: questionText, type: 'MANUAL', status: 'DRAFT' };
const listKey = ['question-selection', '7', 'server', 'list'];
const setQueryData = vi.fn();
const jobId = 'f41936dd-18b2-45a2-9e03-4cabdf141f18';
const jobPath = '/questions/jobs/' + jobId;
const serverQuestion = { questionId: 9, questionText, sourceType: 'MANUAL', status: 'DRAFT' };
const payload = (data) => ({ data: { data } });
const refetch = vi.fn();

function renderSelection(questions = []) {
  useQuery.mockReturnValue({
    isSuccess: true,
    isFetchedAfterMount: true,
    data: questions,
    refetch,
  });
  setQueryData.mockImplementation((_key, update) => update(questions));

  let selection;
  function Selection() {
    selection = useQuestionSelection({ reviewId: '7', mock: false, evidenceId: null });
    return null;
  }
  renderToString(createElement(Selection));
  return selection;
}

beforeEach(() => {
  vi.resetAllMocks();
  useMutation.mockImplementation(({ mutationFn }) => ({ mutateAsync: mutationFn }));
  useQueryClient.mockReturnValue({
    setQueryData,
    invalidateQueries: vi.fn(),
    getQueryData: vi.fn(),
  });
});

afterEach(() => {
  storeManualAttempt('7', null);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('posts a trimmed numeric question and populates the draft from the returned ID', async () => {
  client.post.mockResolvedValue({ data: { data: { questionId: 9 } } });
  const { submitCustom } = renderSelection();

  await expect(submitCustom(`  ${questionText}  `)).resolves.toEqual({ status: 'success' });

  expect(client.post).toHaveBeenCalledExactlyOnceWith(
    '/reviews/7/questions',
    { questionText },
    { signal: expect.any(AbortSignal), timeout: 120_000, headers: { Prefer: 'respond-async' } },
  );
  expect(setQueryData).toHaveBeenCalledWith(listKey, expect.any(Function));
  expect(setQueryData).toHaveReturnedWith([createdQuestion]);
});

it('patches an editable numeric question and uses the updated server row', async () => {
  const updatedText = '감액기간이 지난 뒤 수술보험금의 지급률은 몇 %인가요?';
  client.patch.mockResolvedValue({
    data: {
      data: { questionId: 9, questionText: updatedText, sourceType: 'MANUAL', status: 'SELECTED' },
    },
  });
  const { submitCustom } = renderSelection([createdQuestion]);

  await expect(submitCustom(`  ${updatedText}  `, 9)).resolves.toEqual({ status: 'success' });

  expect(client.patch).toHaveBeenCalledExactlyOnceWith(
    '/questions/9',
    { questionText: updatedText },
    { signal: expect.any(AbortSignal), timeout: 120_000, headers: { Prefer: 'respond-async' } },
  );
  expect(setQueryData).toHaveReturnedWith([
    { ...createdQuestion, text: updatedText, status: 'SELECTED' },
  ]);
});

it.each([
  ['암 진단 시 보험금이 지급되나요?', 'binary'],
  ['이 보험은 갱신형인가요?', 'format'],
  [questionText, 'duplicate'],
])('blocks %s without sending a create request', async (text, reason) => {
  const { submitCustom } = renderSelection([createdQuestion]);

  await expect(submitCustom(text)).resolves.toMatchObject({ status: 'invalid', reason });
  expect(client.post).not.toHaveBeenCalled();
});

it('returns the server validation message without mutating the list', async () => {
  const message = '등록한 보험상품의 약관과 관련된 질문만 입력해 주세요.';
  client.post.mockRejectedValue({ status: 422, code: 'QUESTION_VALIDATION_FAILED', message });
  const { submitCustom } = renderSelection();

  await expect(submitCustom(questionText)).resolves.toMatchObject({ status: 'invalid', message });
  expect(setQueryData).not.toHaveBeenCalled();
});

it('polls an accepted create and reads the saved question before changing the cache', async () => {
  vi.useFakeTimers();
  client.post.mockResolvedValue({ status: 202, data: { data: { jobId } } });
  client.get
    .mockResolvedValueOnce(payload({ jobId, status: 'PENDING' }))
    .mockResolvedValueOnce(payload({ jobId, status: 'QUEUED' }))
    .mockResolvedValueOnce(payload({ jobId, status: 'RUNNING' }))
    .mockResolvedValueOnce(payload({ jobId, status: 'SUCCEEDED', questionId: 9 }))
    .mockResolvedValueOnce(payload(serverQuestion));

  const { submitCustom } = renderSelection();
  const completion = submitCustom(questionText);
  await vi.advanceTimersByTimeAsync(0);
  expect(setQueryData).not.toHaveBeenCalled();
  expect(readManualAttempt('7')).toEqual({ jobId, questionId: null, text: questionText });

  await vi.advanceTimersByTimeAsync(6_000);
  await expect(completion).resolves.toEqual({ status: 'success' });
  expect(client.post).toHaveBeenCalledTimes(1);
  expect(client.get.mock.calls.map(([path]) => path)).toEqual([
    jobPath,
    jobPath,
    jobPath,
    jobPath,
    '/questions/9',
  ]);
  expect(setQueryData).toHaveReturnedWith([createdQuestion]);
  expect(readManualAttempt('7')).toBeNull();
});

it('reports a failed edit job without changing the existing question', async () => {
  const message = '등록한 보험상품의 약관과 관련된 질문만 입력해 주세요.';
  client.patch.mockResolvedValue({ status: 202, data: { data: { jobId } } });
  client.get.mockResolvedValue(
    payload({ jobId, status: 'FAILED', failure: { code: 'QUESTION_VALIDATION_FAILED', message } }),
  );
  const { submitCustom } = renderSelection([createdQuestion]);

  await expect(submitCustom('감액기간 이후 수술보험금의 지급률은 몇 %인가요?', 9)).resolves.toEqual(
    {
      status: 'invalid',
      reason: 'request',
      message,
    },
  );
  expect(setQueryData).not.toHaveBeenCalled();
  expect(readManualAttempt('7')).toBeNull();
});

it.each([404, 502])(
  'resumes the same edit job after a result read fails with %i',
  async (status) => {
    const updatedText = '감액기간 이후 수술보험금의 지급률은 몇 %인가요?';
    client.patch.mockResolvedValue({ status: 202, data: { data: { jobId } } });
    client.get
      .mockResolvedValueOnce(payload({ jobId, status: 'SUCCEEDED', questionId: 9 }))
      .mockRejectedValueOnce({ status })
      .mockResolvedValueOnce(payload({ jobId, status: 'SUCCEEDED', questionId: 9 }))
      .mockResolvedValueOnce(payload({ ...serverQuestion, questionText: updatedText }));

    const initial = renderSelection([createdQuestion]);
    await expect(initial.submitCustom(updatedText, 9)).resolves.toMatchObject({ status: 'check' });
    expect(readManualAttempt('7')).toEqual({ jobId, questionId: 9, text: updatedText });

    const other = { id: 8, text: '추천 질문', status: 'SELECTED', type: 'CASE_BASED' };
    const restored = renderSelection([other, createdQuestion]);
    expect(restored.busy).toBe(true);
    await expect(restored.checkManualJob()).resolves.toEqual({ status: 'success' });
    expect(client.patch).toHaveBeenCalledTimes(1);
    expect(setQueryData).toHaveReturnedWith([other, { ...createdQuestion, text: updatedText }]);
    expect(readManualAttempt('7')).toBeNull();
  },
);

it('checks the list without repeating a create whose acceptance response was lost', async () => {
  client.post.mockRejectedValue({ status: null, code: 'ECONNABORTED' });
  client.get.mockResolvedValue(payload([serverQuestion]));
  const initial = renderSelection();
  await expect(initial.submitCustom(questionText)).resolves.toMatchObject({ status: 'check' });
  expect(readManualAttempt('7')).toEqual({ jobId: null, questionId: null, text: questionText });

  const restored = renderSelection();
  await expect(restored.checkManualJob()).resolves.toMatchObject({ status: 'unconfirmed' });
  expect(client.post).toHaveBeenCalledTimes(1);
  expect(client.get).toHaveBeenCalledWith('/reviews/7/questions', {
    signal: expect.any(AbortSignal),
  });
  expect(setQueryData).toHaveReturnedWith([createdQuestion]);
  expect(readManualAttempt('7')).toBeNull();
});

it('loads a previously accepted create from session storage and does not duplicate the saved row', async () => {
  const saved = new Map([['sona:manual-question:7', JSON.stringify({ jobId, questionId: null })]]);
  vi.stubGlobal('sessionStorage', {
    getItem: (key) => saved.get(key),
    setItem: (key, value) => saved.set(key, value),
    removeItem: (key) => saved.delete(key),
  });
  expect(readManualAttempt('8')).toBeNull();
  client.get
    .mockResolvedValueOnce(payload({ jobId, status: 'SUCCEEDED', questionId: 9 }))
    .mockResolvedValueOnce(payload(serverQuestion));

  const restored = renderSelection([createdQuestion]);
  await expect(restored.checkManualJob()).resolves.toEqual({ status: 'success' });
  expect(client.post).not.toHaveBeenCalled();
  expect(setQueryData).toHaveReturnedWith([createdQuestion]);
  expect(saved.size).toBe(0);
});
