export const requiredDocumentKinds = ['summary', 'policy'];
export const maxDocumentMegabytes = 50;
export const maxDocumentBytes = maxDocumentMegabytes * 1024 ** 2;

export function fileSizeError(maxMegabytes) {
  return `파일은 ${maxMegabytes}MB 이하만 첨부할 수 있어요. 용량을 줄인 PDF를 다시 선택해 주세요.`;
}

export const fileErrors = {
  type: 'PDF 형식의 파일만 첨부할 수 있어요. PDF로 저장한 뒤 다시 선택해 주세요.',
  size: fileSizeError(maxDocumentMegabytes),
  count: '한 번에 첨부할 수 있는 파일 수를 초과했어요. 파일을 나누어 첨부해 주세요.',
  duplicate: '이미 등록된 파일이에요.',
  empty: '내용이 있는 PDF 파일을 첨부해 주세요.',
  mismatch:
    "보험약관 칸에는 이름에 '약관'이 들어간 파일을, 상품설명서 칸에는 '설명서'·'요약서'가 들어간 파일을 첨부해 주세요.",
  productMismatch: '보험약관과 상품설명서가 같은 상품인지 확인해 주세요.',
};

/** 서버가 칸·상품이 맞지 않는다고 거절한 안내. 상품이 다르면 서버 문구(상품명 포함)를 그대로 보여준다 */
export function serverMismatchMessage(error) {
  if (error?.code === 'DOCUMENT_SLOT_MISMATCH') return fileErrors.mismatch;
  if (error?.code === 'DOCUMENT_PRODUCT_MISMATCH') {
    return typeof error.message === 'string' && error.message.trim()
      ? error.message
      : fileErrors.productMismatch;
  }
  return null;
}

// 서버와 같은 규칙: 약관 칸은 이름에 '약관', 상품설명서 칸은 '설명서'·'요약서'가 있어야 한다.
// 보험 문서가 아닌 파일(강의 자료 등)도 여기서 막힌다 (맥 파일명은 NFC 로 합쳐서 본다)
export function isTermsName(filename) {
  return String(filename ?? '')
    .normalize('NFC')
    .includes('약관');
}

export function isGuideName(filename) {
  const name = String(filename ?? '').normalize('NFC');
  return name.includes('설명서') || name.includes('요약서');
}

const allowedPdfTypes = new Set(['', 'application/pdf', 'application/octet-stream']);

/** kind: 'policy'(약관 칸) · 'summary'(상품설명서 칸). 주면 이름에 칸에 맞는 단어가 없는 파일을 막는다 */
export function validateDocumentFiles(files, attached, kind, maxBytes = maxDocumentBytes) {
  if (files.length !== 1) return 'count';
  const [file] = files;
  if (!/\.pdf$/i.test(file.name) || !allowedPdfTypes.has(file.type)) return 'type';
  if (file.size > maxBytes) return 'size';
  if (!file.size) return 'empty';
  if (kind === 'policy' && !isTermsName(file.name)) return 'mismatch';
  if (kind === 'summary' && !isGuideName(file.name)) return 'mismatch';
  if (
    attached?.name === file.name &&
    attached.size === file.size &&
    attached.lastModified === file.lastModified
  ) {
    return 'duplicate';
  }
  return null;
}

export function reviewDocuments(review) {
  const kinds = { TERMS: 'policy', PRODUCT_GUIDE: 'summary' };
  const documents = {};
  for (const { documentType, filename, fileSize } of review?.documents ?? []) {
    if (Object.hasOwn(kinds, documentType)) {
      documents[kinds[documentType]] = { name: filename, size: fileSize };
    }
  }
  return documents;
}

export function documentReviewKey(reviewId, mock) {
  return ['document-registration', mock ? 'mock' : 'server', String(reviewId)];
}

export function documentReviewPath(reviewId, search = '') {
  return '/documents/' + encodeURIComponent(reviewId) + search;
}

export function hasRequiredDocuments(documents) {
  return requiredDocumentKinds.every((kind) => Boolean(documents[kind]));
}

const registrationErrors = {
  INVALID_FILE_TYPE: fileErrors.type,
  REQUIRED_DOCUMENT_MISSING: '보험약관과 상품설명서를 모두 첨부해 주세요.',
  DOCUMENT_SLOT_MISMATCH: fileErrors.mismatch,
  INVALID_INPUT: '첨부한 PDF를 확인한 뒤 다시 시도해 주세요.',
  UNAUTHORIZED: '로그인한 뒤 다시 시도해 주세요.',
  INVALID_CSRF_TOKEN: '로그인 연결을 확인한 뒤 다시 시도해 주세요.',
};

const pendingRegistrationCode = 'REGISTRATION_PREVIOUS_ATTEMPT_UNCONFIRMED';

export function registrationFailure(error) {
  if (error?.code === pendingRegistrationCode) {
    return {
      uncertain: true,
      message:
        '앞서 이 파일로 보낸 등록 요청의 응답을 확인하지 못했어요. 검수 목록에서 새 검수가 생겼는지 확인해 주세요.',
    };
  }
  if (error?.code === 'REGISTRATION_GUARD_UNAVAILABLE') {
    return {
      uncertain: false,
      message: '등록을 준비하지 못했어요. HTTPS 또는 로컬 개발 주소에서 다시 시도해 주세요.',
    };
  }
  const mismatch = serverMismatchMessage(error);
  if (mismatch) return { uncertain: false, message: mismatch };
  if (error?.code === 'FILE_TOO_LARGE' || error?.status === 413) {
    return {
      uncertain: false,
      message:
        (error.code === 'FILE_TOO_LARGE' && error.message?.trim()) ||
        '서버의 업로드 용량 제한을 초과했어요. 용량을 줄인 PDF를 다시 선택해 주세요.',
    };
  }
  if (Object.hasOwn(registrationErrors, error?.code)) {
    return { uncertain: false, message: registrationErrors[error.code] };
  }
  return {
    uncertain: true,
    message: '파일 등록 응답을 확인하지 못했어요. 검수 목록에서 새 검수가 생겼는지 확인해 주세요.',
  };
}

async function registrationAttempt(scope, files) {
  // Keep only a digest of the file names and sizes, never the files or their contents.
  if (!globalThis.crypto?.subtle) throw { code: 'REGISTRATION_GUARD_UNAVAILABLE' };
  const metadata = requiredDocumentKinds.map((kind) => [files[kind].name, files[kind].size]);
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(metadata)),
  );
  const id = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );
  return pendingReviewWrite(scope, 'registration', id);
}

export function createRegistrationSubmission(scope = 'server') {
  let pending;
  let completed = false;

  return {
    isPending: () => Boolean(pending),
    abort: () => pending?.abort(),
    async submit({ files, createReview, onProgress }) {
      if (pending || completed || !hasRequiredDocuments(files)) return null;
      const controller = new AbortController();
      pending = controller;
      try {
        const attempt = await registrationAttempt(scope, files);
        controller.signal.throwIfAborted();
        if (attempt.isPending()) throw { code: pendingRegistrationCode };
        attempt.mark();
        try {
          const review = await createReview({ files, signal: controller.signal, onProgress });
          attempt.clear();
          controller.signal.throwIfAborted();
          completed = true;
          return review;
        } catch (error) {
          if (!controller.signal.aborted && !registrationFailure(error).uncertain) attempt.clear();
          throw error;
        }
      } finally {
        pending = undefined;
      }
    },
  };
}

export function documentSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const format = (value) =>
    new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 }).format(value);
  return bytes < 1024 ** 2 ? `${format(bytes / 1024)} KB` : `${format(bytes / 1024 ** 2)} MB`;
}

export async function checkPendingRegistration(scope, files) {
  const attempt = await registrationAttempt(scope, files);
  if (attempt.isPending()) throw { code: 'REGISTRATION_PREVIOUS_ATTEMPT_UNCONFIRMED' };
}
import { pendingReviewWrite } from '@/hooks/pendingReviewWrites';
