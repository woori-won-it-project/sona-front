import FigmaImage from '@/components/FigmaImage';
import editIcon from '@/assets/figma-icons/rerun-edit.png';
import compareIcon from '@/assets/figma-icons/rerun-compare.png';
import uploadIcon from '@/assets/figma-icons/rerun-upload.png';
import { useEffect, useRef, useState } from 'react';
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
import { useReportVersions } from '@/hooks/useReportVersions';
import SummaryView from '@/components/reports/experiment-report/SummaryView';
import QuestionsView from '@/components/reports/experiment-report/QuestionsView';
import SegmentsView from '@/components/reports/experiment-report/SegmentsView';
import PersonasView from '@/components/reports/experiment-report/PersonasView';
import PersonaDetail from '@/components/reports/experiment-report/PersonaDetail';
import { button, muted, panel, primary } from '@/components/reports/experiment-report/styles';
import { reportRoute, revisedDocumentRoute } from './analysisReportState';
import { PERSONA_FILTER_KEYS } from './experimentReportState';
import { hasReport, reviewHomeRoute, reviewMeta } from './reviewHomeState';
import './analysisReport.css';

const title = 'text-[length:calc(28*var(--r))] leading-[calc(33*var(--r))] font-bold break-words';
const TABS = [
  ['', '요약'],
  ['questions', '문항별'],
  ['segments', '고객 유형별'],
  ['personas', '페르소나'],
];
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
      className="m-auto max-w-[calc(560*var(--r))] rounded-[calc(16*var(--r))] bg-(--color-background) p-[calc(24*var(--r))] text-(color:--color-text) shadow-lg backdrop:bg-(--color-text)/35"
    >
      <h2 id="report-howto-title" className="text-[length:calc(18*var(--r))] font-bold">
        이 리포트 읽는 법
      </h2>
      <ul
        className={`my-[calc(12*var(--r))] grid list-disc gap-[calc(4*var(--r))] pl-[calc(18*var(--r))] text-[length:calc(14*var(--r))] ${muted}`}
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
        <li>
          <b className="text-(color:--color-text)">치명적 오답</b>은 보장을 실제보다 크게 믿은
          답이에요. 민원으로 이어지기 쉬운 오해예요.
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
      <button type="button" className={button} onClick={onClose}>
        닫기
      </button>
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
  const query = useExperimentReport({ reviewId, experimentId, mock, scenario });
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
  const alias =
    view === 'responses'
      ? 'personas'
      : scenario === 'numeric' && view === 'analysis'
        ? 'questions'
        : scenario === 'numeric' && view === 'characteristics'
          ? 'segments'
          : null;

  const tab =
    questionId != null
      ? 'questions'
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
    return <Navigate replace to={reportRoute({ reviewId, experimentId, view: alias, search })} />;

  const personaFilters = new URLSearchParams();
  for (const key of PERSONA_FILTER_KEYS)
    if (search.get(key)) personaFilters.set(key, search.get(key));
  const withFilters = (path) =>
    personaFilters.size ? `${path}${path.includes('?') ? '&' : '?'}${personaFilters}` : path;
  const paths = {
    view: (v) => reportRoute({ reviewId, experimentId, view: v, search }),
    question: (id) => reportRoute({ reviewId, experimentId, questionId: id, search }),
    persona: (id) =>
      withFilters(
        reportRoute({
          reviewId,
          experimentId,
          view: `personas/${encodeURIComponent(id)}`,
          search,
        }),
      ),
  };

  const version = report?.roundNumber;
  const riskFree = report?.questions.every((q) => q.accuracy === 100);
  const revisionSearch = new URLSearchParams(search);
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
      homePath={reviewHomeRoute(mock, search)}
      reportPath={!invalid ? paths.view('') : undefined}
      activeSection="report"
      workflowStep={version > 1 ? '12' : '08'}
      scrollContent
      waveSrc={wave}
      contentClassName={`report-workspace${version > 1 ? ' report-workspace-rerun' : ' report-workspace-initial'}`}
    >
      <div className="text-[length:calc(15*var(--r))]" style={{ '--r': 'var(--review-pixel)' }}>
        <div className="report-heading flex flex-wrap items-end justify-between gap-x-[calc(20*var(--r))] gap-y-[calc(10*var(--r))]">
          <div className="report-context grid min-w-0 flex-1 basis-[calc(320*var(--r))] gap-[calc(6*var(--r))]">
            <div className="flex flex-wrap items-center gap-[calc(10*var(--r))]">
              <h1 className={title}>{version ? `V${version} ` : ''}분석 리포트</h1>
              <VersionSelect
                versions={versionList.data?.versions}
                reviewId={reviewId}
                experimentId={experimentId}
                onSelect={(id) =>
                  navigate(reportRoute({ reviewId, experimentId: id, view: tab, search }))
                }
              />
            </div>
            {report && (
              <div className="flex flex-wrap gap-[calc(6*var(--r))] text-[length:calc(12*var(--r))]">
                {[
                  `가상 고객 ${report.summary.personaCount}명`,
                  `${report.summary.questionCount}문항 · 3지선다`,
                  report.createdAt && `${report.createdAt.slice(0, 10)} 실험`,
                ]
                  .filter(Boolean)
                  .map((chip) => (
                    <span
                      key={chip}
                      className="rounded-[calc(7*var(--r))] bg-(--color-selected) px-[calc(10*var(--r))] py-[calc(3*var(--r))] text-(color:--color-link)"
                    >
                      {chip}
                    </span>
                  ))}
              </div>
            )}
          </div>
          {report && (
            <div className="flex flex-wrap items-center gap-[calc(8*var(--r))] lg:basis-full lg:justify-end">
              <button type="button" className={button} onClick={() => setHowToOpen(true)}>
                이 리포트 읽는 법
              </button>
              <button type="button" className={button} onClick={() => setComparisonOpen(true)}>
                {version > 1 && (
                  <FigmaImage
                    src={compareIcon}
                    alt=""
                    width={32}
                    height={32}
                    className="size-[calc(32*var(--r))] shrink-0"
                  />
                )}
                실험 결과 비교
              </button>
              <Link
                className={button}
                to={revisedDocumentRoute({ reviewId, experimentId, search })}
              >
                {version > 1 && (
                  <FigmaImage
                    src={uploadIcon}
                    alt=""
                    width={32}
                    height={32}
                    className="size-[calc(32*var(--r))] shrink-0"
                  />
                )}
                수정 문서 등록
              </Link>
              {revisionPath ? (
                <Link className={primary} to={revisionPath}>
                  {version > 1 && (
                    <FigmaImage
                      src={editIcon}
                      alt=""
                      width={32}
                      height={32}
                      className="size-[calc(32*var(--r))] shrink-0"
                    />
                  )}
                  수정 제안 보기
                </Link>
              ) : (
                <button type="button" className={primary} disabled title="오답 응답이 없어요.">
                  {version > 1 && (
                    <FigmaImage
                      src={editIcon}
                      alt=""
                      width={32}
                      height={32}
                      className="size-[calc(32*var(--r))] shrink-0"
                    />
                  )}
                  수정 제안 보기
                </button>
              )}
            </div>
          )}
        </div>
        {!invalid && (
          <nav
            aria-label="리포트 탭"
            className="mt-[calc(12*var(--r))] flex gap-[calc(4*var(--r))] overflow-x-auto border-b border-(--color-border) pb-[calc(4*var(--r))]"
          >
            {TABS.map(([key, label]) => (
              <Link
                key={label}
                to={paths.view(key)}
                aria-current={tab === key ? 'page' : undefined}
                data-tone="mist"
                className={`sona-clay report-tab relative grid min-h-[calc(45*var(--r))] auto-cols-max grid-flow-col items-center rounded-[calc(12*var(--r))] px-[calc(16*var(--r))] text-[length:calc(14*var(--r))] whitespace-nowrap ${tab === key ? 'font-semibold' : ''}`}
              >
                {key === 'personas' ? '전체 페르소나' : label}
                {key === 'personas' && report && (
                  <span className={`ml-[calc(4*var(--r))] font-normal tabular-nums ${muted}`}>
                    {report.personas.length}명
                  </span>
                )}
              </Link>
            ))}
          </nav>
        )}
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
          <QuestionsView report={report} openId={questionId} paths={paths} />
        ) : tab === 'segments' ? (
          <SegmentsView report={report} paths={paths} />
        ) : tab === 'personas' && reviewPersonaId != null ? (
          persona ? (
            <PersonaDetail
              report={report}
              persona={persona}
              paths={paths}
              backTo={withFilters(paths.view('personas'))}
            />
          ) : (
            <ReportNotice>이 실험에 참여한 페르소나를 찾을 수 없어요.</ReportNotice>
          )
        ) : tab === 'personas' ? (
          <PersonasView report={report} search={search} setSearch={setSearch} paths={paths} />
        ) : (
          <SummaryView report={report} paths={paths} />
        )}
        {comparisonOpen && report && (
          <ReportComparisonModal
            key={`${reviewId}:${experimentId}`}
            report={{
              ...report,
              versions: [{ reviewId, experimentId, roundNumber: report.roundNumber }],
            }}
            mock={mock}
            scenario={scenario}
            search={search}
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

/** 리포트 버전 선택: 같은 검수의 완료된 실험이 둘 이상일 때만 보인다 */
function VersionSelect({ versions, reviewId, experimentId, onSelect }) {
  const options = (versions ?? [])
    .filter((v) => String(v.reviewId) === String(reviewId) && v.status === 'COMPLETED')
    .sort((a, b) => a.roundNumber - b.roundNumber);
  if (options.length < 2) return null;
  return (
    <label className="flex items-center gap-[calc(6*var(--r))] text-[length:calc(14*var(--r))]">
      <span className="sr-only">리포트 버전</span>
      <select
        className="rounded-[calc(8*var(--r))] border border-(--color-border) bg-(--color-surface) px-[calc(10*var(--r))] py-[calc(5*var(--r))] font-semibold"
        value={String(experimentId)}
        onChange={(event) => onSelect(event.target.value)}
      >
        {options.map((v) => (
          <option key={v.experimentId} value={String(v.experimentId)}>
            V{v.roundNumber} {v.roundNumber === 1 ? '원본' : '수정'}
          </option>
        ))}
      </select>
    </label>
  );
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

/** 사이드바 분석 리포트: 리포트가 있는 검수(실험이 끝난 검수) 목록 */
function ReportList() {
  const reviews = useQuery({
    queryKey: ['report-entry', 'reviews'],
    queryFn: ({ signal }) => reviewHomeApi.list({ signal }),
    retry: false,
  });
  const rows = (reviews.data ?? []).filter(hasReport);
  return (
    <ReportEntryLayout>
      <p className="mt-2 text-(color:--color-sub-text)">
        실험이 끝난 검수의 분석 리포트를 확인하세요.
      </p>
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
        <ul className="mt-6 grid gap-3">
          {rows.map((review) => (
            <li
              key={review.reviewId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[calc(12*var(--review-pixel))] bg-(--color-surface) px-5 py-4"
            >
              <span className="grid min-w-0">
                <span className="truncate font-medium" title={review.filename ?? undefined}>
                  {review.filename ?? '파일명 없음'}
                </span>
                <span className="text-sm text-(color:--color-sub-text)">{reviewMeta(review)}</span>
              </span>
              <Link
                to={`/reviews/${encodeURIComponent(review.reviewId)}/report`}
                className="workflow-control workflow-press sona-action sona-clay px-4"
                data-tone="mist"
              >
                리포트 보기 <span aria-hidden="true">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ReportEntryLayout>
  );
}

function ReportEntryLayout({ children }) {
  return (
    <ReviewWorkspaceLayout
      homePath="/reviews"
      activeSection="report"
      scrollContent
      waveSrc={wave}
      sidebarFooter={<ReviewSidebarLogout />}
    >
      <div style={{ '--r': 'var(--review-pixel)' }}>
        <h1 className={title}>분석 리포트</h1>
        {children}
      </div>
    </ReviewWorkspaceLayout>
  );
}
