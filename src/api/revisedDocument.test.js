import { beforeEach, describe, expect, it, vi } from 'vitest';
import client from './client';
import { getRevisedDocumentContext, registerRevisedDocument } from './revisedDocument';

vi.mock('./client', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
const scope = { reviewId: '31', experimentId: '7' };
beforeEach(() => vi.resetAllMocks());

describe('수정 문서 API 계약 (응답 대역)', () => {
  it('검수와 진입 실험을 조회하되 최신 문서를 최초 원본으로 오인하지 않는다', async () => {
    const signal = new AbortController().signal;
    client.get.mockImplementation(async (path) => ({
      data: {
        data:
          path === '/reviews/31'
            ? { reviewId: 31, productName: '테스트 상품', documents: [{ version: 4 }] }
            : { reviewId: 31, experimentId: 7 },
      },
    }));
    await expect(getRevisedDocumentContext({ ...scope, signal })).resolves.toEqual({
      productName: '테스트 상품',
      available: false,
    });
    expect(client.get).toHaveBeenCalledWith('/reviews/31', { signal });
    expect(client.get).toHaveBeenCalledWith('/experiments/7/report', { signal });
    expect(client.post).not.toHaveBeenCalled();
  });
  it.each([
    { reviewId: 32, experimentId: 7 },
    { reviewId: 31, experimentId: 8 },
  ])('다른 문맥의 응답을 거부한다: %j', async (report) => {
    client.get
      .mockResolvedValueOnce({ data: { data: {} } })
      .mockResolvedValueOnce({ data: { data: report } });
    await expect(getRevisedDocumentContext(scope)).rejects.toMatchObject({
      code: 'REVISION_CONTEXT_MISMATCH',
    });
  });
  it.each(['REVIEW_NOT_FOUND', 'EXPERIMENT_NOT_FOUND', 'UNAUTHORIZED', 'NETWORK_ERROR'])(
    '조회 오류를 유지한다: %s',
    async (code) => {
      client.get.mockRejectedValue({ code });
      await expect(getRevisedDocumentContext(scope)).rejects.toMatchObject({ code });
      expect(client.post).not.toHaveBeenCalled();
    },
  );
  it('등록 어댑터는 단일 multipart를 전송하고 서버 ID와 버전을 반환한다', async () => {
    const file = new File(['test fixture'], 'filename_V99.pdf');
    const result = { documentId: 80, version: 3 };
    client.post.mockImplementation(async (path, body) => {
      expect(path).toBe('/reviews/31/documents');
      expect([...body.entries()]).toEqual([
        ['documentType', 'PRODUCT_GUIDE'],
        ['files', file],
      ]);
      return { data: { data: result } };
    });
    await expect(registerRevisedDocument({ reviewId: '31', file })).resolves.toEqual(result);
    expect(client.post).toHaveBeenCalledTimes(1);
    expect(file.name).toBe('filename_V99.pdf');
  });
  it.each([{}, { documentId: 1 }, { documentId: 1, version: -1 }, { documentId: 1, version: 0 }])(
    '불완전한 등록 성공 응답을 확정하지 않는다: %j',
    async (result) => {
      client.post.mockResolvedValue({ data: { data: result } });
      await expect(
        registerRevisedDocument({ reviewId: '31', file: new File(['x'], 'a.pdf') }),
      ).rejects.toMatchObject({ code: 'REGISTRATION_UNCONFIRMED' });
    },
  );
  it('응답 유실 시 자동 생성 재시도를 하지 않는다', async () => {
    client.post.mockRejectedValue({ code: 'NETWORK_ERROR' });
    await expect(
      registerRevisedDocument({ reviewId: '31', file: new File(['x'], 'a.pdf') }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    expect(client.post).toHaveBeenCalledTimes(1);
  });
});
