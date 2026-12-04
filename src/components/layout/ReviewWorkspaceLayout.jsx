import FigmaImage from '@/components/FigmaImage';
import { Link, useSearchParams } from 'react-router';
import homeWhite from '@/assets/document-registration/home-white.svg';
import reportIcon from '@/assets/document-registration/report.svg';
import wave from '@/assets/document-registration/wave.svg';
import clayHome from '@/assets/figma-icons/home.png';
import clayHomeReturn from '@/assets/figma-icons/home-return.png';
import clayReport from '@/assets/figma-icons/report.png';
import clayCharacters from '@/assets/document-registration/clay-characters.png';
import sidebarProfile from '@/assets/figma-icons/sidebar-profile.png';
import { useCurrentMember } from '@/hooks/useCurrentMember';
import ApprovalLogout from './ApprovalLogout';
import './reviewWorkspace.css';
import ReviewWorkflowSteps from './ReviewWorkflowSteps';

function Destination({ to, className, children, current, onClick, viewTransition }) {
  return to ? (
    <Link
      className={className}
      to={to}
      aria-current={current ? 'page' : undefined}
      viewTransition={viewTransition}
    >
      {children}
    </Link>
  ) : (
    <button className={className} type="button" onClick={onClick} disabled={!onClick}>
      {children}
    </button>
  );
}

export default function ReviewWorkspaceLayout({
  children,
  homePath,
  reportPath,
  activeSection = 'home',
  onReport,
  headerStart,
  headerAction,
  homeCurrent,
  waveSrc = wave,
  viewTransition,
  contentClassName,
  scrollContent = false,
  sidebarStyle = 'clay',
  sidebarFooter,
  workflowStep,
}) {
  const [search] = useSearchParams();
  const reportSearch = new URLSearchParams();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  if (mock) {
    reportSearch.set('mock', '1');
    if (search.get('homeScenario')) reportSearch.set('homeScenario', search.get('homeScenario'));
  }
  const reportDestination =
    reportPath ??
    (homePath && !onReport && activeSection !== 'report'
      ? '/reports' + (reportSearch.size ? '?' + reportSearch : '')
      : undefined);
  const clay = sidebarStyle === 'clay';
  const footer = sidebarFooter ?? (clay && <ApprovalLogout mock={mock} disabled={!homePath} />);
  const account = useCurrentMember(mock, Boolean(footer));
  const member = account.isSuccess ? account.data : null;
  const logoClass =
    'block px-[calc(12*var(--review-pixel))] pt-[calc(30*var(--review-pixel))] text-[length:calc(25*var(--review-pixel))] leading-[calc(30*var(--review-pixel))] font-bold';
  return (
    <div className="@container bg-(--color-surface) lg:grid lg:min-h-dvh lg:place-items-center">
      <div
        data-surface={clay ? 'clay' : undefined}
        className={`review-workspace min-h-dvh bg-(--color-background) font-['Pretendard',sans-serif] text-(color:--color-text) lg:grid lg:min-h-[calc(780*var(--review-pixel))] lg:w-[calc(1280*var(--review-pixel))] ${scrollContent ? ' review-workspace-scroll' : ''}`}
      >
        <aside
          className={`relative overflow-hidden px-[calc(12*var(--review-pixel))] ${clay ? 'review-sidebar-clay' : 'bg-(--color-navigation) text-white'}`}
        >
          {homePath ? (
            <Link to={homePath} className={logoClass}>
              Sona
            </Link>
          ) : (
            <p className={logoClass}>Sona</p>
          )}
          <nav
            aria-label="검수 메뉴"
            className="relative z-10 mt-3 flex gap-2 pb-3 lg:mt-[calc(44*var(--review-pixel))] lg:grid"
          >
            <Destination
              to={homePath}
              current={homeCurrent}
              viewTransition={viewTransition}
              className={`flex min-h-[calc(46*var(--review-pixel))] items-center gap-[calc(14*var(--review-pixel))] rounded-[calc(8*var(--review-pixel))] px-[calc(14*var(--review-pixel))] text-left text-[length:calc(16*var(--review-pixel))] ${clay ? (activeSection === 'home' ? 'review-sidebar-selected' : 'review-sidebar-resting') : activeSection === 'home' ? 'bg-white/12 font-bold' : 'font-medium text-(color:--color-border)'}`}
            >
              <FigmaImage
                src={clay ? clayHome : homeWhite}
                alt=""
                width={20}
                height={20}
                className={clay ? 'review-sidebar-icon' : 'h-auto w-[calc(20*var(--review-pixel))]'}
              />
              검수 홈
            </Destination>
            <Destination
              to={reportDestination}
              onClick={onReport}
              viewTransition={viewTransition}
              className={`flex min-h-[calc(46*var(--review-pixel))] items-center gap-[calc(14*var(--review-pixel))] rounded-[calc(8*var(--review-pixel))] px-[calc(14*var(--review-pixel))] text-left text-[length:calc(16*var(--review-pixel))] ${clay ? (activeSection === 'report' ? 'review-sidebar-selected' : 'review-sidebar-resting') : activeSection === 'report' ? 'bg-white/12 font-bold' : 'font-medium text-(color:--color-border)'}`}
            >
              <FigmaImage
                src={clay ? clayReport : reportIcon}
                alt=""
                width={20}
                height={20}
                className={clay ? 'review-sidebar-icon' : 'h-auto w-[calc(20*var(--review-pixel))]'}
              />
              분석 리포트
            </Destination>
          </nav>
          <FigmaImage
            src={waveSrc}
            alt=""
            width={292}
            className={`pointer-events-none absolute left-1/2 hidden w-[calc(292*var(--review-pixel))] max-w-none -translate-x-1/2 lg:block ${clay ? 'review-sidebar-wave bottom-[calc(69*var(--review-pixel))] opacity-[.26]' : 'bottom-[calc(20*var(--review-pixel))]'}`}
          />
          {clay && (
            <FigmaImage
              src={clayCharacters}
              alt=""
              className="pointer-events-none absolute bottom-[calc(94*var(--review-pixel))] left-1/2 hidden w-[calc(208*var(--review-pixel))] -translate-x-1/2 lg:block"
            />
          )}
          {footer && (
            <div className="review-sidebar-footer" data-has-member={member ? '' : undefined}>
              {member && (
                <div className="review-sidebar-profile">
                  <img src={sidebarProfile} alt="" width={30} height={30} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{member.name}님</p>
                    <p className="truncate">사번 {member.employeeNumber}</p>
                  </div>
                </div>
              )}
              {footer}
            </div>
          )}
        </aside>
        <div className="review-workspace-body min-w-0">
          <header
            className={`flex h-[calc(65*var(--review-pixel))] items-center justify-end border-b border-(--color-border) px-4 pt-[calc(10*var(--review-pixel))] lg:pl-[calc(40*var(--review-pixel))] ${clay ? 'lg:pr-[calc(27*var(--review-pixel))]' : 'lg:pr-[calc(34*var(--review-pixel))]'}`}
          >
            {headerStart}
            {headerAction ?? (
              <Destination
                to={homePath}
                viewTransition={viewTransition}
                className="review-return-home sona-clay"
              >
                <FigmaImage src={clayHomeReturn} alt="" width={28} height={28} />
                홈으로 돌아가기
              </Destination>
            )}
          </header>
          <main
            data-workflow-step={workflowStep}
            className={`relative px-4 pt-[calc(19*var(--review-pixel))] pb-[calc(32*var(--review-pixel))] sm:px-6 lg:pr-[calc(48*var(--review-pixel))] lg:pl-[calc(40*var(--review-pixel))] ${contentClassName ?? ''}`}
          >
            {workflowStep && (
              <div className="mb-4 overflow-x-auto pb-1 lg:absolute lg:top-[calc(48*var(--review-pixel))] lg:right-[calc(48*var(--review-pixel))] lg:mb-0 lg:flex lg:h-[calc(34*var(--review-pixel))] lg:w-[calc(444*var(--review-pixel))] lg:items-center lg:justify-center lg:pb-0">
                <ReviewWorkflowSteps current={workflowStep} />
              </div>
            )}
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
