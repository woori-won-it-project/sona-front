import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RevisedDocumentPage from './RevisedDocumentPage';
import { getMockRevisedContext } from '@/api/mocks/revisedDocument';

const state = vi.hoisted(() => ({ context: null }));
vi.mock('@/hooks/useRevisedDocument', () => ({ useRevisedDocument: () => state.context }));
vi.mock('react-router', async () => {
  const { createElement } = await import('react');
  return {
    useNavigate: () => vi.fn(),
    useParams: () => ({ reviewId: '31', experimentId: '7' }),
    useSearchParams: () => [new URLSearchParams('mock=1')],
    useBlocker: () => ({ state: 'unblocked' }),
    Link: ({ to, children, className, 'aria-current': current }) =>
      createElement('a', { className, 'aria-current': current, href: to }, children),
  };
});

function renderPage() {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RevisedDocumentPage />
    </QueryClientProvider>,
  );
}

describe('10.1 원본 목데이터의 초기 HTML 렌더링', () => {
  beforeEach(async () => {
    state.context = {
      data: await getMockRevisedContext({ reviewId: '31', experimentId: '7' }),
      isPending: false,
      isFetching: false,
      isError: false,
    };
  });
  it('공통 메뉴·제목·원본·예정 버전과 미첨부 버튼을 표시한다', () => {
    const html = renderPage();
    for (const text of [
      'Sona',
      '상품설명서 업로드',
      '최초 실험에 사용한 문서',
      '엔젤New암치료_설명서_V1.pdf',
      '원본 · 문서 버전 1',
      '2.1 MB',
      'V2 · 수정본',
      'PDF 선택하기',
      '수정 상품설명서 등록',
    ])
      expect(html).toContain(text);
    expect(html).toMatch(/disabled=""[^>]*>재실험 하기/);
    expect(html).toContain('/reviews/31/experiments/7/report?mock=1');
    expect(html).toContain('review-sidebar-selected');
    expect(html).not.toContain('첨부 해제');
    expect(html).not.toContain('PDF 선택 후 이용 가능');
  });
  it('이전 회차를 기준으로 하면 그 회차와 그 실험이 쓴 문서 버전을 표시한다 (이슈 #284)', () => {
    state.context.data = {
      ...state.context.data,
      original: { name: '설명서_수정본2.pdf', size: 1024, version: 3 },
      baseline: { roundNumber: 3, documentVersion: 3 },
      nextVersion: 6,
    };
    const html = renderPage();
    expect(html).toContain('V3 실험에 사용한 문서');
    expect(html).toContain('설명서_수정본2.pdf');
    expect(html).toContain('수정본 · 문서 버전 3');
    expect(html).not.toContain('최초 실험에 사용한 문서');
    expect(html).toContain('V6 · 수정본');
  });
  it('조회 실패 시 원본을 꾸며내지 않고 재시도를 표시한다', () => {
    state.context = { data: undefined, isError: true };
    const html = renderPage();
    expect(html).toContain('기준 실험 정보를 불러오지 못했어요.');
    expect(html).toContain('다시 시도');
    expect(html).not.toContain('엔젤New암치료_설명서_V1.pdf');
    expect(html).toMatch(/disabled=""[^>]*>재실험 하기/);
  });
  it('원본 조회 중 등록을 차단한다', () => {
    state.context = { data: undefined, isPending: true, isFetching: true };
    const html = renderPage();
    expect(html).toContain('기준 실험 정보를 불러오고 있어요.');
    expect(html).toContain('aria-busy="true"');
    expect(html).toMatch(/disabled=""[^>]*>재실험 하기/);
  });
});
