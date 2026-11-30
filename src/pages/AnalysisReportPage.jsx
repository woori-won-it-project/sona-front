import { useState } from 'react';
import ReportComparisonModal from '@/components/reports/ReportComparisonModal';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import wave from '@/assets/analysis-progress/wave.svg';
import personasIcon from '@/assets/analysis-report/personas.svg';
import correctDot from '@/assets/analysis-report/correct-dot.svg';
import incorrectDot from '@/assets/analysis-report/incorrect-dot.svg';
import undeterminedDot from '@/assets/analysis-report/undetermined-dot.svg';
import { useAnalysisReport } from '@/hooks/useAnalysisReport';
import { isReportId } from '@/api/analysisReport';
import { answerLabel, percentage, reportGrades, reportRoute } from './analysisReportState';

const panelBase =
  'rounded-[calc(14*var(--r))] border border-[#e2e8f0] shadow-[0_2px_8px_#172b4d14]';
const panel = `${panelBase} bg-white`;
const title = 'text-[length:calc(32*var(--r))] leading-tight font-semibold break-words';
const muted = 'text-[#64748b]';
const buttonBase =
  'inline-flex min-h-[calc(38*var(--r))] items-center justify-center gap-2 rounded-[calc(6*var(--r))] border font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067ac] disabled:cursor-not-allowed disabled:opacity-50';
const button = `${buttonBase} border-[#e2e8f0] bg-white px-[calc(20*var(--r))] text-[length:calc(14*var(--r))] text-[#64748b] hover:bg-[#eaf5fc]`;
const primary = `${buttonBase} border-[#0067ac] bg-[#0067ac] px-[calc(20*var(--r))] text-[length:calc(14*var(--r))] text-white hover:bg-[#004c80]`;
const summaryButton = `${buttonBase} border-[#e2e8f0] bg-white px-[calc(12*var(--r))] text-[length:calc(13*var(--r))] text-[#0067ac] hover:bg-[#eaf5fc]`;
const missing = '실험 당시 데이터 조회 연동 필요';
const gradeDots = { CORRECT: correctDot, INCORRECT: incorrectDot, UNDETERMINED: undeterminedDot };
const gradeTextColor = (result) =>
  result === 'UNDETERMINED'
    ? '#d97706'
    : reportGrades.find((grade) => grade.result === result)?.color;

function ReportNotice({ children, retry, pending }) {
  return (
    <div className={`${panel} mt-[calc(28*var(--r))] p-[calc(24*var(--r))]`}>
      <p role={retry ? 'alert' : 'status'}>{children}</p>
      {retry && (
        <button type="button" className={`${button} mt-4`} disabled={pending} onClick={retry}>
          다시 시도
        </button>
      )}
    </div>
  );
}

function Grade({ response }) {
  const grade = reportGrades.find((item) => item.result === response?.gradingResult);
  return (
    <span className="font-semibold" style={{ color: gradeTextColor(response?.gradingResult) }}>
      {grade?.label ?? '채점 미완료'}
    </span>
  );
}

function Distribution({ counts, bars = false }) {
  const total = counts.totalResponses ?? counts.totalCount;
  return (
    <div className="grid grid-cols-3 gap-[calc(16*var(--r))]">
      {reportGrades.map(({ key, result, label, color }) => (
        <div
          key={key}
          className={
            bars
              ? ''
              : 'min-h-[calc(96*var(--r))] rounded-[calc(12*var(--r))] bg-[#f7f9fc] px-[calc(16*var(--r))] py-[calc(10*var(--r))]'
          }
        >
          <div className="flex items-center justify-between">
            <p
              style={{ color: !bars && result === 'UNDETERMINED' ? '#172b4d' : color }}
              className="text-[length:calc(15*var(--r))] leading-tight"
            >
              {label}
            </p>
            {!bars && (
              <img
                src={gradeDots[result]}
                alt=""
                width={8}
                height={8}
                className="size-[calc(8*var(--r))]"
              />
            )}
          </div>
          <div
            className={`flex flex-wrap items-baseline leading-tight ${bars ? 'mt-[calc(4*var(--r))] gap-1' : 'mt-[calc(8*var(--r))] justify-between gap-2'}`}
          >
            <strong
              style={{ color: !bars && result === 'UNDETERMINED' ? '#172b4d' : color }}
              className={`leading-tight font-semibold ${bars ? 'text-[length:calc(24*var(--r))]' : 'text-[length:calc(34*var(--r))]'}`}
            >
              {counts[key]}
              {bars ? '명 ·' : ''}
            </strong>
            <span
              className={
                bars
                  ? 'text-[length:calc(24*var(--r))] leading-tight font-semibold'
                  : 'text-[length:calc(16*var(--r))]'
              }
              style={bars ? { color } : undefined}
            >
              {percentage(counts[key], total)}%
            </span>
          </div>
          {bars && (
            <div
              className="mt-[calc(6*var(--r))] h-[calc(5*var(--r))] rounded-full bg-[#e2e8f0]"
              role="meter"
              aria-label={label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percentage(counts[key], total)}
            >
              <div
                className="h-full rounded-full"
                style={{ backgroundColor: color, width: `${percentage(counts[key], total)}%` }}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Summary({ report, model, path, revisionPath, onCompare }) {
  const { summary, riskRate, personas, expected } = model;
  const conditions = report.experimentConditions;
  return (
    <>
      <div className="mt-[calc(37*var(--r))] grid gap-[calc(16*var(--r))] sm:grid-cols-[minmax(0,310fr)_minmax(0,654fr)]">
        <section className="flex min-h-[calc(164*var(--r))] flex-col rounded-[calc(16*var(--r))] bg-[#004c80] px-[calc(26*var(--r))] py-[calc(18*var(--r))] text-white shadow-sm">
          <h2 className="text-[length:calc(16*var(--r))] text-[#eaf5fc]">오답·판단 불가 비율</h2>
          <p className="text-[length:calc(48*var(--r))] leading-tight font-semibold">{riskRate}%</p>
          <p className="mt-auto pt-[calc(12*var(--r))] text-[length:calc(14*var(--r))] text-[#eaf5fc]">
            전체 응답 중 오답 또는 판단 불가로 채점된 비율
          </p>
        </section>
        <section className={`${panel} px-[calc(25*var(--r))] py-[calc(14*var(--r))]`}>
          <div className="mb-[calc(12*var(--r))] flex justify-between">
            <h2 className="text-[length:calc(19*var(--r))] font-medium">응답 분포</h2>
            <p className={muted}>{summary.totalResponses}건 응답</p>
          </div>
          <Distribution counts={summary} />
        </section>
      </div>
      <div className="mt-[calc(18*var(--r))] grid items-stretch gap-[calc(10*var(--r))] md:grid-cols-[1fr_auto_1fr_auto_1fr]">
        <div
          className={`${panel} flex min-h-[calc(83*var(--r))] flex-wrap items-center justify-between gap-2 p-[calc(16*var(--r))]`}
        >
          <div>
            <p className={muted}>승인 문항</p>
            <strong className="text-[length:calc(22*var(--r))] leading-tight font-medium text-[#004c80]">
              {summary.questionCount}개
            </strong>
          </div>
          <Link className={summaryButton} to={path('questions')}>
            검증 문항 목록 보기 ›
          </Link>
        </div>
        <span
          className="hidden self-center text-[length:calc(19*var(--r))] text-[#64748b] md:block"
          aria-hidden="true"
        >
          ×
        </span>
        <div
          className={`${panel} flex items-center gap-[calc(10*var(--r))] px-[calc(24*var(--r))] py-[calc(20*var(--r))]`}
        >
          <img
            src={personasIcon}
            alt=""
            width={36}
            height={36}
            className="size-[calc(36*var(--r))] shrink-0"
          />
          <p className={`${muted} min-w-0 flex-1`}>실험 대상 소비자</p>
          <strong className="shrink-0 text-[length:calc(19*var(--r))] font-medium text-[#004c80]">
            {summary.personaCount}명 선택
          </strong>
        </div>
        <span
          className="hidden self-center text-[length:calc(19*var(--r))] text-[#64748b] md:block"
          aria-hidden="true"
        >
          =
        </span>
        <div
          className={`${panelBase} flex min-h-[calc(83*var(--r))] flex-wrap items-center justify-between gap-2 bg-[#eaf5fc] p-[calc(16*var(--r))]`}
        >
          <div>
            <p className={muted}>전체 응답</p>
            <strong className="text-[length:calc(22*var(--r))] leading-tight font-medium text-[#004c80]">
              {summary.totalResponses}개
            </strong>
          </div>
          <Link className={summaryButton} to={path('responses')}>
            전체 응답표 보기 ›
          </Link>
        </div>
      </div>
      <p className="sr-only">
        승인 문항 {summary.questionCount}개 × 참여 페르소나 {summary.personaCount}명 = 전체 예상
        응답 {expected}개, 실제 응답 {summary.totalResponses}개
      </p>
      <section
        className={`${panel} mt-[calc(16*var(--r))] px-[calc(24*var(--r))] pt-[calc(16*var(--r))] pb-[calc(10*var(--r))]`}
      >
        <h2 className="mb-[calc(10*var(--r))] text-[length:calc(16*var(--r))] leading-tight">
          실험 대상 소비자
        </h2>
        <div
          className="flex max-h-[calc(96*var(--r))] flex-wrap gap-[calc(7*var(--r))] overflow-y-auto"
          tabIndex={0}
          aria-label="참여 페르소나"
        >
          {personas.map((p) => (
            <span
              key={p.reviewPersonaId}
              className="rounded-[calc(7*var(--r))] bg-[#eaf5fc] px-[calc(12*var(--r))] py-[calc(8*var(--r))] text-[length:calc(11*var(--r))] leading-tight"
            >
              {p.personaName}
              {p.characteristics && ` · ${p.characteristics}`}
            </span>
          ))}
        </div>
        <div className="mt-[calc(10*var(--r))] border-t border-[#e2e8f0] pt-[calc(10*var(--r))] text-[length:calc(13*var(--r))] leading-tight text-[#64748b]">
          {conditions ? (
            <p>
              {conditions.misunderstandingThreshold != null &&
                `오해 기준선 ${conditions.misunderstandingThreshold}% · `}
              {conditions.decisionRule}
              {conditions.gradingPolicy && ` · ${conditions.gradingPolicy}`}
              {conditions.appliedTerms && ` · 적용 약관: ${conditions.appliedTerms}`}
            </p>
          ) : (
            <p>{missing} · 오해 기준선 및 판정 조건</p>
          )}
        </div>
      </section>
      <div className="mt-[calc(14*var(--r))] border-t border-[#e2e8f0] pt-[calc(14*var(--r))]">
        <p className="mb-[calc(14*var(--r))] text-[length:calc(13*var(--r))] leading-tight text-[#64748b]">
          선택한 소비자 조건을 바탕으로 생성한 AI 응답 예시예요. 실제 소비자 오해율과는 차이가
          있어요.
        </p>
        <div className="grid gap-[calc(16*var(--r))] sm:grid-cols-3">
          {revisionPath ? (
            <Link
              to={revisionPath}
              className={`${panel} flex min-h-[calc(80*var(--r))] items-center justify-between gap-2 p-[calc(16*var(--r))] hover:bg-[#eaf5fc]`}
            >
              <span>
                <strong className="font-semibold">AI 수정 제안 보기</strong>
                <span className="mt-1 block text-[length:calc(13*var(--r))] text-[#64748b]">
                  오해가 발생한 문항과 설명문 수정안 확인
                </span>
              </span>
              <span aria-hidden="true">›</span>
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className={`${panel} cursor-not-allowed p-[calc(16*var(--r))] text-left opacity-65`}
            >
              <strong>AI 수정 제안 보기</strong>
              <span className="mt-1 block text-[length:calc(13*var(--r))] text-[#64748b]">
                {model.riskRate === 0
                  ? '오답 및 판단 불가 응답이 없어요.'
                  : '후속 화면의 실험 스냅샷 연동 필요'}
              </span>
            </button>
          )}
          <Link
            to={path().replace('/report', '/upload')}
            className={`${panel} flex min-h-[calc(80*var(--r))] items-center justify-between gap-2 p-[calc(16*var(--r))] hover:bg-[#eaf5fc]`}
          >
            <span>
              <strong className="font-semibold">수정 문서 등록</strong>
              <span className="mt-1 block text-[length:calc(13*var(--r))] text-[#64748b]">
                수정한 상품설명서 PDF 등록
              </span>
            </span>
            <span aria-hidden="true">›</span>
          </Link>
          {[['실험 결과 비교하기', '이전 완료 버전과 결과 비교']].map(([label, description]) => (
            <button
              key={label}
              type="button"
              onClick={onCompare}
              className={`${panel} flex min-h-[calc(80*var(--r))] items-center justify-between gap-2 p-[calc(16*var(--r))] text-left hover:bg-[#eaf5fc]`}
            >
              <span>
                <strong className="font-semibold">{label}</strong>
                <span className="mt-1 block text-[length:calc(13*var(--r))] text-[#64748b]">
                  {description}
                </span>
              </span>
              <span aria-hidden="true">›</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

function Questions({ model, questionPath }) {
  return (
    <div
      className="mt-[calc(28*var(--r))] max-h-[calc(450*var(--r))] space-y-[calc(12*var(--r))] overflow-y-auto pr-[calc(2*var(--r))]"
      tabIndex={0}
      aria-label="검증 문항 목록"
    >
      {model.questions.map((q, index) => (
        <article
          key={q.questionId}
          className={`${panel} flex min-h-[calc(86*var(--r))] items-center gap-[calc(18*var(--r))] p-[calc(24*var(--r))]`}
        >
          <span className="shrink-0 rounded-[calc(12*var(--r))] bg-[#eaf5fc] p-[calc(10*var(--r))] text-[#0067ac]">
            Q{index + 1}
          </span>
          <h2 className="min-w-0 flex-1 text-[length:calc(17*var(--r))] font-medium break-words text-[#004c80]">
            {q.questionText}
          </h2>
          <Link
            to={questionPath(q.questionId, 'questions')}
            className={`${primary} shrink-0`}
            aria-label={`Q${index + 1} 응답 분석`}
          >
            응답 분석 ›
          </Link>
        </article>
      ))}
    </div>
  );
}

function Responses({ model, questionPath }) {
  return (
    <section className={`${panel} mt-[calc(28*var(--r))] p-[calc(24*var(--r))]`}>
      <h2 className="mb-[calc(16*var(--r))] text-[length:calc(20*var(--r))] font-semibold">
        페르소나별 응답 · {model.personas.length}명 × {model.questions.length}문항
      </h2>
      <div
        className="max-h-[calc(420*var(--r))] overflow-auto overscroll-contain"
        tabIndex={0}
        aria-label="전체 응답표 스크롤"
      >
        <table
          className="w-full table-fixed border-collapse text-left"
          style={{
            minWidth: `calc(${Math.max(930, 200 + model.questions.length * 240)}*var(--r))`,
          }}
        >
          <thead className="sticky top-0 z-10 bg-[#f7f9fc] text-[length:calc(14*var(--r))] font-medium text-[#64748b]">
            <tr>
              <th scope="col" className="w-[calc(200*var(--r))] p-[calc(16*var(--r))]">
                페르소나
              </th>
              {model.questions.map((q, index) => (
                <th
                  scope="col"
                  key={q.questionId}
                  className="p-[calc(16*var(--r))] align-top font-medium text-[#004c80]"
                >
                  <Link
                    to={questionPath(q.questionId, 'responses')}
                    className="block hover:underline"
                  >
                    <span className="block">Q{index + 1}</span>
                    {q.questionText}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {model.personas.map((p) => (
              <tr key={p.reviewPersonaId} className="border-b border-[#e2e8f0]">
                <th scope="row" className="p-[calc(16*var(--r))] font-semibold break-words">
                  {p.personaName}
                  <span className="mt-1 block text-[length:calc(13*var(--r))] font-normal text-[#64748b]">
                    {p.characteristics}
                  </span>
                </th>
                {model.questions.map((q) => {
                  const r = p.responses.find((r) => String(r.questionId) === String(q.questionId));
                  return (
                    <td key={q.questionId} className="p-[calc(16*var(--r))] break-words">
                      <Link
                        to={questionPath(q.questionId, 'responses')}
                        className="block py-[calc(6*var(--r))] hover:underline"
                        style={{ color: gradeTextColor(r.gradingResult) }}
                        aria-label={`${p.personaName}의 문항 ${q.questionId} 응답 분석`}
                      >
                        {answerLabel(r.selectedAnswer)} · <Grade response={r} />
                      </Link>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function QuestionAnalysis({ question, stats, analysis }) {
  return (
    <>
      <h2 className="mt-[calc(14*var(--r))] text-[length:calc(21*var(--r))] leading-tight font-semibold break-words">
        {question.questionText}
      </h2>
      {analysis.isPending ? (
        <ReportNotice>문항별 응답 분석을 불러오고 있어요.</ReportNotice>
      ) : analysis.isError ? (
        <ReportNotice
          retry={() => analysis.refetch({ cancelRefetch: false })}
          pending={analysis.isFetching}
        >
          {analysis.error?.code === 'REPORT_DATA_MISMATCH'
            ? '문항별 분석과 전체 응답표의 데이터가 일치하지 않아요.'
            : '분석 리포트를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'}
        </ReportNotice>
      ) : (
        <>
          <section
            className={`${panel} mt-[calc(18*var(--r))] px-[calc(21*var(--r))] py-[calc(14*var(--r))]`}
          >
            <h3 className="mb-[calc(6*var(--r))] text-[length:calc(17*var(--r))] leading-tight text-[#004c80]">
              이 문항의 채점 결과 · {stats.totalCount}명 응답
            </h3>
            <Distribution counts={stats} bars />
          </section>
          <section className={`${panel} mt-[calc(14*var(--r))] overflow-hidden`}>
            <div className="flex flex-wrap items-baseline gap-[calc(24*var(--r))] px-[calc(24*var(--r))] py-[calc(14*var(--r))] text-[#004c80]">
              <h3 className="text-[length:calc(20*var(--r))] leading-tight font-semibold">
                페르소나 응답 비교
              </h3>
              <p className="min-w-0 flex-1 break-words">
                <strong className="mr-[calc(16*var(--r))] font-semibold">최종 승인 기준답안</strong>
                {question.referenceAnswer != null ? answerLabel(question.referenceAnswer) : missing}
              </p>
            </div>
            <div
              className="max-h-[calc(320*var(--r))] overflow-auto overscroll-contain pb-[calc(20*var(--r))]"
              tabIndex={0}
              aria-label="페르소나 응답 비교 스크롤"
            >
              <table className="w-full min-w-[calc(930*var(--r))] table-fixed text-left">
                <thead className="sticky top-0 bg-[#f7f9fc] text-[length:calc(14*var(--r))] text-[#64748b]">
                  <tr>
                    {[
                      ['페르소나', '17.14%'],
                      ['실제 답변', '11.53%'],
                      ['채점 결과', '13.27%'],
                      ['이렇게 채점한 이유', '58.06%'],
                    ].map(([label, width]) => (
                      <th
                        scope="col"
                        key={label}
                        style={{ width }}
                        className="px-[calc(24*var(--r))] py-[calc(14*var(--r))] font-medium"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {stats.responses.map((r) => (
                    <tr key={r.reviewPersonaId} className="border-b border-[#e2e8f0]">
                      <th
                        scope="row"
                        className="px-[calc(24*var(--r))] py-[calc(20*var(--r))] text-[length:calc(14*var(--r))] font-semibold break-words"
                      >
                        {r.personaName}
                        <span className="block font-normal text-[#64748b]">
                          {r.characteristics}
                        </span>
                      </th>
                      <td className="px-[calc(24*var(--r))] py-[calc(16*var(--r))] font-semibold break-words text-[#004c80]">
                        {answerLabel(r.selectedAnswer)}
                      </td>
                      <td className="p-[calc(16*var(--r))]">
                        <span className="inline-block rounded-[calc(6*var(--r))] bg-[#f7f9fc] px-[calc(12*var(--r))] py-[calc(8*var(--r))]">
                          <Grade response={r} />
                        </span>
                      </td>
                      <td className="px-[calc(24*var(--r))] py-[calc(16*var(--r))] leading-relaxed break-words whitespace-pre-wrap text-[#64748b]">
                        {r.gradingReason ?? '채점 근거가 제공되지 않았어요.'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}

export default function AnalysisReportPage() {
  const navigate = useNavigate();
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const { reviewId, experimentId, questionId, view } = useParams();
  const [search] = useSearchParams();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const scenario = mock ? search.get('scenario') : null;
  const query = useAnalysisReport({
    reviewId,
    experimentId,
    questionId,
    mock,
    scenario,
    personaSource: mock && search.get('personaSource') === '1',
    personaScenario: mock ? search.get('personaScenario') : null,
  });
  const { report, responses, model, selected, analysis } = query;
  const path = (view = '') => reportRoute({ reviewId, experimentId, view, search });
  const questionPath = (id, from) => {
    const params = new URLSearchParams(search);
    params.set('from', from);
    return reportRoute({ reviewId, experimentId, questionId: id, search: params });
  };
  const isQuestion = questionId != null;
  const invalid =
    !isReportId(reviewId) ||
    !isReportId(experimentId) ||
    (view && !['questions', 'responses'].includes(view)) ||
    (isQuestion && !isReportId(questionId));
  const homePath = '/reviews' + (mock ? '?mock=1' : '');
  const version = report.data?.roundNumber;
  const heading = isQuestion
    ? `Q${model?.questions?.findIndex((q) => String(q.questionId) === questionId) + 1 || '?'} 응답 분석`
    : view === 'questions'
      ? `${version ? `V${version} ` : ''}검증 문항 목록`
      : view === 'responses'
        ? `${version ? `V${version} ` : ''}전체 응답표`
        : `${version ? `V${version} ` : ''}분석 리포트${report.data?.productName ? ` | ${report.data.productName}` : ''}`;
  const error = report.error ?? responses.error;
  const revisionSearch = new URLSearchParams(search);
  revisionSearch.set('from', version > 1 ? '12' : '08');
  return (
    <div
      className={isQuestion || view === 'responses' ? '[&_.review-workspace]:bg-white' : undefined}
    >
      <ReviewWorkspaceLayout
        homePath={homePath}
        reportPath={!invalid ? path() : undefined}
        activeSection="report"
        waveSrc={wave}
        headerStart={
          <Link
            className="mr-auto self-center text-sm text-[#64748b]"
            to={isQuestion ? path('responses') : view ? path() : homePath}
          >
            ‹ 이전 단계 :{' '}
            {isQuestion
              ? '전체 응답표'
              : view
                ? version > 1
                  ? '재실험 분석 리포트'
                  : '분석 리포트'
                : '검수 홈'}
          </Link>
        }
      >
        <div className="text-[length:calc(15*var(--r))]" style={{ '--r': 'var(--review-pixel)' }}>
          {mock && (
            <p className="mb-2 text-xs text-[#64748b]" role="status">
              개발용 Mock 데이터
            </p>
          )}
          <div className="flex flex-wrap items-start justify-between gap-[calc(20*var(--r))]">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-[calc(20*var(--r))]">
                <h1 className={title}>{heading}</h1>
                {view === 'questions' && model?.valid && model.revisionRequired && (
                  <span className="rounded border border-red-200 bg-red-50 px-2 py-1 text-[length:calc(13*var(--r))] text-red-700">
                    상품설명서 수정 필요
                  </span>
                )}
              </div>
              {view && (
                <p className="mt-[calc(12*var(--r))] text-[length:calc(16*var(--r))] text-[#64748b]">
                  {view === 'questions'
                    ? '문항을 선택해 페르소나별 답변과 채점 근거를 확인하세요.'
                    : `V${version ?? '—'} · 실험 당시 참여 페르소나별 실제 응답과 채점 결과`}
                </p>
              )}
            </div>
            {report.isSuccess && model?.valid && !isQuestion && !view && (
              <label className="shrink-0">
                <span className="sr-only">분석 리포트 버전</span>
                <select
                  className={`${button} w-[calc(150*var(--r))]`}
                  disabled={report.data.versions.length < 2}
                  value={experimentId}
                  onChange={(event) =>
                    navigate(reportRoute({ reviewId, experimentId: event.target.value, search }))
                  }
                >
                  {report.data.versions.map((v) => (
                    <option key={v.experimentId} value={v.experimentId}>
                      V{v.roundNumber}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {invalid ? (
            <ReportNotice>올바른 문서, 실험 또는 문항 주소가 아니에요.</ReportNotice>
          ) : report.isPending || (report.isSuccess && responses.isPending) ? (
            <ReportNotice>분석 리포트를 불러오고 있어요.</ReportNotice>
          ) : error ? (
            <ReportNotice retry={query.retry} pending={report.isFetching || responses.isFetching}>
              {error.code === 'EXPERIMENT_NOT_COMPLETED'
                ? '아직 실험과 채점이 완료되지 않았어요.'
                : ['EXPERIMENT_NOT_FOUND', 'REPORT_CONTEXT_MISMATCH'].includes(error.code)
                  ? '해당 검수에 속한 분석 리포트를 찾을 수 없어요.'
                  : error.code === 'REPORT_SNAPSHOT_UNAVAILABLE'
                    ? '실험 당시 저장된 목업 문항을 복원할 수 없어요. 현재 편집 데이터로 대체하지 않았어요.'
                    : '분석 리포트를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'}
            </ReportNotice>
          ) : !model?.valid ? (
            <ReportNotice retry={query.retry} pending={report.isFetching || responses.isFetching}>
              리포트 데이터가 일치하지 않아 최종 결과를 표시할 수 없어요.
              <span className="mt-2 block text-[#64748b]">{model?.issues.join(' ')}</span>
            </ReportNotice>
          ) : model.empty ? (
            <ReportNotice>저장된 실험 응답이 없어요.</ReportNotice>
          ) : isQuestion ? (
            selected ? (
              <QuestionAnalysis
                question={selected}
                stats={model.byQuestion.get(String(questionId))}
                analysis={analysis}
              />
            ) : (
              <ReportNotice>이 실험에 포함된 검증 문항을 찾을 수 없어요.</ReportNotice>
            )
          ) : view === 'questions' ? (
            <Questions model={model} questionPath={questionPath} />
          ) : view === 'responses' ? (
            <Responses model={model} questionPath={questionPath} />
          ) : (
            <Summary
              onCompare={() => setComparisonOpen(true)}
              report={report.data}
              model={model}
              path={path}
              revisionPath={
                model.riskRate === 0 ||
                (mock && (scenario === 'many' || search.get('personaSource') === '1'))
                  ? undefined
                  : `/reviews/${encodeURIComponent(reviewId)}/experiments/${encodeURIComponent(experimentId)}/revision?${revisionSearch}`
              }
            />
          )}
          {comparisonOpen && report.isSuccess && model?.valid && (
            <ReportComparisonModal
              key={`${reviewId}:${experimentId}`}
              report={report.data}
              mock={mock}
              scenario={scenario}
              onClose={() => setComparisonOpen(false)}
            />
          )}
          {(view || isQuestion) && (
            <div className="mt-[calc(24*var(--r))] flex flex-wrap gap-3">
              <Link to={path(isQuestion ? 'questions' : '')} className={button}>
                ← {isQuestion ? '검증 문항 목록으로' : '분석 리포트로'}
              </Link>
              {isQuestion && search.get('from') === 'responses' && (
                <Link className={button} to={path('responses')}>
                  ← 전체 응답표로
                </Link>
              )}
            </div>
          )}
        </div>
      </ReviewWorkspaceLayout>
    </div>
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
  return (
    <ReviewWorkspaceLayout homePath="/reviews" activeSection="report">
      <h1 className={title} style={{ '--r': 'var(--review-pixel)' }}>
        분석 리포트
      </h1>
      <p className="mt-6 text-[#64748b]" role="status">
        {reviewId
          ? '검수에 연결된 완료 실험 식별값 조회 연동이 필요해요.'
          : '검수 홈의 이전 검수 내역에서 분석 리포트를 선택해 주세요.'}
      </p>
    </ReviewWorkspaceLayout>
  );
}
