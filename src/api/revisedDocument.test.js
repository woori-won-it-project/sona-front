import { beforeEach, describe, expect, it, vi } from 'vitest';
import client from './client';
import {
  getRevisedDocumentContext,
  registerRevisedDocument,
  startRevisedExperiment,
} from './revisedDocument';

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
            ? { reviewId: 31, title: '테스트 상품', documents: [{ version: 4 }] }
            : path === '/reviews/31/experiments'
              ? []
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
  it('실서버: 상품설명서 최신 버전을 원본으로, 다음 버전 번호와 참여 인원을 돌려준다', async () => {
    client.get.mockImplementation(async (path) => ({
      data: {
        data:
          path === '/reviews/31'
            ? {
                reviewId: 31,
                title: 'WON 암보험',
                documents: [
                  { documentId: 1, documentType: 'TERMS', filename: 't.pdf', version: 1 },
                  {
                    documentId: 2,
                    documentType: 'PRODUCT_GUIDE',
                    filename: 'g1.pdf',
                    version: 1,
                    fileSize: 10,
                  },
                  {
                    documentId: 5,
                    documentType: 'PRODUCT_GUIDE',
                    filename: 'g2.pdf',
                    version: 2,
                    fileSize: 20,
                  },
                ],
              }
            : path === '/reviews/31/experiments'
              ? [{ experimentId: 7, roundNumber: 2, documentVersion: 2 }]
              : { reviewId: 31, experimentId: 7, roundNumber: 2, summary: { personaCount: 81 } },
      },
    }));
    await expect(getRevisedDocumentContext(scope)).resolves.toEqual({
      productName: 'WON 암보험',
      available: true,
      original: { documentId: 5, name: 'g2.pdf', size: 20, version: 2 },
      baseline: { roundNumber: 2, documentVersion: 2 },
      nextVersion: 3,
      participantCount: 81,
    });
  });
  it('이전 회차가 기준이면 최신 문서가 아니라 그 실험이 쓴 문서를 돌려준다 (이슈 #284)', async () => {
    const guide = (documentId, version) => ({
      documentId,
      documentType: 'PRODUCT_GUIDE',
      filename: `g${version}.pdf`,
      version,
      fileSize: version * 10,
    });
    client.get.mockImplementation(async (path) => ({
      data: {
        data:
          path === '/reviews/31'
            ? {
                reviewId: 31,
                title: 'WON 암보험',
                documents: [guide(2, 1), guide(5, 2), guide(8, 3)],
              }
            : path === '/reviews/31/experiments'
              ? [
                  { experimentId: 7, roundNumber: 1, documentVersion: 1 },
                  { experimentId: 9, roundNumber: 2, documentVersion: 3 },
                ]
              : { reviewId: 31, experimentId: 7, roundNumber: 1 },
      },
    }));
    const context = await getRevisedDocumentContext(scope);
    expect(context.original).toEqual({ documentId: 2, name: 'g1.pdf', size: 10, version: 1 });
    expect(context.baseline).toEqual({ roundNumber: 1, documentVersion: 1 });
    // 다음 버전 번호는 가장 최근 문서 다음
    expect(context.nextVersion).toBe(4);
  });
  it('기준 실험을 실험 목록에서 못 찾으면 최신 문서를 보이고 기준 정보는 비운다', async () => {
    client.get.mockImplementation(async (path) => ({
      data: {
        data:
          path === '/reviews/31'
            ? {
                reviewId: 31,
                title: 'WON 암보험',
                documents: [
                  { documentId: 5, documentType: 'PRODUCT_GUIDE', filename: 'g2.pdf', version: 2 },
                ],
              }
            : path === '/reviews/31/experiments'
              ? []
              : { reviewId: 31, experimentId: 7 },
      },
    }));
    const context = await getRevisedDocumentContext(scope);
    expect(context.original.version).toBe(2);
    expect(context.baseline).toBeNull();
  });
  it('실서버: 수정본을 등록한 뒤 이전 실험을 기준으로 재실험을 시작하고 인계 정보를 돌려준다', async () => {
    client.post.mockImplementation(async (path) =>
      path === '/reviews/31/documents'
        ? { data: { data: { documentId: 9, version: 2 } } }
        : { data: { data: { experimentId: 12, status: 'RUNNING' } } },
    );
    const file = new File(['%PDF-'], 'v2.pdf', { type: 'application/pdf' });
    await expect(startRevisedExperiment({ ...scope, file, participantCount: 81 })).resolves.toEqual(
      {
        experimentType: 'RERUN',
        reviewId: '31',
        experimentId: '12',
        documentVersion: '2',
        documentId: 9,
        parentExperimentId: '7',
        participantCount: 81,
      },
    );
    expect(client.post).toHaveBeenLastCalledWith(
      '/reviews/31/experiments',
      { experimentType: 'RERUN', parentExperimentId: 7 },
      { timeout: 120_000 },
    );
  });
  it('실서버: 수정본 등록 때 기준 실험을 함께 보내 서버가 저장 전에 검사하게 한다', async () => {
    client.post.mockImplementation(async (path) =>
      path === '/reviews/31/documents'
        ? { data: { data: { documentId: 9, version: 2 } } }
        : { data: { data: { experimentId: 12 } } },
    );
    await startRevisedExperiment({ ...scope, file: new File(['%PDF-'], 'v2.pdf') });
    const body = client.post.mock.calls[0][1];
    expect(body.get('parentExperimentId')).toBe('7');
  });
  it('실서버: 재실험 시작이 실패하면 등록한 문서를 오류에 붙이고, 그 문서로는 시작만 다시 한다', async () => {
    client.post
      .mockResolvedValueOnce({ data: { data: { documentId: 9, version: 2 } } })
      .mockRejectedValueOnce({ status: 409, code: 'REVIEW_PROCESSING' });
    const file = new File(['%PDF-'], 'v2.pdf');
    await expect(startRevisedExperiment({ ...scope, file })).rejects.toMatchObject({
      status: 409,
      registered: { documentId: 9, version: 2 },
    });
    client.post.mockClear();
    client.post.mockResolvedValueOnce({ data: { data: { experimentId: 12 } } });
    await expect(
      startRevisedExperiment({ ...scope, file, registered: { documentId: 9, version: 2 } }),
    ).resolves.toMatchObject({ experimentId: '12', documentVersion: '2' });
    expect(client.post).toHaveBeenCalledTimes(1);
    expect(client.post.mock.calls[0][0]).toBe('/reviews/31/experiments');
  });
  it('실서버: 수정본 등록이 실패하면 재실험을 시작하지 않는다', async () => {
    client.post.mockRejectedValueOnce({ status: 409, code: 'INVALID_REVIEW_STATUS' });
    const file = new File(['%PDF-'], 'v2.pdf', { type: 'application/pdf' });
    await expect(startRevisedExperiment({ ...scope, file })).rejects.toMatchObject({ status: 409 });
    expect(client.post).toHaveBeenCalledTimes(1);
  });
  it.each([
    { reviewId: 32, experimentId: 7 },
    { reviewId: 31, experimentId: 8 },
  ])('다른 문맥의 응답을 거부한다: %j', async (report) => {
    client.get
      .mockResolvedValueOnce({ data: { data: {} } })
      .mockResolvedValueOnce({ data: { data: report } })
      .mockResolvedValueOnce({ data: { data: [] } });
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
