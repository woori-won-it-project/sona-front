import { reviewId, experimentId, readHook } from '../../test/workflowHookHarness';
import { useMutation, useQuery } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { documentRevisionApi } from '@/api/documentRevision';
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

describe('수정 제안 쓰기 결과 복구', () => {
  it('응답이 유실되면 재생성을 막고 서버가 저장된 상태를 확인한 뒤 오류를 해제한다', async () => {
    const reset = vi.fn();
    const refetch = vi
      .fn()
      .mockResolvedValueOnce({ isSuccess: true, data: { state: 'ready' } })
      .mockResolvedValueOnce({ isSuccess: true, data: { state: 'saved' } });
    useQuery.mockImplementation(({ queryKey }) =>
      queryKey.at(-1) === '16'
        ? {
            isSuccess: true,
            data: { state: 'ready', original: { text: '보장 개시일을 확인하세요.' } },
            refetch,
          }
        : {},
    );
    useMutation.mockImplementation(({ mutationKey }) =>
      mutationKey.at(-1) === 'generate'
        ? { isError: true, error: { code: 'ERR_NETWORK' }, reset }
        : {},
    );
    const hook = readHook(() =>
      useRevisionQuestion(useDocumentRevision({ reviewId, experimentId }), '16'),
    );
    expect(hook.uncertain).toBe(true);
    expect(hook.ready).toBe(false);
    await hook.generate();
    expect(documentRevisionApi.generate).not.toHaveBeenCalled();
    await hook.check();
    expect(reset).not.toHaveBeenCalled();
    await hook.check();
    expect(reset).toHaveBeenCalledOnce();
    expect(refetch).toHaveBeenNthCalledWith(2, { cancelRefetch: false });
  });

  it('일괄 요청에 오류가 남아 있으면 재요청을 막고 목록 읽기가 성공한 뒤 해제한다', async () => {
    const reset = vi.fn();
    const mutateAsync = vi.fn();
    const refetch = vi.fn().mockResolvedValue({ isSuccess: true });
    useMutation.mockReturnValue({ isError: true, reset, mutateAsync });
    useQuery.mockReturnValue({ refetch });
    const hook = readHook(() => useDocumentRevision({ reviewId, experimentId }));
    await hook.generateBulk([{ questionId: '16' }]);
    expect(mutateAsync).not.toHaveBeenCalled();
    await hook.checkBulk();
    expect(refetch).toHaveBeenCalledExactlyOnceWith({ cancelRefetch: false });
    expect(reset).toHaveBeenCalledOnce();
  });
});
