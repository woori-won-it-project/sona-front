import { client, reviewId, review, signal, readHook } from '../../test/workflowHookHarness';
import { useQuery } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { documentRegistrationApi } from '@/api/documentRegistration';
import { useDocumentRegistration } from './useDocumentRegistration';

vi.mock('@/api/documentRegistration', () => ({
  documentRegistrationApi: { getReview: vi.fn(), createReview: vi.fn() },
}));

describe('문서 등록 요청', () => {
  const file = (name) => new File(['%PDF-1.7'], name, { type: 'application/pdf' });

  it('저장된 문서로 복원하면 서버에서 조회하고 읽기 전용으로 유지한다', async () => {
    const data = {
      ...review,
      currentStep: 'DOC_UPLOAD',
      documents: [{ documentId: 2, documentType: 'PRODUCT_GUIDE', filename: '저장설명서.pdf' }],
    };
    useQuery.mockReturnValue({ isSuccess: true, data });
    documentRegistrationApi.getReview.mockResolvedValue(data);
    const hook = readHook(() => useDocumentRegistration({ reviewId }));
    await expect(useQuery.mock.calls[0][0].queryFn({ signal })).resolves.toEqual(data);
    expect(documentRegistrationApi.getReview).toHaveBeenCalledExactlyOnceWith({ reviewId, signal });
    expect(hook.locked).toBe(true);
    expect(hook.documents.summary.name).toBe('저장설명서.pdf');
    expect(hook.isSavedDocument('summary')).toBe(true);
    await expect(hook.register()).resolves.toBeNull();
  });

  it('두 파일을 선택한 후에만 종류별 원본 File을 등록하고 결과를 검수 캐시에 저장한다', async () => {
    const summary = file('신규설명서.pdf');
    const policy = file('신규약관.pdf');
    let attached = false;
    const hook = readHook(() => {
      const registration = useDocumentRegistration({});
      if (!attached) {
        attached = true;
        registration.attach('summary', [summary]);
        registration.attach('policy', [policy]);
      }
      return registration;
    });
    const data = { ...review, currentStep: 'DOC_UPLOAD' };
    documentRegistrationApi.createReview.mockResolvedValue(data);
    expect(hook.canRegister).toBe(true);
    await expect(hook.register()).resolves.toEqual(data);
    expect(documentRegistrationApi.createReview).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ files: { summary, policy } }),
    );
    expect(client.getQueriesData({}).map(([, value]) => value)).toContainEqual(data);
  });

  it('파일 형식 오류를 지정한 문서에 표시하고 등록 요청을 보내지 않는다', async () => {
    let attached = false;
    const hook = readHook(() => {
      const registration = useDocumentRegistration({});
      if (!attached) {
        attached = true;
        registration.attach('policy', [file('상품설명서.pdf')]);
      }
      return registration;
    });
    expect(hook.errors.policy).toBe('mismatch');
    expect(hook.documents.policy).toBeUndefined();
    await expect(hook.register()).resolves.toBeNull();
    expect(documentRegistrationApi.createReview).not.toHaveBeenCalled();
  });
});
