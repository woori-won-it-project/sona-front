import { validateDocumentFiles, fileErrors } from './documentRegistrationState';

export const unreadablePdf = '파일을 읽을 수 없어요. 다른 PDF 파일을 첨부해 주세요.';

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
export function fileFormat(name) {
  return name.includes('.') ? name.split('.').pop().toUpperCase() : 'FILE';
}
export function megabytes(bytes) {
  return Number.isFinite(bytes) ? `${(bytes / 1024 ** 2).toFixed(1)} MB` : '용량 확인 필요';
}

// These checks reject obvious invalid files. They do not replace a PDF parser.
export async function inspectRevisedFile(file) {
  const error = validateDocumentFiles([file]);
  if (error) return { state: 'invalid', message: fileErrors[error], error };
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = new TextDecoder('latin1').decode(bytes);
    if (!text.startsWith('%PDF-') || !text.slice(-1024).includes('%%EOF')) {
      return { state: 'invalid', message: unreadablePdf };
    }
    if (/\/Encrypt\b/.test(text)) {
      return { state: 'invalid', message: '암호가 해제된 PDF 파일을 첨부해 주세요.' };
    }
    return {
      state: 'unverified',
      message: 'PDF 내용 검증 연동이 필요해요. 현재는 등록할 수 없어요.',
    };
  } catch {
    return { state: 'invalid', message: unreadablePdf };
  }
}
