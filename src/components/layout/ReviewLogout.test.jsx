import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { logout } from '@/api/auth';
import { logoutMock } from '@/api/mocks/auth';
import { clearCurrentMember } from '@/hooks/useCurrentMember';
import ApprovalLogout from './ApprovalLogout';
import ReviewSidebarLogout from './ReviewSidebarLogout';

const fixture = vi.hoisted(() => ({
  navigate: vi.fn(),
  capture(factory) {
    return (type, props, ...rest) => {
      if (type === 'button') fixture.button = props;
      return factory(type, props, ...rest);
    };
  },
}));

vi.mock('react/jsx-runtime', async (original) => {
  const runtime = await original();
  return { ...runtime, jsx: fixture.capture(runtime.jsx), jsxs: fixture.capture(runtime.jsxs) };
});
vi.mock('react/jsx-dev-runtime', async (original) => {
  const runtime = await original();
  return { ...runtime, jsxDEV: fixture.capture(runtime.jsxDEV) };
});
vi.mock('react-router', () => ({ useNavigate: () => fixture.navigate }));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => fixture.client,
  useMutation: (options) => {
    fixture.options = options;
    return fixture.mutation;
  },
}));
vi.mock('@/api/auth', () => ({ logout: vi.fn() }));
vi.mock('@/api/mocks/auth', () => ({ logoutMock: vi.fn() }));
vi.mock('@/hooks/useCurrentMember', () => ({ clearCurrentMember: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  fixture.client = { cancelQueries: vi.fn(), removeQueries: vi.fn(), clear: vi.fn() };
  fixture.mutation = { mutate: vi.fn() };
  fixture.button = undefined;
});

describe.each([
  ['문항 승인', ApprovalLogout],
  ['검수 사이드바', ReviewSidebarLogout],
])('%s 로그아웃', (_label, Logout) => {
  it('서버 실패 시 캐시와 현재 화면을 유지하고 재시도 성공 후 로그인으로 이동한다', async () => {
    const error = new Error('서버 요청 실패');
    const onLogoutError = vi.fn();
    const view = <Logout onLogoutError={onLogoutError} />;
    logout.mockRejectedValueOnce(error).mockResolvedValueOnce(undefined);
    fixture.mutation.mutate.mockImplementation(async () => {
      try {
        await fixture.options.mutationFn();
        fixture.mutation.isError = false;
      } catch (cause) {
        fixture.mutation.isError = true;
        fixture.options.onError(cause);
      }
    });
    renderToStaticMarkup(view);
    fixture.button.onClick();
    await fixture.mutation.mutate.mock.results[0].value;
    expect(onLogoutError).toHaveBeenCalledWith(error);
    expect(renderToStaticMarkup(view)).toContain('로그아웃하지 못했어요.');
    expect(fixture.client.cancelQueries).not.toHaveBeenCalled();
    expect(fixture.client.clear).not.toHaveBeenCalled();
    expect(fixture.navigate).not.toHaveBeenCalled();

    fixture.button.onClick();
    await fixture.mutation.mutate.mock.results[1].value;
    expect(logout).toHaveBeenCalledTimes(2);
    expect(fixture.client.cancelQueries).toHaveBeenCalledWith();
    expect(fixture.client.clear).toHaveBeenCalledOnce();
    expect(fixture.navigate).toHaveBeenCalledExactlyOnceWith(
      '/login',
      expect.objectContaining({ replace: true }),
    );
    expect(renderToStaticMarkup(view)).not.toContain('로그아웃하지 못했어요.');
  });

  it('이탈 확인에서 취소할 수 있고 요청 중에는 로그아웃 버튼을 잠근다', () => {
    const onBeforeLogout = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    const view = <Logout onBeforeLogout={onBeforeLogout} />;
    renderToStaticMarkup(view);
    fixture.button.onClick();
    expect(fixture.mutation.mutate).not.toHaveBeenCalled();
    fixture.button.onClick();
    expect(fixture.mutation.mutate).toHaveBeenCalledOnce();

    fixture.mutation.isPending = true;
    expect(renderToStaticMarkup(view)).toContain('로그아웃 중…');
    expect(fixture.button.disabled).toBe(true);
  });

  it('목업 세션에서 목업 캐시만 비우고 목업 로그인으로 돌아간다', async () => {
    renderToStaticMarkup(<Logout mock />);
    await fixture.options.mutationFn();
    expect(logoutMock).toHaveBeenCalledOnce();
    expect(logout).not.toHaveBeenCalled();
    expect(clearCurrentMember).toHaveBeenCalledWith(fixture.client, true);
    const scope = { queryKey: ['review-home', ['mock']] };
    expect(fixture.client.cancelQueries).toHaveBeenCalledExactlyOnceWith(scope);
    expect(fixture.client.removeQueries).toHaveBeenCalledExactlyOnceWith(scope);
    expect(fixture.client.clear).not.toHaveBeenCalled();
    expect(fixture.navigate).toHaveBeenCalledExactlyOnceWith(
      '/login?mock=1',
      expect.objectContaining({ replace: true }),
    );
  });
});
