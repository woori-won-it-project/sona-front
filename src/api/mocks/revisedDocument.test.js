import { describe, expect, it } from 'vitest';
import { getMockRevisedContext } from './revisedDocument';

describe('10.1 원본 조회 목데이터', () => {
  it('원본과 첫 수정 예정 버전을 구분한다', async () => {
    const context = await getMockRevisedContext({ reviewId: '31', experimentId: '7' });
    expect(context.original.documentId).toBe('mock-31-original');
    expect(context.original.size).toBeGreaterThan(0);
    expect(context.nextVersion).toBe(2);
  });
  it('후속 버전 조회와 기존 목데이터 불변성을 확인한다', async () => {
    const scope = { reviewId: '31', experimentId: '7', scenario: 'versions' };
    const first = await getMockRevisedContext(scope);
    expect(first.nextVersion).toBe(3);
    first.original.name = 'local change';
    expect((await getMockRevisedContext(scope)).original.name).not.toBe('local change');
  });
  it('다른 검수의 원본 ID가 섞이지 않는다', async () => {
    const a = await getMockRevisedContext({ reviewId: '31' });
    const b = await getMockRevisedContext({ reviewId: '32' });
    expect(a.original.documentId).not.toBe(b.original.documentId);
  });
  it('조회 실패를 성공 원본으로 대체하지 않는다', async () => {
    await expect(
      getMockRevisedContext({ reviewId: '31', scenario: 'load-error' }),
    ).rejects.toMatchObject({ code: 'EXPERIMENT_NOT_FOUND' });
  });
});
