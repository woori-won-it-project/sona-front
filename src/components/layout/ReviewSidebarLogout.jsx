import { clearCurrentMember } from '@/hooks/useCurrentMember';
import FigmaImage from '@/components/FigmaImage';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import clayLogout from '@/assets/figma-icons/logout.png';
import { logout } from '@/api/auth';
import { workflowMotionAllowed } from '@/pages/workflowMotion';

export default function ReviewSidebarLogout({ mock, disabled, onBeforeLogout, onLogoutError }) {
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
      navigate(mock ? '/login?mock=1' : '/login', {
        replace: true,
        viewTransition: workflowMotionAllowed(),
      });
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
        className="workflow-control workflow-press sona-clay document-sidebar-logout"
        disabled={disabled || signOut.isPending}
        onClick={() => {
          if (!onBeforeLogout || onBeforeLogout()) signOut.mutate();
        }}
      >
        <span aria-hidden="true" className="document-logout-icon">
          <FigmaImage src={clayLogout} alt="" />
        </span>
        <span>{signOut.isPending ? '로그아웃 중…' : '로그아웃'}</span>
      </button>
    </div>
  );
}
