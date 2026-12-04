import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import ReviewWorkspaceLayout from './ReviewWorkspaceLayout';

vi.mock('@/hooks/useCurrentMember', () => ({
  useCurrentMember: () => ({ isSuccess: false }),
}));

function render(props, entry = '/reviews/1/experiments/2/report') {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={[entry]}>
      <ReviewWorkspaceLayout sidebarFooter={false} {...props} />
    </MemoryRouter>,
  );
  const nav = html.match(/<nav aria-label="검수 메뉴".*?<\/nav>/)[0];
  const [, tag, attrs] = [...nav.matchAll(/<(a|button)\b([^>]*)>(.*?)<\/\1>/g)].find(
    (match) => match[3].replace(/<[^>]*>/g, '') === '분석 리포트 목록',
  );
  const attr = (name) => attrs.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  return {
    tag,
    href: attr('href')?.replaceAll('&amp;', '&'),
    className: attr('class'),
    disabled: /\sdisabled=""/.test(attrs),
  };
}

describe('사이드바 분석 리포트 목록', () => {
  it('리포트 상세 등 어느 화면에서든 리포트 목록(/reports)으로 보낸다', () => {
    const item = render({ homePath: '/reviews', activeSection: 'report' });
    expect(item.tag).toBe('a');
    expect(item.href).toBe('/reports');
    expect(item.className).toContain('review-sidebar-selected');
  });

  it('mock 확인 중에는 mock·홈 시나리오만 유지한다', () => {
    const item = render(
      { homePath: '/reviews?mock=1' },
      '/reviews/1/experiments/2/revision?mock=1&homeScenario=replace&from=08&scenario=numeric',
    );
    expect(item.href).toBe(
      import.meta.env.DEV ? '/reports?mock=1&homeScenario=replace' : '/reports',
    );
  });

  it('요청을 보내는 순간(홈 경로 없음)에만 비활성이다', () => {
    expect(render({}).disabled).toBe(true);
    expect(render({ homePath: '/reviews' }).disabled).toBe(false);
  });
});
