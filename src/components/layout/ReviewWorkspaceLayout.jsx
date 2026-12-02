import { Link, useSearchParams } from 'react-router';
import homeBlue from '@/assets/document-registration/home-blue.svg';
import homeWhite from '@/assets/document-registration/home-white.svg';
import reportIcon from '@/assets/document-registration/report.svg';
import wave from '@/assets/document-registration/wave.svg';
import clayHome from '@/assets/document-registration/clay-home.png';
import clayHomeReturn from '@/assets/document-registration/clay-home-return.png';
import clayReport from '@/assets/document-registration/clay-report.png';
import clayCharacters from '@/assets/document-registration/clay-characters.png';
import ApprovalLogout from './ApprovalLogout';
import './reviewWorkspace.css';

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
  const logoClass =
    'block px-[calc(12*var(--review-pixel))] pt-[calc(30*var(--review-pixel))] text-[length:calc(25*var(--review-pixel))] leading-[calc(30*var(--review-pixel))] font-bold';
  return (
    <div className="@container bg-(--color-surface) lg:grid lg:min-h-dvh lg:place-items-center">
      <div
        className={`review-workspace min-h-dvh bg-(--color-background) font-['Pretendard',sans-serif] text-(color:--color-text) lg:grid lg:min-h-[calc(780*var(--review-pixel))] lg:w-[calc(1280*var(--review-pixel))] lg:grid-cols-[calc(212*var(--review-pixel))_minmax(0,1fr)] ${scrollContent ? 'review-workspace-scroll' : ''}`}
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
              <img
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
              <img
                src={clay ? clayReport : reportIcon}
                alt=""
                width={20}
                height={20}
                className={clay ? 'review-sidebar-icon' : 'h-auto w-[calc(20*var(--review-pixel))]'}
              />
              분석 리포트
            </Destination>
          </nav>
          <img
            src={waveSrc}
            alt=""
            width={292}
            className={`pointer-events-none absolute left-1/2 hidden w-[calc(292*var(--review-pixel))] max-w-none -translate-x-1/2 lg:block ${clay ? 'bottom-[calc(69*var(--review-pixel))] opacity-[.26]' : 'bottom-[calc(20*var(--review-pixel))]'}`}
          />
          {clay && (
            <img
              src={clayCharacters}
              alt=""
              className="pointer-events-none absolute bottom-[calc(94*var(--review-pixel))] left-1/2 hidden w-[calc(208*var(--review-pixel))] -translate-x-1/2 lg:block"
            />
          )}
          {sidebarFooter ?? (clay && <ApprovalLogout mock={mock} disabled={!homePath} />)}
        </aside>
        <div className="review-workspace-body min-w-0">
          <header
            className={`flex h-[calc(57*var(--review-pixel))] items-start justify-end border-b border-(--color-border) px-4 pt-[calc(4*var(--review-pixel))] lg:pl-[calc(40*var(--review-pixel))] ${clay ? 'lg:pr-[calc(27*var(--review-pixel))]' : 'lg:pr-[calc(34*var(--review-pixel))]'}`}
          >
            {headerStart}
            {headerAction ?? (
              <Destination
                to={homePath}
                viewTransition={viewTransition}
                className={`flex items-center whitespace-nowrap ${clay ? 'review-header-home sona-clay mt-[calc(8*var(--review-pixel))] h-[calc(34*var(--review-pixel))] w-[calc(124*var(--review-pixel))] gap-[calc(2*var(--review-pixel))] rounded-[calc(11*var(--review-pixel))] pl-[calc(4*var(--review-pixel))] text-[length:calc(12*var(--review-pixel))] font-medium' : 'h-[calc(44*var(--review-pixel))] w-[calc(132*var(--review-pixel))] gap-[calc(6*var(--review-pixel))] px-[calc(12*var(--review-pixel))] text-[length:calc(13*var(--review-pixel))] leading-[calc(20*var(--review-pixel))] text-(color:--color-link)'}`}
              >
                <img
                  src={clay ? clayHomeReturn : homeBlue}
                  alt=""
                  width={clay ? 28 : 18}
                  height={clay ? 28 : 18}
                  className={
                    clay
                      ? 'size-[calc(28*var(--review-pixel))] shrink-0 object-contain'
                      : 'h-auto w-[calc(18*var(--review-pixel))]'
                  }
                />
                홈으로 돌아가기
              </Destination>
            )}
          </header>
          <main
            className={`px-4 pt-[calc(19*var(--review-pixel))] pb-[calc(32*var(--review-pixel))] sm:px-6 lg:pr-[calc(48*var(--review-pixel))] lg:pl-[calc(40*var(--review-pixel))] ${contentClassName ?? ''}`}
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
