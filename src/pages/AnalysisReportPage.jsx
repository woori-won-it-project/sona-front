import { useEffect, useRef, useState } from 'react';
import FigmaImage from '@/components/FigmaImage';
import { DeleteDialog, ReviewDeleteButton } from '@/components/ReviewDeleteControls';
import documentIcon from '@/assets/figma-icons/home-document.png';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import ReportComparisonModal from '@/components/reports/ReportComparisonModal';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import ReviewSidebarLogout from '@/components/layout/ReviewSidebarLogout';
import { useQuery } from '@tanstack/react-query';
import { listCompletedExperiments } from '@/api/experimentComparison';
import { reviewHomeApi } from '@/api/reviewHome';
import wave from '@/assets/analysis-progress/wave.svg';
import { isReportId } from '@/api/analysisReport';
import { useExperimentReport } from '@/hooks/useExperimentReport';
import { useDeleteReview } from '@/hooks/useReviewHome';
import { useReportVersions } from '@/hooks/useReportVersions';
import { useReportPdfDownload } from '@/hooks/useReportPdfDownload';
import SummaryView from '@/components/reports/experiment-report/SummaryView';
import QuestionsView from '@/components/reports/experiment-report/QuestionsView';
import { reportQuestionMemoryKey } from './reportQuestionMemory';
import SegmentsView from '@/components/reports/experiment-report/SegmentsView';
import PersonasView from '@/components/reports/experiment-report/PersonasView';
import PersonaDetail from '@/components/reports/experiment-report/PersonaDetail';
import { button, muted, panel, primary } from '@/components/reports/experiment-report/styles';
import { reportRoute, revisedDocumentRoute } from './analysisReportState';
import {
  PERSONA_FILTER_KEYS,
  SEGMENT_SOURCE,
  segmentReturnSearch,
  withoutSegmentState,
} from './experimentReportState';
import {
  canDeleteReview,
  hasReport,
  rerunInProgress,
  reviewHomeRoute,
  reviewMeta,
} from './reviewHomeState';
import ActiveRerunLink from '@/components/reports/ActiveRerunLink';
import './analysisReport.css';
import { reportResultColorVariables } from '@/components/reports/reportResultColors';
import ReportHeader, { ReportTabs } from '@/components/reports/experiment-report/ReportHeader';

const title =
  'text-[length:calc(28*var(--r)*var(--sona-font-scale))] leading-[calc(33*var(--r))] font-bold break-words';
const VIEWS = ['questions', 'segments', 'personas', 'responses'];

function ReportNotice({ children, retry, pending }) {
  return (
    <div className={`${panel} mt-[calc(20*var(--r))] p-[calc(24*var(--r))]`}>
      <p role={retry ? 'alert' : 'status'}>{children}</p>
      {retry && (
        <button type="button" className={`${button} mt-4`} disabled={pending} onClick={retry}>
          다시 시도
        </button>
      )}
    </div>
  );
}

function errorMessage(code) {
  if (code === 'REPORT_NOT_READY' || code === 'EXPERIMENT_NOT_COMPLETED')
    return '아직 실험과 채점이 완료되지 않았어요.';
  if (['NOT_FOUND', 'EXPERIMENT_NOT_FOUND', 'REPORT_CONTEXT_MISMATCH'].includes(code))
    return '해당 검수에 속한 분석 리포트를 찾을 수 없어요.';
  if (code === 'REPORT_DATA_MISMATCH') return '리포트 데이터 형식이 맞지 않아 표시할 수 없어요.';
  return '분석 리포트를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
}

function HowToRead({ onClose, personaCount, hasReadingTrace }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      aria-labelledby="report-howto-title"
      className="m-auto max-w-[calc(560*var(--r))] rounded-[calc(16*var(--r))] bg-(--color-background) p-[calc(24*var(--r))] text-(color:--color-text) shadow-md backdrop:bg-(--color-text)/35"
    >
      <h2
        id="report-howto-title"
        className="text-[length:calc(18*var(--r)*var(--sona-font-scale))] font-bold"
      >
        이 리포트 읽는 법
      </h2>
      <ul
        className={`my-[calc(12*var(--r))] grid list-disc gap-[calc(4*var(--r))] pl-[calc(18*var(--r))] text-[length:calc(14*var(--r)*var(--sona-font-scale))] ${muted}`}
      >
        <li>
          {hasReadingTrace === false
            ? `가상 고객 ${personaCount}명의 선택지 응답을 집계했어요. 이 목업 실험의 읽기·메모 기록은 제공되지 않아요.`
            : `가상 고객 ${personaCount}명이 설명서를 한 번 읽고 메모한 뒤, 설명서를 덮고 메모만 보고 답했어요.`}
        </li>
        <li>
          {hasReadingTrace === false
            ? '문항은 3지선다이고 승인 당시의 선택지와 채점 기준으로 자동 채점했어요.'
            : '문항은 3지선다이고 채점은 AI가 아니라 서버 코드가 해요. 아무것도 몰라도 약 33%는 맞혀요.'}
        </li>
        <li className="break-keep">
          <b className="text-(color:--color-text)">치명적 오답</b>은 보험금 지급 조건이나 보장
          범위를 실제보다 유리하게 이해한 답변이에요. 실제 보험금 청구 시 예상한 보장과 차이가
          발생해 민원이나 분쟁으로 이어질 수 있어요.
        </li>
        <li>
          {hasReadingTrace === false
            ? '고객 유형별 수치는 이번 목업의 참여자와 응답을 기준으로 계산했어요.'
            : '나이·금융지식에 따른 차이는 읽기 규칙에 넣은 가정이 반영된 결과예요. 실제 집단의 능력으로 일반화하지 마세요.'}
        </li>
        <li>
          {hasReadingTrace === false
            ? '개발용으로 생성한 응답이므로 실제 소비자 오해율과는 차이가 있어요.'
            : 'AI 응답 예시라 실제 소비자 오해율과는 차이가 있어요.'}
        </li>
      </ul>
      <div className="text-right">
        <button type="button" className={button} onClick={onClose}>
          닫기
        </button>
      </div>
    </dialog>
  );
}

export default function AnalysisReportPage() {
  const { reviewId, experimentId, questionId, view, reviewPersonaId } = useParams();
  const [search, setSearch] = useSearchParams();
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [howToOpen, setHowToOpen] = useState(false);
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const scenario = mock ? search.get('scenario') : null;
  const query = useExperimentReport({
    reviewId,
    experimentId,
    mock,
    scenario,
    homeScenario: mock ? search.get('homeScenario') : null,
  });
  // 같은 검수의 완료된 버전(V1, V2 …). 제목 옆에서 골라 그 버전의 리포트로 이동한다
  const versionList = useReportVersions({ reviewId, experimentId, mock, scenario });
  const navigate = useNavigate();
  const mockVersion = mock
    ? versionList.data?.versions.find((entry) => String(entry.experimentId) === experimentId)
    : undefined;
  const report =
    query.data && mockVersion
      ? { ...query.data, roundNumber: mockVersion.roundNumber }
      : query.data;
  const pdf = useReportPdfDownload({ report, query, reviewId, experimentId, mock, scenario });
  const alias =
    view === 'responses'
      ? 'personas'
      : scenario === 'numeric' && view === 'analysis'
        ? 'questions'
        : scenario === 'numeric' && view === 'characteristics'
          ? 'segments'
          : null;

  // 고객 유형별에서 들어온 페르소나 상세는 고객 유형별 탭으로 표시하고 그 탭으로 돌아간다
  const fromSegments = reviewPersonaId != null && search.get('from') === SEGMENT_SOURCE;
  // 고객 유형별 전용 파라미터는 버전·탭·다른 화면 이동에 따라가지 않는다
  const baseSearch = withoutSegmentState(search);
  const tab =
    questionId != null
      ? 'questions'
      : fromSegments
        ? 'segments'
        : reviewPersonaId != null || view === 'responses'
          ? 'personas'
          : (view ?? '');
  const invalid =
    !isReportId(reviewId) ||
    !isReportId(experimentId) ||
    (view != null && !VIEWS.includes(view) && !alias) ||
    (questionId != null && !isReportId(questionId)) ||
    (reviewPersonaId != null && !isReportId(reviewPersonaId));

  // 예전 주소(전체 응답표)는 페르소나 탭으로 옮긴다
  if (alias && !invalid)
    return (
      <Navigate
        replace
        to={reportRoute({ reviewId, experimentId, view: alias, search: baseSearch })}
      />
    );

  const personaFilters = new URLSearchParams();
  for (const key of PERSONA_FILTER_KEYS)
    if (search.get(key)) personaFilters.set(key, search.get(key));
  const withFilters = (path) =>
    personaFilters.size ? `${path}${path.includes('?') ? '&' : '?'}${personaFilters}` : path;
  const personaPath = (id) =>
    reportRoute({
      reviewId,
      experimentId,
      view: `personas/${encodeURIComponent(id)}`,
      search: baseSearch,
    });
  const paths = {
    view: (v) => reportRoute({ reviewId, experimentId, view: v, search: baseSearch }),
    question: (id) => reportRoute({ reviewId, experimentId, questionId: id, search: baseSearch }),
    persona: (id) => withFilters(personaPath(id)),
    // 고객 유형별 → 상세: 돌아올 탭(from=segments)과 그 탭의 상태(seg…)를 함께 넘긴다
    segmentPersona: (id, segmentSearch) => {
      const [path, query = ''] = personaPath(id).split('?');
      const next = new URLSearchParams(query);
      next.set('from', SEGMENT_SOURCE);
      for (const [key, value] of segmentSearch) next.set(key, value);
      return `${path}?${next}`;
    },
  };
  const segmentsPath = (() => {
    const back = segmentReturnSearch(search);
    const path = paths.view('segments');
    return back.size ? `${path}${path.includes('?') ? '&' : '?'}${back}` : path;
  })();

  const version = report?.roundNumber;
  const riskFree = report?.questions.every((q) => q.accuracy === 100);
  const revisionSearch = new URLSearchParams(baseSearch);
  for (const key of PERSONA_FILTER_KEYS) revisionSearch.delete(key);
  revisionSearch.set('from', version > 1 ? '12' : '08');
  const revisionPath =
    version > 1 && riskFree
      ? undefined
      : `/reviews/${encodeURIComponent(reviewId)}/experiments/${encodeURIComponent(experimentId)}/revision?${revisionSearch}`;
  const persona =
    reviewPersonaId != null
      ? report?.personas.find((p) => String(p.reviewPersonaId) === String(reviewPersonaId))
      : null;

  return (
    <ReviewWorkspaceLayout
      homePath={reviewHomeRoute(mock, baseSearch)}
      headerAction={false}
      activeSection="report"
      scrollContent
      waveSrc={wave}
      contentClassName={`report-workspace report-workspace-shell${version > 1 ? ' report-workspace-rerun' : ' report-workspace-initial'}`}
    >
      <div
        className="report-page text-[length:calc(15*var(--r)*var(--sona-font-scale))]"
        style={{ '--r': 'var(--review-pixel)', ...reportResultColorVariables }}
      >
        <ReportHeader
          report={report}
          versionSelection={{
            versions: versionList.data?.versions,
            reviewId,
            experimentId,
            onSelect: (id) =>
              navigate(reportRoute({ reviewId, experimentId: id, view: tab, search: baseSearch })),
          }}
          uploadPath={revisedDocumentRoute({ reviewId, experimentId, search: baseSearch })}
          revisionPath={revisionPath}
          onHowTo={() => setHowToOpen(true)}
          onCompare={() => setComparisonOpen(true)}
          onDownload={pdf.download}
          downloadDisabled={invalid || !pdf.canDownload}
          downloading={pdf.pending}
        />
        {/* 재실험 중이면 진행 화면으로 돌아갈 길 (이슈 #283) */}
        <ActiveRerunLink reviewId={reviewId} enabled={!mock && !invalid} notice />
        {!invalid && pdf.failed && (
          <ReportNotice retry={pdf.download} pending={!pdf.canDownload}>
            PDF를 만들지 못했어요. 잠시 후 다시 시도해 주세요.
          </ReportNotice>
        )}
        {!invalid && <ReportTabs current={tab} to={paths.view} />}
        <section
          key={`${experimentId}:${tab}:${questionId ?? reviewPersonaId ?? ''}`}
          className="report-body-scroll"
          aria-label="리포트 본문"
          tabIndex={0}
        >
          {invalid ? (
            <ReportNotice>올바른 문서, 실험, 문항 또는 페르소나 주소가 아니에요.</ReportNotice>
          ) : query.isPending ? (
            <ReportNotice>분석 리포트를 불러오고 있어요.</ReportNotice>
          ) : query.isError ? (
            <ReportNotice
              retry={() => query.refetch({ cancelRefetch: false })}
              pending={query.isFetching}
            >
              {errorMessage(query.error?.code)}
            </ReportNotice>
          ) : !report.personas.length || !report.questions.length ? (
            <ReportNotice>저장된 실험 응답이 없어요.</ReportNotice>
          ) : tab === 'questions' ? (
            <QuestionsView
              report={report}
              openId={questionId}
              paths={paths}
              memoryKey={reportQuestionMemoryKey({ reviewId, experimentId, mock, scenario })}
            />
          ) : reviewPersonaId != null ? (
            persona ? (
              <PersonaDetail
                report={report}
                persona={persona}
                paths={paths}
                backTo={fromSegments ? segmentsPath : withFilters(paths.view('personas'))}
              />
            ) : (
              <ReportNotice>이 실험에 참여한 페르소나를 찾을 수 없어요.</ReportNotice>
            )
          ) : tab === 'segments' ? (
            <SegmentsView report={report} search={search} setSearch={setSearch} paths={paths} />
          ) : tab === 'personas' ? (
            <PersonasView report={report} search={search} setSearch={setSearch} paths={paths} />
          ) : (
            <SummaryView report={report} paths={paths} />
          )}
        </section>
        {comparisonOpen && report && (
          <ReportComparisonModal
            key={`${reviewId}:${experimentId}`}
            report={{
              ...report,
              versions: [{ reviewId, experimentId, roundNumber: report.roundNumber }],
            }}
            mock={mock}
            scenario={scenario}
            search={baseSearch}
            styles={{ panel, muted, button, primary }}
            onClose={() => setComparisonOpen(false)}
          />
        )}
        {howToOpen && report && (
          <HowToRead
            personaCount={report.summary.personaCount}
            hasReadingTrace={report.hasReadingTrace}
            onClose={() => setHowToOpen(false)}
          />
        )}
      </div>
    </ReviewWorkspaceLayout>
  );
}

export function AnalysisReportEntryPage() {
  const { reviewId } = useParams();
  const [search] = useSearchParams();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  if (mock)
    return (
      <Navigate
        replace
        to={reportRoute({ reviewId: reviewId ?? '201', experimentId: '1', search })}
      />
    );
  return reviewId ? <LatestReportRedirect reviewId={reviewId} /> : <ReportList />;
}

/** /reviews/:id/report → 이 검수의 가장 최근 완료 실험 리포트 (V1, V2 … 중 마지막) */
function LatestReportRedirect({ reviewId }) {
  const versions = useQuery({
    queryKey: ['report-entry', 'latest', reviewId],
    queryFn: ({ signal }) => listCompletedExperiments({ reviewId, signal }),
    retry: false,
  });
  const latest = versions.data?.reduce(
    (best, version) => (!best || version.roundNumber > best.roundNumber ? version : best),
    null,
  );
  if (latest) {
    return (
      <Navigate
        replace
        to={reportRoute({ reviewId, experimentId: latest.experimentId, search: '' })}
      />
    );
  }
  return (
    <ReportEntryLayout>
      <p className="mt-6 text-(color:--color-sub-text)" role="status">
        {versions.isPending
          ? '분석 리포트를 찾고 있어요.'
          : versions.isError
            ? '분석 리포트를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
            : '이 검수는 아직 끝난 실험이 없어 리포트가 없어요.'}
      </p>
    </ReportEntryLayout>
  );
}

/** 사이드바 분석 내역: 리포트가 있는 검수(실험이 끝난 검수) 목록 */
function ReportList() {
  const [target, setTarget] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const locked = useRef(false);
  const heading = useRef(null);
  const remove = useDeleteReview(reviewHomeApi, 'server');
  const reviews = useQuery({
    queryKey: ['report-entry', 'reviews'],
    queryFn: ({ signal }) => reviewHomeApi.list({ signal }),
    retry: false,
  });
  const rows = (reviews.data ?? []).filter(hasReport);

  function openDelete(review) {
    if (locked.current || deleteOpen) return;
    remove.reset();
    setTarget({ review });
    setDeleteOpen(true);
  }

  async function confirmDelete() {
    if (locked.current) return;
    locked.current = true;
    try {
      await remove.mutateAsync(target.review);
      setDeleteOpen(false);
      requestAnimationFrame(() => heading.current?.focus());
    } catch {
      // The mutation error is shown in the shared confirmation dialog.
    } finally {
      locked.current = false;
    }
  }

  return (
    <ReportEntryLayout history headingRef={heading}>
      <p className="report-page-description shrink-0">완료된 검수의 분석 결과를 확인하세요.</p>
      {reviews.isPending ? (
        <p className="mt-6 text-(color:--color-sub-text)" role="status">
          검수 목록을 불러오고 있어요.
        </p>
      ) : reviews.isError ? (
        <p className="mt-6 text-red-700" role="alert">
          검수 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.
        </p>
      ) : !rows.length ? (
        <p className="mt-6 text-(color:--color-sub-text)" role="status">
          아직 분석 리포트가 있는 검수가 없어요.
        </p>
      ) : (
        <ul
          aria-label="완료된 검수"
          tabIndex={0}
          className="-mx-2 mt-4 grid min-h-0 flex-1 [scrollbar-gutter:stable] content-start gap-3 overflow-x-hidden overflow-y-auto overscroll-contain pt-2 pr-(--sona-scroll-gap) pb-3 pl-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--color-focus)"
        >
          {rows.map((review) => (
            <li
              key={review.reviewId}
              className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-[calc(12*var(--review-pixel))] bg-(--color-surface) px-5 py-4"
            >
              <span className="flex min-w-0 items-center gap-[calc(12*var(--review-pixel))]">
                <FigmaImage
                  src={documentIcon}
                  alt=""
                  width={20}
                  height={20}
                  className="size-[calc(20*var(--review-pixel))] shrink-0 object-contain"
                />
                <span className="grid min-w-0">
                  <span className="truncate font-medium" title={review.filename ?? undefined}>
                    {review.filename ?? '파일명 없음'}
                  </span>
                  <span className="text-sm text-(color:--color-sub-text)">
                    {reviewMeta(review)}
                  </span>
                  <ActiveRerunLink
                    reviewId={review.reviewId}
                    enabled={rerunInProgress(review)}
                    label={(review.filename ?? '파일명 없음') + ' 재실험 진행 화면으로'}
                  />
                </span>
              </span>
              <div className="ms-auto me-1.5 grid shrink-0 grid-cols-[auto_1.5rem] items-center gap-2">
                <Link
                  to={`/reviews/${encodeURIComponent(review.reviewId)}/report`}
                  className="workflow-control workflow-press sona-action sona-clay px-4"
                  data-tone="mist"
                >
                  리포트 보기 <span aria-hidden="true">›</span>
                </Link>
                {canDeleteReview(review, 'COMPLETED') && (
                  <ReviewDeleteButton
                    review={review}
                    disabled={remove.isPending}
                    onClick={openDelete}
                    className="w-6!"
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {target && (
        <DeleteDialog
          open={deleteOpen}
          target={target}
          pending={remove.isPending}
          error={
            remove.isError &&
            (remove.error?.message || '검수를 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.')
          }
          onCancel={() => {
            if (!locked.current) setDeleteOpen(false);
          }}
          onConfirm={confirmDelete}
        />
      )}
    </ReportEntryLayout>
  );
}

function ReportEntryLayout({ children, history = false, headingRef }) {
  return (
    <ReviewWorkspaceLayout
      homePath="/reviews"
      headerAction={false}
      activeSection="report"
      scrollContent
      contentClassName={history ? 'report-history' : undefined}
      waveSrc={wave}
      sidebarFooter={<ReviewSidebarLogout />}
    >
      <div
        className={history ? 'flex min-h-0 flex-1 flex-col' : undefined}
        style={{ '--r': 'var(--review-pixel)' }}
      >
        <h1
          ref={headingRef}
          tabIndex={history ? -1 : undefined}
          className={history ? 'report-page-title shrink-0' : title}
        >
          {history ? '분석 내역' : '분석 리포트'}
        </h1>
        {children}
      </div>
    </ReviewWorkspaceLayout>
  );
}
