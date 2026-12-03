import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import client from '@/api/client';
import { useQuestionSelection } from './useQuestionSelection';

vi.mock('@tanstack/react-query', () => ({
  useMutation: vi.fn(),
  useQuery: vi.fn(),
  useQueryClient: vi.fn(),
}));

vi.mock('@/api/client', () => ({
  default: { post: vi.fn(), patch: vi.fn() },
}));

const questionText = '감액기간 중 수술보험금의 지급률은 몇 %인가요?';
const createdQuestion = { id: 9, text: questionText, type: 'MANUAL', status: 'DRAFT' };
const listKey = ['question-selection', '7', 'server', 'list'];
const setQueryData = vi.fn();

function renderSelection(questions = []) {
  useQuery.mockReturnValue({ isSuccess: true, isFetchedAfterMount: true, data: questions });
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
  useQueryClient.mockReturnValue({ setQueryData });
});

it('posts a trimmed numeric question and populates the draft from the returned ID', async () => {
  client.post.mockResolvedValue({ data: { data: { questionId: 9 } } });
  const { submitCustom } = renderSelection();

  await expect(submitCustom(`  ${questionText}  `)).resolves.toEqual({ status: 'success' });

  expect(client.post).toHaveBeenCalledExactlyOnceWith(
    '/reviews/7/questions',
    { questionText },
    { signal: expect.any(AbortSignal), timeout: 120_000 },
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
    { signal: expect.any(AbortSignal), timeout: 120_000 },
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
  client.post.mockRejectedValue({ code: 'QUESTION_VALIDATION_FAILED', message });
  const { submitCustom } = renderSelection();

  await expect(submitCustom(questionText)).resolves.toMatchObject({ status: 'invalid', message });
  expect(setQueryData).not.toHaveBeenCalled();
});
