import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { QuestionEvidence } from './QuestionList';
import { toEvidence } from '@/pages/questionSelectionState';

function markup(evidences) {
  const data = toEvidence({ generationReason: '이유', evidences });
  return renderToStaticMarkup(
    <QuestionEvidence
      question={{ id: 1 }}
      evidence={{ data, isSuccess: true, isPending: false, isError: false, isFetching: false }}
    />,
  );
}

describe('question evidence sources and references', () => {
  const first = 'https://www.fss.or.kr/fss/bbs/B0000390/view.do?nttId=64440&menuNo=201193';
  const second = 'https://www.fss.or.kr/fss/bbs/B0000390/view.do?nttId=64439&menuNo=201193';

  it('shows the source line on dispute cards and lists every reference as plain text', () => {
    const html = markup([
      {
        evidenceId: 1,
        caseChunkId: 1,
        caseTitle: '연령한정 특약',
        evidenceText: '사례',
        sourceUrl: first,
        docKind: 'DECISION',
        registeredAt: '2006-09-01',
      },
      {
        evidenceId: 2,
        caseChunkId: 2,
        caseTitle: '알릴의무',
        evidenceText: '사례',
        sourceUrl: second,
      },
      { evidenceId: 3, filename: '설명서.pdf', evidenceText: '[상품설명서 근거] 50%' },
    ]);

    expect(html).toContain('금융감독원 · 분쟁조정결정례 · 2006.09.01 게시');
    expect(html).toContain('출처: 업로드한 상품설명서');
    // 원문 보기 링크는 없다. URL 은 일반 텍스트
    expect(html).not.toContain('<a');
    expect(html).toContain(first.replaceAll('&', '&amp;'));
    expect(html).toContain(second.replaceAll('&', '&amp;'));
    expect(html.match(/링크 복사/g)).toHaveLength(2);
    // 참고 자료에는 URL 과 복사 버튼만. 사례 제목은 근거 카드에만 있다
    const references = html.slice(html.indexOf('참고 자료'));
    expect(references).not.toContain('연령한정 특약');
    expect(references).not.toContain('알릴의무');
    expect(references.indexOf(first.replaceAll('&', '&amp;'))).toBeLessThan(
      references.indexOf(second.replaceAll('&', '&amp;')),
    );
    expect(html).toContain('select-text');
    expect(html).toContain('break-all');
  });

  it('hides the source line when kind or date is missing', () => {
    const html = markup([
      { evidenceId: 1, caseChunkId: 1, caseTitle: '사례', evidenceText: '본문', docKind: 'CASE' },
    ]);
    expect(html).not.toContain('금융감독원 ·');
    expect(html).not.toContain('참고 자료');
  });
});
