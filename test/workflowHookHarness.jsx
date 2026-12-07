import {
  QueryClient,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, vi } from 'vitest';

vi.mock('@tanstack/react-query', async (original) => ({
  ...(await original()),
  useQuery: vi.fn(),
  useMutation: vi.fn(),
  useQueryClient: vi.fn(),
  useIsMutating: vi.fn(),
}));

let client;

const reviewId = '31';

const experimentId = '8';

const selected = { questionId: 16, status: 'SELECTED', referenceAnswer: 'A' };

const approved = { ...selected, status: 'APPROVED', referenceAnswer: 'B' };

const review = { reviewId: 31, currentStep: 'ANSWER_APPROVE' };

const signal = new AbortController().signal;

beforeEach(() => {
  vi.resetAllMocks();
  client = new QueryClient();
  useQueryClient.mockReturnValue(client);
  useIsMutating.mockReturnValue(0);
  useQuery.mockReturnValue({});
  useMutation.mockImplementation((options) => ({
    mutateAsync: (input) => client.getMutationCache().build(client, options).execute(input),
    reset: vi.fn(),
  }));
});

function readHook(callback) {
  let result;
  function Harness() {
    result = callback();
    return null;
  }
  renderToStaticMarkup(<Harness />);
  return result;
}

function queryEnding(...suffix) {
  return useQuery.mock.calls
    .map(([options]) => options)
    .findLast(({ queryKey }) =>
      suffix.every((piece, index) => queryKey.at(index - suffix.length) === piece),
    );
}

export {
  client,
  reviewId,
  experimentId,
  selected,
  approved,
  review,
  signal,
  readHook,
  queryEnding,
};
