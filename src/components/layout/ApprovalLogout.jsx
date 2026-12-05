import { clearCurrentMember } from '@/hooks/useCurrentMember';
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
        await clearCurrentMember(queryClient, true);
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
    <div className="document-sidebar-footer">
      {signOut.isError && (
        <p role="alert" className="mb-2 text-sm text-(color:--color-critical-text)">
          로그아웃하지 못했어요. 다시 시도해 주세요.
        </p>
      )}
      <button
        type="button"
        className="approval-sidebar-logout document-sidebar-logout workflow-control workflow-press sona-clay font-['Pretendard',sans-serif] text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))]"
        disabled={disabled || signOut.isPending}
        onClick={() => {
          if (!onBeforeLogout || onBeforeLogout()) signOut.mutate();
        }}
      >
        <FigmaImage
          src={clayLogout}
          alt=""
          className="size-[calc(23*var(--review-pixel))] shrink-0 object-contain"
        />
        <span>{signOut.isPending ? '로그아웃 중…' : '로그아웃'}</span>
      </button>
    </div>
  );
}
