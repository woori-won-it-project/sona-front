import FigmaImage from '@/components/FigmaImage';
import sonaBrandTransparent from '@/assets/sona-brand-transparent.png';
import sonaWordmarkReference from '@/assets/sona-wordmark-reference.png';
import { useId } from 'react';
import { Link, useSearchParams } from 'react-router';
import homeWhite from '@/assets/document-registration/home-white.svg';
import reportIcon from '@/assets/document-registration/report.svg';
import wave from '@/assets/document-registration/wave.svg';
import clayHome from '@/assets/figma-icons/home.png';
import clayHomeReturn from '@/assets/figma-icons/home-return.png';
import clayReport from '@/assets/figma-icons/report.png';
import clayCharacters from '@/assets/document-registration/clay-characters.png';
import { useCurrentMember } from '@/hooks/useCurrentMember';
import { reportListRoute } from '@/pages/analysisReportState';
import ApprovalLogout from './ApprovalLogout';
import './reviewWorkspace.css';
import ReviewWorkflowSteps from './ReviewWorkflowSteps';
import SidebarProfileImage from './SidebarProfileImage';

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
  // 사이드바 "분석 내역" 목적지. 기본은 /reports, homePath 가 없으면(요청 중) 비활성
  reportPath,
  activeSection = 'home',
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
  alignWorkflowHeading = false,
}) {
  const [search] = useSearchParams();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const reportDestination =
    reportPath ?? (homePath ? reportListRoute({ mock, search }) : undefined);
  const clay = sidebarStyle === 'clay';
  const footer = sidebarFooter ?? (clay && <ApprovalLogout mock={mock} disabled={!homePath} />);
  const account = useCurrentMember(mock, Boolean(footer));
  const member = account.isSuccess ? account.data : null;
  const wordmarkId = useId();
  const logoClass = 'block px-[calc(12*var(--review-pixel))] pt-[calc(24*var(--review-pixel))]';
  // 심볼 크기는 유지하고 첨부 워드마크의 윤곽만 기존 남색으로 표시한다.
  const brandLogo = (
    <svg
      viewBox="420 35 700 225"
      role="img"
      aria-label="Sona"
      className="block h-auto w-[calc(164*var(--review-pixel))] max-w-full"
    >
      <svg x="420" y="35" width="230" height="225" viewBox="420 35 230 225">
        <image href={sonaBrandTransparent} width="1536" height="1024" />
      </svg>
      <svg x="665" y="80" width="420" height="140" viewBox="25 15 110 34">
        <defs>
          <filter id={`${wordmarkId}-ink`} colorInterpolationFilters="sRGB">
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -0.45 -0.9 -0.15 0 1.45"
            />
          </filter>
          <mask
            id={`${wordmarkId}-mask`}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="149"
            height="59"
            style={{ maskType: 'alpha' }}
          >
            <image
              href={sonaWordmarkReference}
              width="149"
              height="59"
              filter={`url(#${wordmarkId}-ink)`}
            />
          </mask>
        </defs>
        <rect width="149" height="59" fill="#0c2843" mask={`url(#${wordmarkId}-mask)`} />
      </svg>
    </svg>
  );
  return (
    <div className="@container min-h-dvh bg-(--color-background)">
      <div
        data-surface={clay ? 'clay' : undefined}
        data-section={activeSection}
        data-workflow-heading={alignWorkflowHeading || undefined}
        className={`review-workspace min-h-dvh w-full bg-(--color-background) font-['Pretendard',sans-serif] text-(color:--color-text) lg:grid ${scrollContent ? ' review-workspace-scroll' : ''}`}
      >
        <aside
          className={`relative overflow-hidden px-[calc(12*var(--review-pixel))] ${clay ? 'review-sidebar-clay' : 'bg-(--color-navigation) text-white'}`}
        >
          {homePath ? (
            <Link to={homePath} className={logoClass}>
              {brandLogo}
            </Link>
          ) : (
            <p className={logoClass}>{brandLogo}</p>
          )}
          <nav
            aria-label="검수 메뉴"
            className="relative z-10 mt-3 flex gap-2 pb-3 lg:mt-[calc(28*var(--review-pixel))] lg:grid"
          >
            <Destination
              to={homePath}
              current={homeCurrent}
              viewTransition={viewTransition}
              className={`flex min-h-[calc(46*var(--review-pixel))] items-center gap-[calc(14*var(--review-pixel))] rounded-[calc(8*var(--review-pixel))] px-[calc(14*var(--review-pixel))] text-left text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] ${clay ? (activeSection === 'home' ? 'review-sidebar-selected' : 'review-sidebar-resting') : activeSection === 'home' ? 'bg-white/12 font-bold' : 'font-medium text-(color:--color-border)'}`}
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
              viewTransition={viewTransition}
              className={`flex min-h-[calc(46*var(--review-pixel))] items-center gap-[calc(14*var(--review-pixel))] rounded-[calc(8*var(--review-pixel))] px-[calc(14*var(--review-pixel))] text-left text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] ${clay ? (activeSection === 'report' ? 'review-sidebar-selected' : 'review-sidebar-resting') : activeSection === 'report' ? 'bg-white/12 font-bold' : 'font-medium text-(color:--color-border)'}`}
            >
              <FigmaImage
                src={clay ? clayReport : reportIcon}
                alt=""
                width={20}
                height={20}
                className={clay ? 'review-sidebar-icon' : 'h-auto w-[calc(20*var(--review-pixel))]'}
              />
              분석 내역
            </Destination>
          </nav>
          <FigmaImage
            src={waveSrc}
            alt=""
            width={292}
            className={`pointer-events-none absolute left-1/2 hidden w-[calc(292*var(--review-pixel))] max-w-none -translate-x-1/2 lg:block ${clay ? 'review-sidebar-wave opacity-[.26]' : 'bottom-[calc(20*var(--review-pixel))]'}`}
          />
          {clay && (
            <FigmaImage
              src={clayCharacters}
              alt=""
              className="review-sidebar-characters pointer-events-none absolute left-1/2 hidden w-[calc(208*var(--review-pixel))] -translate-x-1/2 lg:block"
            />
          )}
          {footer && (
            <div className="review-sidebar-footer" data-has-member={member ? '' : undefined}>
              {member && (
                <div className="review-sidebar-profile">
                  <SidebarProfileImage src={member.profileImageUrl} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{member.name}님</p>
                    <p className="truncate text-[90%] leading-[1lh]">
                      사번 {member.employeeNumber}
                    </p>
                  </div>
                </div>
              )}
              {footer}
            </div>
          )}
        </aside>
        <div className="review-workspace-body min-w-0">
          <header
            className={`review-workspace-header ${clay ? '' : 'lg:pr-[calc(34*var(--review-pixel))]'}`}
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
            className={`relative px-4 pt-[calc(19*var(--review-pixel)+var(--workspace-room))] pb-[calc(32*var(--review-pixel))] sm:px-6 ${contentClassName ?? ''}`}
          >
            {workflowStep && Number(workflowStep) < 8 && (
              <div className="mb-4 overflow-x-auto pb-1 lg:absolute lg:top-[calc(48*var(--review-pixel)+var(--workspace-room))] lg:right-(--workspace-scroll-gap) lg:mb-0 lg:flex lg:h-[calc(34*var(--review-pixel))] lg:w-[calc(444*var(--review-pixel))] lg:items-center lg:justify-center lg:pb-0">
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
