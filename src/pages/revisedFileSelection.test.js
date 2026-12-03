import { describe, expect, it, vi } from 'vitest';
import { createRevisedFileSelection, unreadablePdf } from './revisedDocumentState';

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const fixture = () => new File(['%PDF-1.7\n%%EOF'], '상품설명서.PDF', { type: 'application/pdf' });

describe('수정 파일 선택 생명주기', () => {
  it('선택 취소는 기존 파일과 검사 결과를 유지한다', async () => {
    const change = vi.fn();
    const selection = createRevisedFileSelection(change);
    await selection.select(fixture());
    const previous = change.mock.lastCall[0];
    change.mockClear();
    await selection.select(undefined);
    expect(change).not.toHaveBeenCalled();
    expect(previous.validation.state).toBe('unverified');
  });
  it('검사 중 상태를 먼저 표시하고 PDF를 검증 완료로 오인하지 않는다', async () => {
    const change = vi.fn();
    const selection = createRevisedFileSelection(change);
    const file = fixture();
    const pending = selection.select(file);
    expect(change.mock.lastCall[0]).toMatchObject({ file, validation: { state: 'checking' } });
    await pending;
    expect(change.mock.lastCall[0]).toMatchObject({ file, validation: { state: 'unverified' } });
  });
  it('검사 중 해제하면 늦은 결과가 파일을 복원하지 않는다', async () => {
    const inspection = deferred();
    const change = vi.fn();
    const selection = createRevisedFileSelection(change, () => inspection.promise);
    const pending = selection.select(fixture());
    selection.remove();
    inspection.resolve({ state: 'unverified' });
    await pending;
    expect(change).toHaveBeenCalledTimes(2);
    expect(change.mock.lastCall[0]).toEqual({ file: null, validation: null });
  });
  it('새 파일 검사 완료 후 이전 파일 응답이 와도 덮어쓰지 않는다', async () => {
    const first = deferred();
    const change = vi.fn();
    const inspect = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce({ state: 'invalid', error: 'type' });
    const selection = createRevisedFileSelection(change, inspect);
    const old = selection.select(fixture());
    const docx = new File(['word'], 'guide.docx');
    await selection.select(docx);
    first.resolve({ state: 'unverified' });
    await old;
    expect(change.mock.lastCall[0]).toMatchObject({
      file: docx,
      validation: { state: 'invalid', error: 'type' },
    });
    expect(change).toHaveBeenCalledTimes(3);
  });
  it('해제 후 동일한 File 객체를 다시 검사할 수 있다', async () => {
    const change = vi.fn();
    const inspect = vi.fn().mockResolvedValue({ state: 'unverified' });
    const selection = createRevisedFileSelection(change, inspect);
    const file = fixture();
    await selection.select(file);
    selection.remove();
    await selection.select(file);
    expect(inspect).toHaveBeenCalledTimes(2);
    expect(change.mock.lastCall[0].file).toBe(file);
  });
  it('화면 종료 후 검사 결과가 상태를 갱신하지 않는다', async () => {
    const inspection = deferred();
    const change = vi.fn();
    const selection = createRevisedFileSelection(change, () => inspection.promise);
    const pending = selection.select(fixture());
    selection.invalidate();
    inspection.resolve({ state: 'invalid' });
    await pending;
    expect(change).toHaveBeenCalledTimes(1);
  });
  it('예상하지 못한 검사 오류에도 선택 파일을 유지하고 실패 안내를 표시한다', async () => {
    const change = vi.fn();
    const selection = createRevisedFileSelection(change, async () => {
      throw new Error('parser failed');
    });
    const file = fixture();
    await selection.select(file);
    expect(change.mock.lastCall[0]).toEqual({
      file,
      validation: { state: 'invalid', message: unreadablePdf },
    });
  });
});
