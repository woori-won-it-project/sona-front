import { getNumericReview, numericReviewTitle, updateNumericReview } from './numericReview';

function wait(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, milliseconds);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

const failures = {
  'upload-error': { status: 415, code: 'INVALID_FILE_TYPE' },
  'save-error': { status: 400, code: 'INVALID_INPUT' },
  unreadable: { status: 400, code: 'INVALID_INPUT' },
  encrypted: { status: 400, code: 'INVALID_INPUT' },
  'file-too-large': { status: 413, code: 'FILE_TOO_LARGE' },
  'required-document-missing': { status: 409, code: 'REQUIRED_DOCUMENT_MISSING' },
};

let nextReviewId = 2;
const mockSequenceKey = 'sona:mock-review-next-id';

function allocateMockReviewId() {
  try {
    const stored = Number(globalThis.sessionStorage?.getItem(mockSequenceKey));
    if (Number.isSafeInteger(stored) && stored > nextReviewId) nextReviewId = stored;
    globalThis.sessionStorage?.setItem(mockSequenceKey, String(nextReviewId + 1));
  } catch {
    // Session storage is optional for local previews.
  }
  return nextReviewId++;
}

const reviews = new Map([
  [
    1,
    {
      reviewId: 1,
      title: '예시 상품설명서.pdf',
      status: 'IN_PROGRESS',
      currentStep: 'DOC_UPLOAD',
      documents: [
        {
          documentId: 1,
          documentType: 'TERMS',
          filename: '예시 보험약관.pdf',
          version: 1,
          fileSize: 2048,
        },
        {
          documentId: 2,
          documentType: 'PRODUCT_GUIDE',
          filename: '예시 상품설명서.pdf',
          version: 1,
          fileSize: 4096,
        },
      ],
    },
  ],
]);

// Review 103 is seeded by the review-home preview, outside the upload list.
const questionPreview = {
  reviewId: 103,
  title: '예시 검증 문서.pdf',
  status: 'IN_PROGRESS',
  currentStep: 'QUESTION_SELECT',
  documents: [
    {
      documentId: 205,
      documentType: 'TERMS',
      filename: '예시 보험약관.pdf',
      version: 1,
      fileSize: 2048,
    },
    {
      documentId: 206,
      documentType: 'PRODUCT_GUIDE',
      filename: '예시 검증 문서.pdf',
      version: 1,
      fileSize: 4096,
    },
  ],
};

const analyzingPreview = {
  reviewId: 10005,
  status: 'IN_PROGRESS',
  currentStep: 'ANALYZING',
};

const previewDetails = new Map([
  [questionPreview.reviewId, questionPreview],
  [analyzingPreview.reviewId, analyzingPreview],
]);

// Development only. Retain metadata for detail navigation within this browser session.
export function createMockDocumentRegistrationApi(scenario) {
  let failed = false;

  return {
    listReviews: () => [...reviews.values()],
    removeReview: (reviewId) => reviews.delete(reviewId),
    async getReview({ reviewId, signal }) {
      await wait(120, signal);
      const id = Number(reviewId);
      const saved = getNumericReview(id);
      const review =
        reviews.get(id) ??
        previewDetails.get(id) ??
        (saved.registered
          ? {
              reviewId: id,
              title: numericReviewTitle,
              status: 'IN_PROGRESS',
              currentStep: 'DOC_UPLOAD',
              documents: saved.documents,
            }
          : null);
      if (!review) throw { status: 404, code: 'NOT_FOUND' };
      return review;
    },

    async createReview({ files, signal, onProgress }) {
      for (const progress of [0, 25, 50, 75, 100]) {
        await wait(180, signal);
        onProgress(progress);
      }
      await wait(400, signal);
      if (!failed && Object.hasOwn(failures, scenario)) {
        failed = true;
        throw failures[scenario];
      }
      const reviewId = allocateMockReviewId();
      const documents = [
        ['TERMS', files.policy],
        ['PRODUCT_GUIDE', files.summary],
      ].map(([documentType, file], index) => ({
        documentId: reviewId * 2 - 1 + index,
        documentType,
        filename: file.name,
        version: 1,
        fileSize: file.size,
      }));
      const review = {
        reviewId,
        title: scenario === 'numeric' ? numericReviewTitle : files.summary.name,
        status: 'IN_PROGRESS',
        currentStep: 'DOC_UPLOAD',
        documents,
      };
      reviews.set(reviewId, review);
      if (scenario === 'numeric') {
        updateNumericReview(reviewId, {
          registered: true,
          document: files.summary.name,
          documents,
        });
      }
      if (scenario === 'response-lost') throw { status: null, code: 'ERR_NETWORK' };
      return review;
    },
  };
}
