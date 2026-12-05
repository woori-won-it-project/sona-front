import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createRegistrationSubmission,
  documentReviewKey,
  documentReviewPath,
  documentSize,
  hasRequiredDocuments,
  registrationFailure,
  reviewDocuments,
  serverMismatchMessage,
  validateDocumentFiles,
} from './documentRegistrationState';

const makePdf = (name) =>
  new File(['%PDF-1.4'], name, { type: 'application/pdf', lastModified: 1 });
const files = { policy: makePdf('terms.pdf'), summary: makePdf('guide.pdf') };
afterEach(() => vi.unstubAllGlobals());

describe('document registration state', () => {
  it('requires both documents and one nonempty PDF per field', () => {
    expect(hasRequiredDocuments({ policy: files.policy })).toBe(false);
    expect(hasRequiredDocuments(files)).toBe(true);
    expect(validateDocumentFiles([new File(['x'], 'sample.txt')])).toBe('type');
    expect(validateDocumentFiles([new File(['x'], 'sample.pdf', { type: 'text/plain' })])).toBe(
      'type',
    );
    expect(validateDocumentFiles([new File([], 'sample.pdf')])).toBe('empty');
    expect(validateDocumentFiles([files.policy, files.summary])).toBe('count');
    expect(validateDocumentFiles([files.policy], files.policy)).toBe('duplicate');
    expect(validateDocumentFiles([files.summary], files.policy)).toBeNull();
  });

  it.each(['policy', 'summary'])('accepts up to 50 MB in the %s field', (kind) => {
    const atLimit = {
      name: kind === 'policy' ? '약관.PDF' : '상품설명서.PDF',
      type: 'application/pdf',
      size: 50 * 1024 ** 2,
    };
    expect(validateDocumentFiles([atLimit], undefined, kind)).toBeNull();
    expect(validateDocumentFiles([{ ...atLimit, size: atLimit.size + 1 }], undefined, kind)).toBe(
      'size',
    );
  });

  it('restores file names and byte sizes from the review and scopes the cache and route by ID', () => {
    const review = {
      reviewId: 37,
      documents: [
        { documentType: 'TERMS', filename: 'saved-terms.pdf', fileSize: 2048 },
        { documentType: 'PRODUCT_GUIDE', filename: 'saved-guide.pdf', fileSize: 1048576 },
      ],
    };
    expect(reviewDocuments(review)).toEqual({
      policy: { name: 'saved-terms.pdf', size: 2048 },
      summary: { name: 'saved-guide.pdf', size: 1048576 },
    });
    expect(documentSize(2048)).toBe('2 KB');
    expect(documentSize(1048576)).toBe('1 MB');
    expect(documentReviewKey(37, false)).toEqual(documentReviewKey('37', false));
    expect(documentReviewKey(37, true)).not.toEqual(documentReviewKey(37, false));
    expect(documentReviewPath(review.reviewId, '?mock=1')).toBe('/documents/37?mock=1');
  });

  it('sends both files once, waits for the saved ID after 100%, and blocks resubmission', async () => {
    const submission = createRegistrationSubmission();
    const response = Promise.withResolvers();
    const onProgress = vi.fn();
    const createReview = vi.fn((request) => {
      request.onProgress(100);
      return response.promise;
    });
    const request = { files, createReview, onProgress };
    const pending = submission.submit(request);

    await vi.waitFor(() => expect(createReview).toHaveBeenCalledTimes(1));
    expect(onProgress).toHaveBeenCalledWith(100);
    expect(submission.isPending()).toBe(true);
    await expect(submission.submit(request)).resolves.toBeNull();
    response.resolve({ reviewId: 125 });
    await expect(pending).resolves.toEqual({ reviewId: 125 });
    await expect(submission.submit(request)).resolves.toBeNull();
    expect(createReview).toHaveBeenCalledExactlyOnceWith({
      files,
      signal: expect.any(AbortSignal),
      onProgress,
    });
  });

  it('allows manual retry for confirmed file rejection and locks unconfirmed registration', async () => {
    const storage = new Map();
    vi.stubGlobal('sessionStorage', {
      getItem: (key) => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    });
    const submission = createRegistrationSubmission('response-loss-test');
    const createReview = vi
      .fn()
      .mockRejectedValueOnce({ status: 413, code: 'FILE_TOO_LARGE' })
      .mockRejectedValueOnce({ status: null, code: 'ERR_NETWORK' });
    const request = { files, createReview, onProgress: vi.fn() };

    await expect(submission.submit(request)).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' });
    await expect(submission.submit(request)).rejects.toMatchObject({ code: 'ERR_NETWORK' });
    await expect(submission.submit(request).catch(registrationFailure)).resolves.toEqual({
      uncertain: true,
      message:
        '앞서 이 파일로 보낸 등록 요청의 응답을 확인하지 못했어요. 검수 목록에서 새 검수가 생겼는지 확인해 주세요.',
    });
    vi.resetModules();
    const reloaded = await import('./documentRegistrationState');
    const reopened = reloaded.createRegistrationSubmission('response-loss-test');
    await expect(reopened.submit(request)).rejects.toMatchObject({
      code: 'REGISTRATION_PREVIOUS_ATTEMPT_UNCONFIRMED',
    });
    expect(createReview).toHaveBeenCalledTimes(2);
    expect(storage.size).toBe(1);
    expect([...storage.keys()][0]).not.toContain('terms.pdf');
    createReview.mockResolvedValueOnce({ reviewId: 501 });
    await expect(
      reopened.submit({
        ...request,
        files: { ...files, summary: makePdf('different.pdf') },
      }),
    ).resolves.toEqual({ reviewId: 501 });
    expect(storage.size).toBe(1);
  });

  it.each([
    { code: 'ERR_NETWORK' },
    { code: 'ECONNABORTED' },
    { code: 'REGISTRATION_UNCONFIRMED' },
    { status: 500, code: 'INTERNAL_ERROR' },
  ])('shows the initial unconfirmed result for $code', (error) => {
    expect(registrationFailure(error)).toEqual({
      uncertain: true,
      message:
        '파일 등록 응답을 확인하지 못했어요. 검수 목록에서 새 검수가 생겼는지 확인해 주세요.',
    });
  });

  it.each(['FILE_TOO_LARGE', 'INVALID_FILE_TYPE', 'REQUIRED_DOCUMENT_MISSING'])(
    'shows a file error for %s',
    (code) =>
      expect(registrationFailure({ code })).toEqual({
        uncertain: false,
        message: expect.any(String),
      }),
  );

  it('keeps the upload limit reported by the server and classifies HTTP 413 as a rejection', () => {
    const message = '파일은 20MB 이하만 올릴 수 있습니다.';
    expect(registrationFailure({ status: 413, code: 'FILE_TOO_LARGE', message })).toEqual({
      uncertain: false,
      message,
    });
    expect(registrationFailure({ status: 413 })).toMatchObject({ uncertain: false });
  });

  it('aborts pending work on exit and ignores a late success', async () => {
    const submission = createRegistrationSubmission('aborted-registration');
    const response = Promise.withResolvers();
    const createReview = vi.fn(() => response.promise);
    const pending = submission.submit({ files, createReview, onProgress: vi.fn() });
    await vi.waitFor(() => expect(createReview).toHaveBeenCalledTimes(1));
    submission.abort();
    expect(createReview.mock.calls[0][0].signal.aborted).toBe(true);
    response.resolve({ reviewId: 125 });
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('약관·상품설명서 칸 바꿔 넣기 막기', () => {
  it('약관 칸의 상품요약서, 상품설명서 칸의 약관을 막는다', () => {
    expect(validateDocumentFiles([makePdf('상품요약서_암보험.pdf')], undefined, 'policy')).toBe(
      'mismatch',
    );
    expect(validateDocumentFiles([makePdf('통합약관_암보험.pdf')], undefined, 'summary')).toBe(
      'mismatch',
    );
  });

  it('칸에 맞는 단어가 이름에 있으면 허용한다', () => {
    expect(validateDocumentFiles([makePdf('통합약관.pdf')], undefined, 'policy')).toBeNull();
    expect(validateDocumentFiles([makePdf('상품설명서.pdf')], undefined, 'summary')).toBeNull();
    expect(
      validateDocumentFiles([makePdf('설명서_약관포함.pdf')], undefined, 'summary'),
    ).toBeNull();
  });

  it('칸에 맞는 단어가 없는 파일(보험 문서가 아닌 파일 포함)은 막는다', () => {
    expect(validateDocumentFiles([makePdf('guide.pdf')], undefined, 'policy')).toBe('mismatch');
    expect(
      validateDocumentFiles([makePdf('[고급인공지능] 11주차 강의 자료.pdf')], undefined, 'summary'),
    ).toBe('mismatch');
    expect(
      validateDocumentFiles([makePdf('2_최종결과물_소상공인 대출.pdf')], undefined, 'policy'),
    ).toBe('mismatch');
  });

  it('자모가 나뉜 맥 파일명도 같은 규칙으로 본다', () => {
    const nfd = '통합약관.pdf'.normalize('NFD');
    expect(validateDocumentFiles([makePdf(nfd)], undefined, 'summary')).toBe('mismatch');
  });

  it('서버 거절 코드를 같은 안내로 보여준다', () => {
    expect(registrationFailure({ code: 'DOCUMENT_SLOT_MISMATCH' })).toEqual({
      uncertain: false,
      message:
        "보험약관 칸에는 이름에 '약관'이 들어간 파일을, 상품설명서 칸에는 '설명서'·'요약서'가 들어간 파일을 첨부해 주세요.",
    });
  });

  it('다른 상품이라는 서버 거절은 상품명이 든 서버 문구를 그대로 보여준다', () => {
    const message =
      '보험약관과 상품설명서가 같은 상품인지 확인해 주세요. 약관: 무배당엔젤 New독특한암치료보험(갱신형) / 설명서: 무배당우리WON하는암보험';
    expect(registrationFailure({ code: 'DOCUMENT_PRODUCT_MISMATCH', message })).toEqual({
      uncertain: false,
      message,
    });
    expect(serverMismatchMessage({ code: 'DOCUMENT_PRODUCT_MISMATCH', message })).toBe(message);
    expect(serverMismatchMessage({ code: 'DOCUMENT_PRODUCT_MISMATCH', message: ' ' })).toBe(
      '보험약관과 상품설명서가 같은 상품인지 확인해 주세요.',
    );
    expect(serverMismatchMessage({ code: 'DOCUMENT_SLOT_MISMATCH', message: '서버 문구' })).toBe(
      "보험약관 칸에는 이름에 '약관'이 들어간 파일을, 상품설명서 칸에는 '설명서'·'요약서'가 들어간 파일을 첨부해 주세요.",
    );
    expect(serverMismatchMessage({ code: 'INVALID_INPUT' })).toBeNull();
  });
});
