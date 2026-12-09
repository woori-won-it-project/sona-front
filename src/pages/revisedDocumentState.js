import { validateDocumentFiles, fileErrors, fileSizeError } from './documentRegistrationState';

export const unreadablePdf = '파일을 읽을 수 없어요. 다른 PDF 파일을 첨부해 주세요.';
const maxRevisedDocumentMegabytes = 20;

// Own the asynchronous selection lifecycle so removed/replaced files cannot return later.
export function createRevisedFileSelection(onChange, inspect = inspectRevisedFile) {
  let sequence = 0;
  return {
    async select(file) {
      if (!file) return;
      const request = ++sequence;
      onChange({ file, validation: { state: 'checking', message: '파일을 확인하고 있어요.' } });
      let validation;
      try {
        validation = await inspect(file);
      } catch {
        validation = { state: 'invalid', message: unreadablePdf };
      }
      if (request === sequence) onChange({ file, validation });
    },
    remove() {
      sequence++;
      onChange({ file: null, validation: null });
    },
    invalidate() {
      sequence++;
    },
  };
}
/** 수정 문서 등록·재실험 시작 실패 안내. 원인을 알 수 있는 오류만 따로 알리고 나머지는 null (기본 문구) */
const RERUN_ERRORS = {
  REVIEW_PROCESSING: '이 검수에서 분석이나 실험이 아직 진행 중이에요. 끝난 뒤 다시 시도해 주세요.',
  INVALID_PARENT_EXPERIMENT:
    '기준 실험을 재실험에 쓸 수 없어요. 끝난 실험의 분석 리포트에서 다시 등록해 주세요.',
};

export function rerunErrorMessage(error) {
  const known = RERUN_ERRORS[error?.code];
  if (known) return known;
  // 문서는 저장됐고 재실험 시작만 실패한 경우: 같은 파일로 다시 누르면 시작만 다시 한다
  if (error?.registered) {
    return '수정 문서는 등록됐지만 재실험을 시작하지 못했어요. 다시 누르면 같은 문서로 재실험만 다시 시작해요.';
  }
  return null;
}

export function fileFormat(name) {
  return name.includes('.') ? name.split('.').pop().toUpperCase() : 'FILE';
}
export function megabytes(bytes) {
  return Number.isFinite(bytes) ? `${(bytes / 1024 ** 2).toFixed(1)} MB` : '용량 확인 필요';
}

// These checks reject obvious invalid files. They do not replace a PDF parser.
export async function inspectRevisedFile(file) {
  // 수정본은 상품설명서만 받는다
  const error = validateDocumentFiles(
    [file],
    undefined,
    'summary',
    maxRevisedDocumentMegabytes * 1024 ** 2,
  );
  if (error) {
    return {
      state: 'invalid',
      message: error === 'size' ? fileSizeError(maxRevisedDocumentMegabytes) : fileErrors[error],
      error,
    };
  }
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = new TextDecoder('latin1').decode(bytes);
    if (!text.startsWith('%PDF-') || !text.slice(-1024).includes('%%EOF')) {
      return { state: 'invalid', message: unreadablePdf };
    }
    if (/\/Encrypt\b/.test(text)) {
      return { state: 'invalid', message: '암호가 해제된 PDF 파일을 첨부해 주세요.' };
    }
    return { state: 'unverified' };
  } catch {
    return { state: 'invalid', message: unreadablePdf };
  }
}

/**
 * 10 화면 "기준 문서" 칸의 제목과 라벨 (이슈 #284). 재실험 기준 실험의 회차와 그 실험이 쓴 문서 버전으로 정한다.
 * 기준 정보를 모르면(실험 목록에서 못 찾음) 최신 문서를 보인다는 것을 그대로 적는다.
 */
export function baselineDocumentText(baseline) {
  if (!baseline) return { title: '재실험 기준 문서', label: '가장 최근 등록본' };
  const { roundNumber, documentVersion } = baseline;
  return {
    title: roundNumber > 1 ? `V${roundNumber} 실험에 사용한 문서` : '최초 실험에 사용한 문서',
    label: documentVersion > 1 ? `수정본 · 문서 버전 ${documentVersion}` : '원본 · 문서 버전 1',
  };
}
