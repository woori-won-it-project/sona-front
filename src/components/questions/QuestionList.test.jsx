import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import QuestionList, { QuestionEvidence } from './QuestionList';
import { toEvidence } from '@/pages/questionSelectionState';

const emptyCopy = '자동으로 추천할 질문을 찾지 못했어요. 직접 질문을 작성해 주세요.';

describe('question list states', () => {
  it.each([
    ['loaded empty', true, {}, [], emptyCopy],
    ['loading', false, { isFetching: true }, [], '검증 질문을 불러오고 있어요.'],
    ['failed', false, { isError: true }, [], '검증 질문을 불러오지 못했어요.'],
    [
      'loaded with questions',
      true,
      {},
      [{ id: 1, text: '보험 가입 가능 나이는?' }],
      '보험 가입 가능 나이는?',
    ],
  ])('shows the expected message when %s', (_, ready, list, questions, expectedText) => {
    const html = renderToStaticMarkup(
      <QuestionList list={list} ready={ready} questions={questions} selectedIds={new Set()} />,
    );

    expect(html).toContain(expectedText);
    if (expectedText !== emptyCopy) expect(html).not.toContain(emptyCopy);
  });
});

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

describe('evidence panel keeps absolute children inside its scroll area', () => {
  it('renders the copy status (sr-only) inside the positioned .question-scroll panel', () => {
    const html = markup([
      {
        evidenceId: 1,
        caseChunkId: 1,
        caseTitle: '사례',
        evidenceText: '사례',
        sourceUrl: 'https://example.com/a',
      },
    ]);
    // 복사 안내(role=status, sr-only)는 근거 스크롤 영역 안에 있어야 한다
    expect(html).toMatch(/class="question-scroll[^"]*"[\s\S]*<span role="status" class="sr-only">/);
    // sr-only 는 absolute 라서, 스크롤 영역에 position 이 없으면 기준이 바깥 main 이 되어
    // 패널이 잘라 주지 못하고 본문에 스크롤이 생긴다 (운영 1536x695 에서 main 2318/637)
    const css = readFileSync(new URL('../../pages/questionSelection.css', import.meta.url), 'utf8');
    const rule = /\.question-scroll\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/position:\s*relative/);
  });
});
