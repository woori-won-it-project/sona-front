import { describe, expect, it } from 'vitest';
import {
  baselineDocumentText,
  fileFormat,
  inspectRevisedFile,
  megabytes,
  rerunErrorMessage,
} from './revisedDocumentState';

describe('수정 문서 등록 실패 안내', () => {
  it('원인을 아는 오류는 따로 알린다', () => {
    expect(rerunErrorMessage({ code: 'REVIEW_PROCESSING' })).toContain('진행 중');
    expect(rerunErrorMessage({ code: 'INVALID_PARENT_EXPERIMENT' })).toContain('기준 실험');
  });

  it('문서는 등록되고 시작만 실패했으면 다시 누르면 시작만 한다고 알린다', () => {
    expect(rerunErrorMessage({ code: 'AI_CALL_FAILED', registered: { version: 3 } })).toContain(
      '재실험만 다시 시작',
    );
  });

  it('모르는 오류는 기본 문구에 맡긴다', () => {
    expect(rerunErrorMessage({ code: 'INTERNAL_ERROR' })).toBeNull();
    expect(rerunErrorMessage(null)).toBeNull();
  });
});

const pdf = (content, name = '상품설명서.PDF') =>
  new File([content], name, { type: 'application/pdf' });
describe('수정 문서 사전 검사', () => {
  it.each(['docx', 'doc', 'hwp', 'txt', 'xlsx', 'png', 'jpg'])(
    '비 PDF 형식을 차단한다: %s',
    async (extension) => {
      expect((await inspectRevisedFile(new File(['test'], `guide.${extension}`))).error).toBe(
        'type',
      );
    },
  );
  it('파일 읽기 실패를 안내하고 파일을 변경하지 않는다', async () => {
    const file = {
      name: '상품설명서.pdf',
      type: 'application/pdf',
      size: 10,
      arrayBuffer: async () => {
        throw new Error('read error');
      },
    };
    expect((await inspectRevisedFile(file)).message).toBe(
      '파일을 읽을 수 없어요. 다른 PDF 파일을 첨부해 주세요.',
    );
    expect(file.name).toBe('상품설명서.pdf');
  });
  it('실제 파일 정보와 MB 단위를 표시한다', () => {
    expect(fileFormat('guide.docx')).toBe('DOCX');
    expect(megabytes(2 * 1024 ** 2)).toBe('2.0 MB');
    expect(megabytes(undefined)).toBe('용량 확인 필요');
  });
  it('비 PDF, 빈 파일, 용량 초과를 거부한다', async () => {
    expect((await inspectRevisedFile(new File(['abc'], 'a.docx'))).error).toBe('type');
    expect((await inspectRevisedFile(pdf(''))).error).toBe('empty');
    expect(
      (
        await inspectRevisedFile({
          name: '상품설명서_a.pdf',
          type: 'application/pdf',
          size: 20 * 1024 ** 2 + 1,
        })
      ).error,
    ).toBe('size');
  });
  it('위장 파일과 명백한 손상을 거부한다', async () => {
    expect((await inspectRevisedFile(pdf('word document'))).state).toBe('invalid');
    expect((await inspectRevisedFile(pdf('%PDF-1.7 broken'))).state).toBe('invalid');
  });
  it('암호화 표식을 차단한다', async () => {
    expect((await inspectRevisedFile(pdf('%PDF-1.7 /Encrypt 1 0 R\n%%EOF'))).message).toContain(
      '암호가 해제된',
    );
  });
  it('대문자 확장자를 허용하되 표식만으로 검증 완료를 선언하지 않는다', async () => {
    expect((await inspectRevisedFile(pdf('%PDF-1.7\n%%EOF'))).state).toBe('unverified');
  });
});

describe('baselineDocumentText (이슈 #284)', () => {
  it('기준 실험 회차와 문서 버전으로 제목과 라벨을 만든다', () => {
    expect(baselineDocumentText({ roundNumber: 1, documentVersion: 1 })).toEqual({
      title: '최초 실험에 사용한 문서',
      label: '원본 · 문서 버전 1',
    });
    expect(baselineDocumentText({ roundNumber: 3, documentVersion: 4 })).toEqual({
      title: 'V3 실험에 사용한 문서',
      label: '수정본 · 문서 버전 4',
    });
    expect(baselineDocumentText(null)).toEqual({
      title: '재실험 기준 문서',
      label: '가장 최근 등록본',
    });
  });
});
