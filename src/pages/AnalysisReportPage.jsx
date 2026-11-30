import { useState } from 'react';
import ReportComparisonModal from '@/components/reports/ReportComparisonModal';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import wave from '@/assets/analysis-progress/wave.svg';
import personasIcon from '@/assets/analysis-report/personas.svg';
import correctDot from '@/assets/analysis-report/correct-dot.svg';
import incorrectDot from '@/assets/analysis-report/incorrect-dot.svg';
import undeterminedDot from '@/assets/analysis-report/undetermined-dot.svg';
import chevronIcon from '@/assets/review-home/chevron.svg';
import { useAnalysisReport } from '@/hooks/useAnalysisReport';
import { isReportId } from '@/api/analysisReport';
import {
  answerLabel,
  percentage,
  reportGrades,
  reportRoute,
  revisedDocumentRoute,
} from './analysisReportState';
import { reviewHomeRoute } from './reviewHomeState';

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
const gradeDots = { CORRECT: correctDot, INCORRECT: incorrectDot, UNDETERMINED: undeterminedDot };
const gradeTextColor = (result) =>
  result === 'UNDETERMINED'
    ? '#d97706'
    : reportGrades.find((grade) => grade.result === result)?.color;

const actionIconPaths = {
  revision:
    'M12 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6M10 14l1-4 7-7a2 2 0 0 1 3 3l-7 7-4 1Z',
  upload:
    'M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10m-7-7 7 7h-5a2 2 0 0 1-2-2V3m-1 14v-5m-3 3 3-3 3 3',
  compare: 'M4 19v-3m5 3v-6m6 6v-4m5 4V9M3 12l6-6 5 4 7-7',
};

function ReportActionCard({ icon, label, description, to, onClick, disabledReason }) {
  const Component = to ? Link : 'button';
  const enabled = Boolean(to || onClick);
  const props = to ? { to } : { type: 'button', onClick, disabled: !enabled };
  return (
    <Component
      {...props}
      title={disabledReason}
      className={`${panelBase} grid min-h-[calc(96*var(--r))] min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-[calc(12*var(--r))] p-[calc(16*var(--r))] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067ac] ${enabled ? 'cursor-pointer bg-white text-[#172b4d] transition-colors hover:border-[#b8d5e8] hover:bg-[#eaf5fc] motion-reduce:transition-none' : 'cursor-not-allowed bg-[#eef2f6] text-[#52647a]'}`}
    >
      <span className="min-w-0 self-start">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`mb-[calc(8*var(--r))] size-[calc(22*var(--r))] ${enabled ? 'text-[#0067ac]' : 'text-[#94a3b8]'}`}
        >
          <path d={actionIconPaths[icon]} />
        </svg>
        <span className="block text-[length:calc(15*var(--r))] leading-[calc(20*var(--r))] font-semibold break-keep">
          {label}
        </span>
        <span className="mt-[calc(4*var(--r))] block text-[length:calc(13*var(--r))] leading-[calc(18*var(--r))] break-keep text-[#64748b]">
          {description}
        </span>
      </span>
      <img
        src={chevronIcon}
        alt=""
        width={15}
        height={15}
        className="size-[calc(15*var(--r))] shrink-0"
      />
    </Component>
  );
}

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
    <div
      className={`grid grid-cols-3 ${bars ? 'gap-[calc(16*var(--r))]' : 'gap-[calc(12*var(--r))]'}`}
    >
      {reportGrades.map(({ key, result, label, color }) => (
        <div
          key={key}
          className={
            bars
              ? ''
              : 'grid min-w-0 content-between gap-[calc(10*var(--r))] rounded-[calc(10*var(--r))] bg-[#f7f9fc] p-[calc(12*var(--r))]'
          }
        >
          <div className="flex min-w-0 items-center justify-between gap-1">
            <p
              style={{ color: !bars && result === 'UNDETERMINED' ? '#172b4d' : color }}
              className={`text-[length:calc(15*var(--r))] leading-tight ${bars ? '' : 'font-medium break-keep'}`}
            >
              {label}
            </p>
            {!bars && (
              <img
                src={gradeDots[result]}
                alt=""
                width={8}
                height={8}
                className="size-[calc(8*var(--r))] shrink-0"
              />
            )}
          </div>
          <div
            className={`flex flex-wrap items-baseline leading-tight ${bars ? 'mt-[calc(4*var(--r))] gap-1' : 'justify-between gap-x-2 gap-y-1 tabular-nums'}`}
          >
            <strong
              style={{ color: !bars && result === 'UNDETERMINED' ? '#172b4d' : color }}
              className={`leading-tight font-semibold ${bars ? 'text-[length:calc(24*var(--r))]' : 'text-[length:calc(28*var(--r))]'}`}
            >
              {counts[key]}
              {bars ? '명 ·' : ''}
            </strong>
            <span
              className={
                bars
                  ? 'text-[length:calc(24*var(--r))] leading-tight font-semibold'
                  : 'text-[length:calc(14*var(--r))] font-medium'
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

const summaryMetricCard =
  'flex min-h-[calc(80*var(--r))] min-w-0 items-center justify-between gap-[calc(8*var(--r))] p-[calc(14*var(--r))]';
const summaryMetricLabel =
  'min-w-0 text-[length:calc(14*var(--r))] leading-tight break-keep text-[#64748b]';
const summaryMetricValue =
  'shrink-0 text-[length:calc(21*var(--r))] leading-tight font-semibold text-[#004c80] tabular-nums';
const summaryOperator =
  'hidden w-[calc(16*var(--r))] self-center text-center text-[length:calc(19*var(--r))] leading-none text-[#64748b] md:block';

function Summary({ report, model, path, revisionPath, search, onCompare }) {
  const { summary, riskRate, personas, expected } = model;
  const conditions = report.experimentConditions;
  return (
    <>
      <div className="mt-[calc(20*var(--r))] grid items-stretch gap-[calc(16*var(--r))] sm:grid-cols-[minmax(0,310fr)_minmax(0,654fr)]">
        <section className="flex flex-col justify-center gap-[calc(6*var(--r))] rounded-[calc(14*var(--r))] bg-[#004c80] p-[calc(18*var(--r))] text-white shadow-sm">
          <h2 className="text-[length:calc(17*var(--r))] leading-tight font-semibold text-[#eaf5fc]">
            오답·판단 불가 비율
          </h2>
          <p className="text-[length:calc(42*var(--r))] leading-none font-semibold tabular-nums">
            {riskRate}%
          </p>
          <p className="mt-[calc(4*var(--r))] text-[length:calc(13*var(--r))] leading-snug break-keep text-[#eaf5fc]">
            전체 응답 중 오답 또는 판단 불가로 채점된 비율
          </p>
        </section>
        <section className={`${panel} flex flex-col justify-center p-[calc(18*var(--r))]`}>
          <div className="mb-[calc(10*var(--r))] flex items-baseline justify-between gap-2">
            <h2 className="text-[length:calc(17*var(--r))] leading-tight font-semibold">
              응답 분포
            </h2>
            <p className={muted}>{summary.totalResponses}건 응답</p>
          </div>
          <Distribution counts={summary} />
          {summary.totalResponses > 0 && (
            <div
              aria-hidden="true"
              className="mt-[calc(12*var(--r))] flex h-[calc(7*var(--r))] overflow-hidden rounded-full"
            >
              {reportGrades.map(({ key, result, color }) => (
                <span
                  key={key}
                  style={{
                    flex: `${summary[key]} 1 0%`,
                    backgroundColor: result === 'UNDETERMINED' ? '#d97706' : color,
                  }}
                />
              ))}
            </div>
          )}
        </section>
      </div>
      <div className="mt-[calc(18*var(--r))] grid items-stretch gap-[calc(10*var(--r))] md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className={`${panel} ${summaryMetricCard}`}>
          <div className="grid min-w-0 gap-[calc(3*var(--r))]">
            <p className={summaryMetricLabel}>승인 문항</p>
            <strong className={summaryMetricValue}>{summary.questionCount}개</strong>
          </div>
          <Link className={`${summaryButton} shrink-0 whitespace-nowrap`} to={path('questions')}>
            검증 문항 목록 보기 ›
          </Link>
        </div>
        <span className={summaryOperator} aria-hidden="true">
          ×
        </span>
        <div className={`${panel} ${summaryMetricCard}`}>
          <img
            src={personasIcon}
            alt=""
            width={36}
            height={36}
            className="size-[calc(36*var(--r))] shrink-0"
          />
          <p className={`${summaryMetricLabel} flex-1`}>실험 대상 소비자</p>
          <strong className={summaryMetricValue}>{summary.personaCount}명</strong>
        </div>
        <span className={summaryOperator} aria-hidden="true">
          =
        </span>
        <div className={`${panelBase} ${summaryMetricCard} bg-[#eaf5fc]`}>
          <div className="grid min-w-0 gap-[calc(3*var(--r))]">
            <p className={summaryMetricLabel}>전체 응답</p>
            <strong className={summaryMetricValue}>{summary.totalResponses}개</strong>
          </div>
          <Link className={`${summaryButton} shrink-0 whitespace-nowrap`} to={path('responses')}>
            전체 응답표 보기 ›
          </Link>
        </div>
      </div>
      <p className="sr-only">
        승인 문항 {summary.questionCount}개 × 참여 페르소나 {summary.personaCount}명 = 전체 예상
        응답 {expected}개, 실제 응답 {summary.totalResponses}개
      </p>
      <section className={`${panel} mt-[calc(16*var(--r))] p-[calc(18*var(--r))]`}>
        <h2 className="mb-[calc(10*var(--r))] text-[length:calc(17*var(--r))] leading-tight font-semibold">
          페르소나 구성
        </h2>
        <div
          className="flex flex-wrap gap-[calc(7*var(--r))]"
          role="group"
          aria-label="참여 페르소나"
        >
          {personas.map((p) => (
            <span
              key={p.reviewPersonaId}
              className="max-w-full rounded-[calc(7*var(--r))] bg-[#eaf5fc] px-[calc(10*var(--r))] py-[calc(6*var(--r))] text-[length:calc(13*var(--r))] leading-tight wrap-anywhere"
            >
              {p.personaName}
              {p.characteristics && ` · ${p.characteristics}`}
            </span>
          ))}
        </div>
        <div className="mt-[calc(10*var(--r))] border-t border-[#e2e8f0] pt-[calc(10*var(--r))] text-[length:calc(13*var(--r))] leading-snug text-[#64748b]">
          {conditions ? (
            <p title={conditions.appliedTerms}>
              {conditions.misunderstandingThreshold != null &&
                `오해 기준선 ${conditions.misunderstandingThreshold}% · `}
              {conditions.decisionRule}
              {conditions.gradingPolicy && ` · ${conditions.gradingPolicy}`}
            </p>
          ) : (
            <p>실험 당시 오해 기준선과 판정 조건을 확인할 수 없어요.</p>
          )}
        </div>
      </section>
      <div className="mt-[calc(16*var(--r))] border-t border-[#e2e8f0] pt-[calc(12*var(--r))]">
        <p className="mb-[calc(14*var(--r))] text-[length:calc(13*var(--r))] leading-tight text-[#64748b]">
          선택한 소비자 조건을 바탕으로 생성한 AI 응답 예시예요. 실제 소비자 오해율과는 차이가
          있어요.
        </p>
        <div className="grid gap-[calc(16*var(--r))] sm:grid-cols-3">
          <ReportActionCard
            icon="revision"
            label="AI 수정 제안 보기"
            description="오해가 발생한 문항과 설명문 수정안 확인"
            to={revisionPath}
            disabledReason={
              !revisionPath && riskRate === 0 ? '오답 및 판단 불가 응답이 없어요.' : undefined
            }
          />
          <ReportActionCard
            icon="upload"
            label="수정 문서 등록"
            description="수정한 상품설명서 PDF 선택"
            to={revisedDocumentRoute({ ...report, search })}
          />
          <ReportActionCard
            icon="compare"
            label="실험 결과 비교하기"
            description="버전별 실험 결과 확인"
            onClick={onCompare}
          />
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
                {question.referenceAnswer != null
                  ? answerLabel(question.referenceAnswer)
                  : '저장된 기준답안을 확인할 수 없어요.'}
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
  const [comparisonScope, setComparisonScope] = useState(null);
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
  const homePath = reviewHomeRoute(mock, search);
  const version = report.data?.roundNumber;
  const comparisonKey = JSON.stringify([reviewId, experimentId, search.toString()]);
  const heading = isQuestion
    ? `Q${model?.questions?.findIndex((q) => String(q.questionId) === questionId) + 1 || '?'} 응답 분석`
    : view === 'questions'
      ? `${version ? `V${version} ` : ''}검증 문항 목록`
      : view === 'responses'
        ? '전체 응답표'
        : `${version ? `V${version} ` : ''}분석 리포트`;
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
      >
        <div className="text-[length:calc(15*var(--r))]" style={{ '--r': 'var(--review-pixel)' }}>
          <div className="flex flex-wrap items-center justify-between gap-x-[calc(20*var(--r))] gap-y-[calc(12*var(--r))]">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-[calc(20*var(--r))]">
                <h1 className={`${title} min-w-0`}>
                  {heading}
                  {!view && !isQuestion && report.data?.productName && (
                    <span className="mt-[calc(4*var(--r))] block text-[length:calc(17*var(--r))] leading-snug font-medium wrap-anywhere text-[#64748b]">
                      {report.data.productName}
                    </span>
                  )}
                </h1>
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
              <label className="relative shrink-0">
                <span className="sr-only">분석 리포트 버전</span>
                <select
                  className="block h-[calc(42*var(--r))] w-[calc(116*var(--r))] cursor-pointer appearance-none rounded-[calc(10*var(--r))] border border-[#e2e8f0] bg-white pr-[calc(36*var(--r))] pl-[calc(14*var(--r))] text-[length:calc(14*var(--r))] font-medium text-[#172b4d] hover:bg-[#f7f9fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067ac]"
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
                <img
                  src={chevronIcon}
                  alt=""
                  width={15}
                  height={15}
                  className="pointer-events-none absolute top-1/2 right-[calc(12*var(--r))] size-[calc(15*var(--r))] -translate-y-1/2 rotate-90"
                />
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
                    ? '이 실험에 저장된 문항을 불러올 수 없어요.'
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
              onCompare={() => setComparisonScope(comparisonKey)}
              report={report.data}
              model={model}
              path={path}
              search={search}
              revisionPath={
                (version > 1 && model.riskRate === 0) || (mock && scenario === 'many')
                  ? undefined
                  : `/reviews/${encodeURIComponent(reviewId)}/experiments/${encodeURIComponent(experimentId)}/revision?${revisionSearch}`
              }
            />
          )}
          {comparisonScope === comparisonKey && report.isSuccess && model?.valid && (
            <ReportComparisonModal
              key={`${reviewId}:${experimentId}`}
              report={report.data}
              mock={mock}
              scenario={scenario}
              search={search}
              styles={{ panel, muted, button, primary }}
              onClose={() => setComparisonScope(null)}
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
          ? '이 검수의 분석 리포트를 열 수 없어요.'
          : '검수 홈의 이전 검수 내역에서 분석 리포트를 선택해 주세요.'}
      </p>
    </ReviewWorkspaceLayout>
  );
}
