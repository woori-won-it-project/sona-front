import { clearCurrentMember } from '@/hooks/useCurrentMember';
import FigmaImage from '@/components/FigmaImage';
import { Spinner } from '@/components/LoadingSpinner';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { reviewHomeApi } from '@/api/reviewHome';
import { createMockReviewHomeApi } from '@/api/mocks/reviewHome';
import { useReviewHome } from '@/hooks/useReviewHome';
import { isAnalysisWriteActive } from '@/hooks/useAnalysisProgress';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import documentIcon from '@/assets/figma-icons/home-document.png';
import clayLogout from '@/assets/figma-icons/logout.png';
import clayLounge from '@/assets/review-home/clay-lounge.png';
import { analysisWriteMarkers } from './analysisProgressState';
import {
  activeRerunHandoff,
  canDeleteReview,
  isRunningStep,
  resumePath,
  reviewMeta,
  stageLabel,
  stepProgress,
} from './reviewHomeState';
import { workflowMotionAllowed } from './workflowMotion';
import './reviewHome.css';

const action = 'workflow-control workflow-press sona-action sona-clay';
const sectionTitle =
  'text-[length:calc(21*var(--u)*var(--sona-font-scale))] leading-[calc(25*var(--u))] font-semibold text-[#173657]';
const filename = (review) => review.filename ?? '파일명 없음';

function ReviewCard({ review, busy, onResume, onDelete }) {
  const name = filename(review);
  return (
    <li
      data-review-position={review.reviewId}
      className="workflow-control review-home-hover flex min-h-(--review-active-card-height) min-w-0 flex-col gap-[calc(14*var(--u))] rounded-[calc(16*var(--u))] bg-(--color-surface) py-[calc(19*var(--u))] pr-[calc(22*var(--u))] pl-[calc(20*var(--u))]"
    >
      <div className="min-w-0 pr-[calc(6*var(--u))]">
        <p
          className="truncate text-[length:calc(18*var(--u)*var(--sona-font-scale))] leading-[calc(21*var(--u))] font-semibold text-[#173657]"
          title={name}
        >
          {name}
        </p>
        <div className="mt-[calc(9*var(--u))] flex justify-between gap-2 pr-[calc(4*var(--u))] leading-[calc(16*var(--u))] text-[#526e88]">
          <span className="flex min-w-0 items-center gap-[calc(6*var(--u))]">
            <span className="truncate">
              최근 작업 · {review.analysisFailed ? '분석 미완료' : stageLabel(review.currentStep)}
            </span>
            {!review.analysisFailed && isRunningStep(review.currentStep) && (
              <span
                data-review-running=""
                className="inline-flex shrink-0 items-center gap-[calc(4*var(--u))] rounded-full bg-[#e4edf6] px-[calc(7*var(--u))] text-[length:calc(12*var(--u)*var(--sona-font-scale))] leading-[calc(18*var(--u))] font-semibold text-[#173657]"
              >
                <Spinner className="size-[calc(10*var(--u))] border-2" />
                진행 중
              </span>
            )}
          </span>
          <span className="shrink-0 font-medium text-[#173657]">
            {review.progress == null ? '—' : review.progress + '%'}
          </span>
        </div>
        <div
          className="mt-[calc(12*var(--u))] h-[calc(6*var(--u))] overflow-hidden rounded-full bg-[#e4edf6]"
          role={review.progress == null ? undefined : 'progressbar'}
          aria-label={name + ' 검수 진행률'}
          aria-valuenow={review.progress}
        >
          {review.progress != null && (
            <div
              className="h-full rounded-full bg-(--color-progress)"
              style={{ width: review.progress + '%' }}
            />
          )}
        </div>
      </div>
      <div className="flex flex-row-reverse justify-between gap-2">
        <button
          type="button"
          disabled={busy || !canDeleteReview(review)}
          onClick={() => onDelete(review)}
          aria-label={name + ' 삭제하기'}
          className={action + ' min-w-[calc(76*var(--u))]'}
          data-tone="danger-solid"
        >
          삭제하기
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onResume(review)}
          aria-label={name + ' 검수 이어하기'}
          className={action + ' min-w-[calc(117*var(--u))]'}
          data-tone="primary"
        >
          검수 이어하기
        </button>
      </div>
    </li>
  );
}

function DeleteDialog({ open, target, pending, error, onCancel, onConfirm }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    if (!open) return;
    element.showModal();
    return () => element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="delete-title"
      aria-describedby="delete-filename delete-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onCancel();
      }}
      className="workflow-dialog fixed inset-0 m-auto max-h-[90dvh] w-[calc(460*var(--u))] max-w-[95vw] overflow-y-auto rounded-[calc(16*var(--u))] bg-(--color-surface) px-[calc(28*var(--u))] py-[calc(22*var(--u))] text-(color:--color-text) backdrop:bg-[#293f56]/[.26]"
    >
      <h2
        id="delete-title"
        className="text-[length:calc(23*var(--u)*var(--sona-font-scale))] leading-[calc(27*var(--u))] font-bold"
      >
        진행 중인 검수를 삭제할까요?
      </h2>
      <p
        id="delete-filename"
        className="mt-[calc(11*var(--u))] text-[length:calc(16*var(--u)*var(--sona-font-scale))] leading-[calc(19*var(--u))] wrap-anywhere"
      >
        {filename(target.review)}
      </p>
      <p
        id="delete-description"
        className="mt-[calc(13*var(--u))] rounded-[calc(8*var(--u))] bg-[#faeae7] px-[calc(12*var(--u))] py-[calc(9*var(--u))] text-[length:calc(14*var(--u)*var(--sona-font-scale))] leading-[calc(18*var(--u))] text-[#913936]"
      >
        {target.replace
          ? '새 문서를 등록하면 이 검수의 진행 내용이 삭제돼요.'
          : '이 문서의 검수 진행 내용은 삭제돼요.'}
      </p>
      {error && (
        <p
          role="alert"
          className="mt-[calc(7*var(--u))] text-[length:calc(14*var(--u)*var(--sona-font-scale))] leading-[calc(17*var(--u))] font-medium text-[#883f3b]"
        >
          {error}
        </p>
      )}
      <div
        className="mt-[calc(14*var(--u))] flex flex-wrap justify-end gap-[calc(12*var(--u))]"
        aria-busy={pending}
      >
        <button
          type="button"
          autoFocus
          disabled={pending}
          onClick={onCancel}
          className={action + ' min-w-[calc(84*var(--u))]'}
          data-tone="mist"
        >
          취소
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={onConfirm}
          className={
            action +
            (target.replace ? ' min-w-[calc(192*var(--u))]' : ' min-w-[calc(108*var(--u))]')
          }
          data-tone="danger-solid"
        >
          {pending ? '삭제 중…' : target.replace ? '삭제하고 새 문서 등록' : '검수 삭제'}
        </button>
      </div>
    </dialog>
  );
}

function ReviewHistory({ reviews, onReport, busy }) {
  return (
    <section
      data-review-position="history"
      className="review-home-history mt-[calc(33*var(--u))]"
      aria-labelledby="history-title"
    >
      <h2 id="history-title" className={sectionTitle}>
        이전 검수 내역 <span aria-live="polite">{reviews.length}건</span>
      </h2>
      <div className="review-history-panel mt-[calc(12*var(--u))] min-w-0 bg-(--color-surface)">
        <div role="table" aria-labelledby="history-title" className="flex min-h-0 min-w-0 flex-col">
          <div role="rowgroup" className="review-history-header shrink-0 overflow-hidden">
            <div
              role="row"
              className="history-grid min-h-[calc(35*var(--u))] items-center rounded-[calc(8*var(--u))] bg-(--color-selected) font-medium"
            >
              <span role="columnheader" className="pl-[calc(32*var(--u))]">
                파일명
              </span>
              <span role="columnheader" className="text-center">
                문서 종류
              </span>
              <span role="columnheader" className="text-center">
                분석 결과
              </span>
            </div>
          </div>
          <div
            role="rowgroup"
            tabIndex={0}
            className="review-history-scroll max-h-[calc(189*var(--u))] min-w-0 overflow-y-auto overscroll-y-contain lg:max-h-none"
          >
            {reviews.map((review) => (
              <div
                key={review.reviewId}
                role="row"
                className="history-grid workflow-control review-home-hover min-h-[calc(63*var(--u))] items-center border-b border-(--color-selected) py-[calc(4*var(--u))]"
              >
                <span
                  role="cell"
                  className="flex min-w-0 items-center gap-[calc(12*var(--u))] text-[length:calc(15*var(--u)*var(--sona-font-scale))] text-[#173657]"
                >
                  <FigmaImage
                    src={documentIcon}
                    alt=""
                    width={20}
                    height={20}
                    className="size-[calc(20*var(--u))] shrink-0 object-contain"
                  />
                  <span className="grid min-w-0 flex-1">
                    <span className="truncate" title={filename(review)}>
                      {filename(review)}
                    </span>
                    <span className="truncate text-[length:calc(12.6*var(--u)*var(--sona-font-scale))] text-(color:--color-sub-text)">
                      {reviewMeta(review).replace(/ \d{2}:\d{2}$/, '')}
                    </span>
                  </span>
                </span>
                <span role="cell" className="text-center text-[#173657]">
                  {review.documentType === 'PRODUCT_GUIDE'
                    ? '상품설명서'
                    : review.documentType === 'TERMS'
                      ? '보험 약관'
                      : '—'}
                </span>
                <span role="cell">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onReport(review.reviewId)}
                    aria-label={filename(review) + ' 리포트 보기'}
                    className={action + ' review-history-action w-full'}
                    data-tone="mist"
                  >
                    리포트 보기 <span aria-hidden="true">›</span>
                  </button>
                </span>
              </div>
            ))}
          </div>
        </div>
        {!reviews.length && (
          <p className="p-4 text-center text-(color:--color-sub-text)">이전 검수 내역이 없어요.</p>
        )}
      </div>
    </section>
  );
}

function ReviewHome({ mock, scenario, reportPath, resolveReportPath, resolveResumePath }) {
  const navigate = useNavigate();
  const api = useMemo(
    () => (mock ? createMockReviewHomeApi(scenario) : reviewHomeApi),
    [mock, scenario],
  );
  const { list, resume, remove, signOut, queryClient } = useReviewHome(
    api,
    mock ? ['mock', scenario] : 'server',
  );
  const [target, setTarget] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const locked = useRef(false);
  const layout = useRef(null);
  const deletionLayout = useRef(null);
  const homeSuffix = mock ? '?mock=1' : '';
  const suffix =
    mock && scenario ? homeSuffix + '&homeScenario=' + encodeURIComponent(scenario) : homeSuffix;
  const createPath =
    '/documents' +
    suffix +
    (mock && (!scenario || scenario === 'numeric') ? '&scenario=numeric' : '');
  const active =
    list.data
      ?.filter((review) => review.status === 'IN_PROGRESS')
      .map((review) => {
        const markers = analysisWriteMarkers(review.reviewId, mock);
        const analyzing =
          isAnalysisWriteActive(review.reviewId, mock) && review.currentStep === 'DOC_UPLOAD';
        const currentStep = analyzing ? 'ANALYZING' : review.currentStep;
        return {
          ...review,
          currentStep,
          // 서버 목록에는 진행률이 없어 지금 단계로 계산한다
          progress: review.progress ?? stepProgress(currentStep),
          // 분석을 요청했지만 끝나지 않고 문서 등록 단계로 돌아온 검수 (실패·중단)
          analysisFailed:
            review.currentStep === 'DOC_UPLOAD' &&
            !analyzing &&
            (review.failedStage != null ||
              markers.failed.isPending() ||
              markers.pending.isPending()),
        };
      }) ?? [];
  const history = list.data?.filter((review) => review.status === 'COMPLETED') ?? [];
  const replacement =
    mock && scenario === 'replace' && active.find((review) => review.reviewId === 1);
  const busy = resume.isPending || remove.isPending || signOut.isPending;

  useLayoutEffect(() => {
    const snapshot = deletionLayout.current;
    if (!snapshot || !list.data || list.data.some((row) => row.reviewId === snapshot.id)) return;
    deletionLayout.current = null;
    if (!layout.current || !workflowMotionAllowed()) return;

    const motions = [...layout.current.querySelectorAll('[data-review-position]')].map((node) => {
      const currentTop = node.getBoundingClientRect().top;
      return {
        node,
        distance: (snapshot.top.get(node.dataset.reviewPosition) ?? currentTop) - currentTop,
      };
    });
    const styles = getComputedStyle(layout.current);
    const duration = Number.parseFloat(styles.getPropertyValue('--workflow-transition-duration'));
    const easing = styles.getPropertyValue('--workflow-ease').trim();
    for (const { node, distance } of motions) {
      if (Math.abs(distance) < 1) continue;
      node.animate?.([{ translate: `0 ${distance}px` }, { translate: '0 0' }], {
        duration,
        easing,
      });
    }
  }, [list.data]);

  async function run(action, fallback) {
    if (locked.current) return;
    locked.current = true;
    setFeedback('');
    try {
      await action();
    } catch {
      setFeedback(fallback);
    } finally {
      locked.current = false;
    }
  }

  function resumeReview(review) {
    void run(async () => {
      const detail = await resume.mutateAsync(review.reviewId);
      if (detail?.reviewId !== review.reviewId) {
        throw new Error('선택한 검수의 상세 정보를 확인하지 못했습니다.');
      }
      const markers = analysisWriteMarkers(detail.reviewId, mock);
      const resumeAnalysis =
        detail.currentStep === 'DOC_UPLOAD' &&
        (detail.failedStage != null ||
          markers.failed.isPending() ||
          markers.pending.isPending() ||
          isAnalysisWriteActive(detail.reviewId, mock));
      const destination = resumeAnalysis
        ? '/analysis/' + detail.reviewId
        : mock && detail.numeric && detail.currentStep === 'EXPERIMENT'
          ? '/personas/' + detail.reviewId
          : (resolveResumePath?.(detail) ?? resumePath(detail));
      if (!destination) {
        await list.refetch();
        setFeedback(
          detail.status === 'IN_PROGRESS'
            ? '이 검수 단계의 화면은 아직 연결되지 않았어요.'
            : '검수 상태가 바뀌었어요. 갱신된 목록을 확인하세요.',
        );
        return;
      }
      // 재실험 중이면 재실험 화면이 받는 인계 정보도 함께 넘긴다 (화면은 검수 상세로도 다시 만든다)
      const handoff = mock ? null : activeRerunHandoff(detail);
      navigate(destination + suffix + (mock && detail.numeric ? '&scenario=numeric' : ''), {
        state: {
          resumedReviewId: String(detail.reviewId),
          ...(handoff && destination.includes('/rerun/') ? { handoff } : {}),
        },
        viewTransition:
          /^\/(documents|analysis)(\/|$)/.test(destination) && workflowMotionAllowed(),
      });
    }, '검수 상세를 불러오지 못했습니다. 다시 시도해 주세요.');
  }

  function openDelete(review, replace = false) {
    remove.reset();
    setFeedback('');
    setTarget({ review, replace });
    setDeleteOpen(true);
  }

  async function confirmDelete() {
    await run(async () => {
      const id = target.review.reviewId;
      if (!target.replace && workflowMotionAllowed() && layout.current) {
        deletionLayout.current = {
          id,
          top: new Map(
            [...layout.current.querySelectorAll('[data-review-position]')].map((node) => [
              node.dataset.reviewPosition,
              node.getBoundingClientRect().top,
            ]),
          ),
        };
      }
      try {
        await remove.mutateAsync(id);
      } catch (error) {
        deletionLayout.current = null;
        throw error;
      }
      setDeleteOpen(false);
      if (target.replace) navigate(createPath, { viewTransition: workflowMotionAllowed() });
      else requestAnimationFrame(() => document.getElementById('active-reviews-title')?.focus());
    }, '검수를 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }

  function showReport(reviewId) {
    if (mock && list.data?.some((review) => review.reviewId === reviewId && review.numeric)) {
      navigate('/reviews/' + reviewId + '/experiments/1/report?mock=1&scenario=numeric');
      return;
    }
    const destination = resolveReportPath?.(reviewId);
    if (destination) navigate(destination);
    else setFeedback('분석 리포트 화면은 아직 연결되지 않았어요.');
  }

  function logout() {
    void run(async () => {
      await signOut.mutateAsync();
      if (import.meta.env.DEV && mock) {
        (await import('@/api/mocks/auth')).logoutMock();
        await clearCurrentMember(queryClient, true);
        const filters = { queryKey: ['review-home', ['mock']] };
        await queryClient.cancelQueries(filters);
        queryClient.removeQueries(filters);
      } else {
        await queryClient.cancelQueries();
        queryClient.clear();
      }
      navigate(mock ? '/login?mock=1' : '/login', {
        replace: true,
        viewTransition: workflowMotionAllowed(),
      });
    }, '로그아웃하지 못했습니다. 다시 시도해 주세요.');
  }

  const headerAction = (
    <button
      type="button"
      disabled={busy}
      onClick={logout}
      className={action + ' document-sidebar-logout'}
    >
      <span aria-hidden="true" className="document-logout-icon">
        <FigmaImage src={clayLogout} alt="" />
      </span>
      <span>{signOut.isPending ? '로그아웃 중…' : '로그아웃'}</span>
    </button>
  );

  const createContent = (
    <>
      <span aria-hidden="true">＋</span> 새 문서 등록하기
    </>
  );
  const createClass = action + ' mt-(--review-heading-content-gap) min-w-[calc(163*var(--u))]';

  return (
    <ReviewWorkspaceLayout
      homePath={
        '/reviews' +
        homeSuffix +
        (mock && scenario ? '&scenario=' + encodeURIComponent(scenario) : '')
      }
      reportPath={reportPath}
      homeCurrent
      headerAction={false}
      contentClassName="review-home-content"
      alignWorkflowHeading
      scrollContent
      sidebarStyle="clay"
      sidebarFooter={
        <div className="document-sidebar-footer review-home-sidebar-footer">{headerAction}</div>
      }
    >
      <div className="review-home">
        <div className="review-home-lounge">
          <div>
            <h1 className="text-[length:calc(38*var(--u)*var(--sona-font-scale))] leading-[calc(45*var(--u))] font-bold">
              검수 홈
            </h1>
            <p className="mt-(--review-heading-copy-gap) text-[length:calc(15*var(--u)*var(--sona-font-scale))] leading-[calc(18*var(--u))] text-(color:--color-text)">
              진행 중인 검수와 이전 검수 결과를 확인하세요.
            </p>
            {replacement ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => openDelete(replacement, true)}
                className={createClass}
                data-tone="primary"
              >
                {createContent}
              </button>
            ) : (
              <Link
                to={createPath}
                className={createClass}
                data-tone="primary"
                viewTransition={workflowMotionAllowed()}
              >
                {createContent}
              </Link>
            )}
          </div>
          <FigmaImage src={clayLounge} alt="" width={296} height={167} />
        </div>

        {feedback && !deleteOpen && (
          <p role="alert" className="mt-2 text-[#dc2626]">
            {feedback}
          </p>
        )}
        {list.isPending && (
          <div className="review-home-status flex items-start gap-[calc(14*var(--u))] pt-[calc(32*var(--u))]">
            <span
              aria-hidden="true"
              className="mt-px size-[calc(16*var(--u))] shrink-0 rounded-full bg-(--color-primary)"
            />
            <p role="status">검수 목록을 불러오는 중이에요.</p>
          </div>
        )}
        {list.isError && (
          <div className="review-home-status flex flex-col items-start gap-[calc(22*var(--u))] py-[calc(26*var(--u))] text-[#883f3b]">
            <p role="alert">검수 내역을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
            <button
              type="button"
              className={action + ' min-w-[calc(100*var(--u))] shrink-0'}
              data-tone="primary"
              disabled={list.isFetching}
              onClick={() => void list.refetch()}
            >
              다시 시도
            </button>
          </div>
        )}
        {list.data && (
          <div ref={layout} className="review-home-sections workflow-enter">
            <section
              className="review-home-active mt-[calc(27*var(--u))]"
              aria-labelledby="active-reviews-title"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 id="active-reviews-title" tabIndex={-1} className={sectionTitle}>
                  진행 중인 검수 <span aria-live="polite">{active.length}건</span>
                </h2>
                {active.length > 2 && (
                  <p className="text-(color:--color-sub-text)">스크롤하여 더 보기</p>
                )}
              </div>
              {active.length ? (
                <div
                  tabIndex={active.length > 2 ? 0 : undefined}
                  data-scrollable={active.length > 2}
                  className="review-home-list mt-[calc(14*var(--u))] overflow-y-auto sm:max-h-[calc(var(--review-active-card-height)+clamp(0px,(100dvh-780px)/5,140px))]"
                >
                  <ul className="grid gap-[calc(16*var(--u))] sm:grid-cols-2">
                    {active.map((review) => (
                      <ReviewCard
                        key={review.reviewId}
                        review={review}
                        busy={busy}
                        onResume={resumeReview}
                        onDelete={openDelete}
                      />
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="mt-[calc(14*var(--u))] flex min-h-[calc(140*var(--u))] flex-col items-start gap-[calc(12*var(--u))] rounded-[calc(16*var(--u))] bg-(--color-surface) px-[calc(28*var(--u))] pt-[calc(37*var(--u))] pb-[calc(20*var(--u))]">
                  <p className="text-[length:calc(19*var(--u)*var(--sona-font-scale))] leading-[calc(23*var(--u))] font-semibold">
                    진행 중인 검수가 없어요.
                  </p>
                  <p className="text-[length:calc(14*var(--u)*var(--sona-font-scale))] leading-[calc(18*var(--u))] text-[#526e88]">
                    새 문서를 등록해 검수를 시작해 보세요.
                  </p>
                </div>
              )}
            </section>
            <ReviewHistory reviews={history} onReport={showReport} busy={busy} />
          </div>
        )}
        {target && (
          <DeleteDialog
            open={deleteOpen}
            target={target}
            pending={remove.isPending}
            error={feedback}
            onCancel={() => {
              setDeleteOpen(false);
              setFeedback('');
            }}
            onConfirm={confirmDelete}
          />
        )}
      </div>
    </ReviewWorkspaceLayout>
  );
}

export default function ReviewHomePage(props) {
  const [search] = useSearchParams();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const scenario = mock ? search.get('scenario') : null;
  const reportQuery = new URLSearchParams(mock ? { mock: '1' } : {});
  if (scenario) reportQuery.set('homeScenario', scenario);
  const reportSuffix = reportQuery.size ? '?' + reportQuery : '';
  return (
    <ReviewHome
      key={JSON.stringify([mock, scenario])}
      mock={mock}
      scenario={scenario}
      reportPath={'/reports' + reportSuffix}
      resolveReportPath={(reviewId) =>
        `/reviews/${encodeURIComponent(reviewId)}/report` + reportSuffix
      }
      {...props}
    />
  );
}
