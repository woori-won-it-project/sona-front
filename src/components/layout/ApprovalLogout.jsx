import FigmaImage from '@/components/FigmaImage';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { logout } from '@/api/auth';
import clayLogout from '@/assets/figma-icons/logout.png';

export default function ApprovalLogout({ mock, disabled, onBeforeLogout, onLogoutError }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const signOut = useMutation({
    onError: onLogoutError,
    async mutationFn() {
      if (mock) {
        (await import('@/api/mocks/auth')).logoutMock();
        const filters = { queryKey: ['review-home', ['mock']] };
        await queryClient.cancelQueries(filters);
        queryClient.removeQueries(filters);
      } else {
        await logout();
        await queryClient.cancelQueries();
        queryClient.clear();
      }
      navigate(mock ? '/login?mock=1' : '/login', { replace: true });
    },
  });

  return (
    <div className="px-0.5 pb-4 lg:absolute lg:inset-x-[calc(14*var(--review-pixel))] lg:bottom-[calc(17*var(--review-pixel))] lg:border-t lg:border-[#e2dace] lg:px-0 lg:pt-[calc(12*var(--review-pixel))] lg:pb-0">
      {signOut.isError && (
        <p role="alert" className="mb-2 text-sm text-(color:--color-critical-text)">
          로그아웃하지 못했어요. 다시 시도해 주세요.
        </p>
      )}
      <button
        type="button"
        className="approval-sidebar-logout workflow-control workflow-press sona-clay relative flex min-h-[calc(44*var(--review-pixel))] w-full items-center justify-center rounded-[calc(12*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] font-semibold"
        disabled={disabled || signOut.isPending}
        onClick={() => {
          if (!onBeforeLogout || onBeforeLogout()) signOut.mutate();
        }}
      >
        <FigmaImage
          src={clayLogout}
          alt=""
          className="absolute left-[calc(10*var(--review-pixel))] size-[calc(23*var(--review-pixel))] object-contain"
        />
        {signOut.isPending ? '로그아웃 중…' : '로그아웃'}
      </button>
    </div>
  );
}
