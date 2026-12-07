import {
  client,
  reviewId,
  experimentId,
  signal,
  readHook,
  queryEnding,
} from '../../test/workflowHookHarness';
import { useQuery } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { documentRevisionApi, REVISION_POLL_MS } from '@/api/documentRevision';
import { useDocumentRevision, useRevisionQuestion } from './useDocumentRevision';

vi.mock('@/api/documentRevision', async (original) => ({
  ...(await original()),
  documentRevisionApi: {
    getContext: vi.fn(),
    getDetail: vi.fn(),
    generate: vi.fn(),
    generateBulk: vi.fn(),
  },
}));

describe('설명문 수정 제안', () => {
  const scope = { reviewId, experimentId };
  const original = '보험금 지급 기준은 계약 조건에 따라 정합니다.';

  it('최신 목록으로 일괄 대상을 좁히고 실패한 작업의 ID를 인계한다', async () => {
    const hook = readHook(() => useDocumentRevision(scope));
    documentRevisionApi.getContext.mockResolvedValue({
      questions: [
        { questionId: '16', generationStatus: 'FAILED' },
        { questionId: '17', generationStatus: 'FAILED' },
        { questionId: '18', generating: true },
      ],
    });
    documentRevisionApi.getDetail
      .mockResolvedValueOnce({ state: 'failed', jobId: 'previous', original })
      .mockResolvedValueOnce({ state: 'processing' });
    documentRevisionApi.generateBulk.mockResolvedValue([{ questionId: '16', outcome: 'ACCEPTED' }]);
    const candidates = ['16', '17', '18', '19'].map((questionId) => ({ questionId }));
    await hook.generateBulk(candidates);
    expect(documentRevisionApi.generateBulk).toHaveBeenCalledExactlyOnceWith({
      ...scope,
      items: [{ questionId: 16, failedJobId: 'previous' }],
    });
    expect(documentRevisionApi.getDetail.mock.calls.map(([{ questionId }]) => questionId)).toEqual([
      '16',
      '17',
    ]);
    const context = queryEnding('context');
    expect(
      context.refetchInterval({ state: { data: { questions: [{ generating: true }] } } }),
    ).toBe(REVISION_POLL_MS);
    expect(
      context.refetchInterval({ state: { data: { questions: [{ generating: false }] } } }),
    ).toBe(false);
  });

  it('개별 문항 생성은 중복 호출을 묶고 접수 결과를 문항별 캐시에 반영한다', async () => {
    const detail = { state: 'ready', original };
    useQuery.mockReturnValue({ isSuccess: true, data: detail });
    documentRevisionApi.getDetail.mockResolvedValue(detail);
    const accepted = { state: 'processing', jobId: 'current' };
    documentRevisionApi.generate.mockResolvedValue(accepted);
    const hook = readHook(() => useRevisionQuestion(useDocumentRevision(scope), '16'));
    const options = queryEnding('question', '16');
    expect(hook.ready).toBe(true);
    await expect(options.queryFn({ signal })).resolves.toEqual(detail);
    await Promise.all([hook.generate(), hook.generate()]);
    expect(documentRevisionApi.generate).toHaveBeenCalledExactlyOnceWith({
      ...scope,
      questionId: '16',
    });
    expect(client.getQueryData(options.queryKey)).toEqual(accepted);
    expect(options.refetchInterval({ state: { data: accepted } })).toBe(REVISION_POLL_MS);
    expect(options.refetchInterval({ state: { data: { state: 'saved' } } })).toBe(false);
  });
});
