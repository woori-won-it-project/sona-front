import { QueryClient } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { createMockReviewHomeApi } from '@/api/mocks/reviewHome';
import { clearDeletedReview, deleteReview } from './useReviewHome';

const target = { reviewId: 201, status: 'COMPLETED' };
const idle = () => false;

it.each(['delete-last', 'delete-not-found', 'delete-response-lost'])(
  'reconciles the list after one DELETE in %s',
  async (scenario) => {
    const api = createMockReviewHomeApi(scenario);
    const remove = vi.spyOn(api, 'remove');
    await deleteReview(api, target, idle);
    expect(remove).toHaveBeenCalledExactlyOnceWith(target.reviewId);
    expect((await api.list()).filter((row) => row.status === 'COMPLETED')).not.toContainEqual(
      expect.objectContaining(target),
    );
  },
);

it.each([
  ['delete-error', 409],
  ['delete-network-error', null],
])('preserves the review after %s', async (scenario, status) => {
  const api = createMockReviewHomeApi(scenario);
  const remove = vi.spyOn(api, 'remove');
  await expect(deleteReview(api, target, idle)).rejects.toMatchObject({ status });
  expect(remove).toHaveBeenCalledTimes(1);
  expect(await api.getReview(target)).toMatchObject(target);
});

it('reads fresh details and blocks writes when an experiment is active', async () => {
  const api = createMockReviewHomeApi('delete-active-experiment');
  const remove = vi.spyOn(api, 'remove');
  await expect(deleteReview(api, target, idle)).rejects.toHaveProperty('message');
  expect(remove).not.toHaveBeenCalled();
});

it('updates both lists and removes only the deleted review report caches', async () => {
  const client = new QueryClient();
  const home = ['review-home', 'server'];
  const history = ['report-entry', 'reviews'];
  const sibling = { reviewId: 202, status: 'COMPLETED' };
  const removed = [
    [...home, 'detail', 201],
    ['report-entry', 'latest', '201'],
    ['experiment-report', '201', '1', 'server'],
    ['analysis-report', '201', '2', 'server', 'responses'],
    ['report-versions', '201', '1', 'server'],
    ['experiment-comparison', '201', '1', '2', 'server'],
  ];
  const kept = [
    ['report-entry', 'latest', '202'],
    ['experiment-report', '201', '1', ['mock', null]],
    ['unrelated', '201'],
  ];
  for (const key of [home, history]) client.setQueryData(key, [target, sibling]);
  for (const key of [...removed, ...kept]) client.setQueryData(key, {});
  await clearDeletedReview(client, home, 201);
  for (const key of [home, history]) {
    expect(client.getQueryData(key)).toEqual([sibling]);
    expect(client.getQueryState(key).isInvalidated).toBe(true);
  }
  for (const key of removed) expect(client.getQueryData(key)).toBeUndefined();
  for (const key of kept) expect(client.getQueryData(key)).toEqual({});
  client.clear();
});
