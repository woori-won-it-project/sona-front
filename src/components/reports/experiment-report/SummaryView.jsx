import FigmaImage from '@/components/FigmaImage';
import { Link } from 'react-router';
import { useState } from 'react';
import approvedIcon from '@/assets/figma-icons/rerun-checklist.png';
import responsesIcon from '@/assets/figma-icons/rerun-responses.png';
import personasIcon from '@/assets/figma-icons/rerun-personas.png';
import {
  LEVELS,
  ageLabel,
  literacyLabel,
  topProblems,
  weakestCells,
  wrongTotal,
} from '@/pages/experimentReportState';
import { Bar, Pill, ResultLegend, ResultStack } from './ui';
import { cardTitle, muted, panel, resultLabel } from './styles';

const percentFormat = new Intl.NumberFormat('ko-KR', {
  style: 'percent',
  maximumFractionDigits: 1,
});

function directionParticle(text) {
  const last = text.at(-1);
  const syllable = last.charCodeAt(0) - 0xac00;
  const final = syllable >= 0 && syllable < 11172 ? syllable % 28 : 0;
  return (final && final !== 8) || /[036]/.test(last) ? '으로' : '로';
}

function QuestionSummary({ question }) {
  const wrong = wrongTotal(question);
  const total = question.correctCount + wrong;
  const answer = String(question.correctAnswer ?? '').trim();
  const misconception = question.options
    ?.filter((option) => option.critical && option.count > 0)
    .sort((a, b) => b.count - a.count)[0];
  const misconceptionText = String(misconception?.text ?? '').trim();
  const hasCounts = [
    question.correctCount,
    question.wrongCount,
    question.criticalCount,
    question.undeterminedCount,
  ].every(Number.isInteger);

  if (!hasCounts && !answer && !misconceptionText) return null;

  return (
    <span className="text-[length:calc(13.5*var(--r)*var(--sona-font-scale))] leading-relaxed wrap-anywhere">
      {hasCounts && (
        <>
          <b className="tabular-nums">
            {total}명 중 {wrong}명
          </b>
          이 틀림
        </>
      )}
      {answer && (
        <>
          {hasCounts && ' · '}정답 {answer}
        </>
      )}
      {misconceptionText && (
        <>
          {(hasCounts || answer) && ' · '}
          <b className="text-(color:--report-result-critical-text)">
            {misconception.count}명이 {misconceptionText}
            {directionParticle(misconceptionText)} 이해
          </b>
        </>
      )}
    </span>
  );
}

/** 요약: 담당자가 첫 화면에서 '이 설명서의 문제'를 한 번에 보도록 한 화면에 담는다 */
export default function SummaryView({ report, paths }) {
  const { summary, questions, personas } = report;
  const [sort, setSort] = useState('critical');
  const top = topProblems(questions, summary.personaCount, 3, sort);
  const questionNumberWidth = Math.max(1, ...top.map((q) => String(q.number).length)) + 2;
  const rankingTitle = `가장 높은 ${resultLabel[sort]}률 TOP3`;
  const weak = weakestCells(personas);
  return (
    <div className="report-summary mt-[calc(14*var(--r)+var(--workspace-room))] grid gap-x-[calc(12*var(--r))] gap-y-[calc(12*var(--r)+var(--workspace-room)/2)] lg:grid-cols-[minmax(0,58fr)_minmax(0,42fr)]">
      <div className="grid gap-[calc(12*var(--r))] sm:grid-cols-3 lg:col-span-2">
        {[
          ['승인 문항', questions.length, '개', approvedIcon, 'questions'],
          [
            '전체 응답',
            questions.reduce(
              (total, question) => total + question.correctCount + wrongTotal(question),
              0,
            ),
            '개',
            responsesIcon,
            'personas',
          ],
          ['참여 페르소나', summary.personaCount, '명', personasIcon, 'personas'],
        ].map(([label, count, unit, icon, view]) => (
          <Link
            key={label}
            to={paths.view(view)}
            className={`${panel} flex min-w-0 items-center justify-between gap-[calc(12*var(--r))] px-[calc(18*var(--r))] py-[calc(12*var(--r)+var(--workspace-room))] hover:bg-(--color-selected) focus-visible:outline-2 focus-visible:outline-(--color-primary)`}
          >
            <span className="flex min-w-0 items-center gap-[calc(8*var(--r))]">
              <FigmaImage
                src={icon}
                alt=""
                width={40}
                height={40}
                className="size-[calc(40*var(--r))] shrink-0 object-contain"
              />
              <span className="text-[length:calc(14*var(--r)*var(--sona-font-scale))] font-medium wrap-anywhere break-keep">
                {label}
              </span>
            </span>
            <strong className="max-w-[55%] min-w-0 text-right text-[length:calc(24*var(--r)*var(--sona-font-scale))] leading-tight wrap-anywhere tabular-nums">
              {count}
              <small className="ml-1 text-[length:calc(14*var(--r)*var(--sona-font-scale))] font-normal">
                {unit}
              </small>
            </strong>
          </Link>
        ))}
      </div>
      <section
        aria-label="핵심 지표"
        className="report-panel report-metric grid content-center gap-[calc(10*var(--r))] rounded-[calc(22*var(--r))] bg-(--color-selected) px-[calc(22*var(--r))] pt-[calc(16*var(--r))] pb-[calc(12*var(--r))] lg:min-h-[calc(172*var(--r)+6*var(--workspace-room))]"
      >
        <h2 className="text-[length:calc(20*var(--r)*var(--sona-font-scale))] font-semibold">
          핵심 지표
        </h2>
        <div className="grid gap-[calc(12*var(--r))] sm:grid-cols-2">
          {[
            [
              summary.overconfidentPersonaCount,
              `/ ${summary.personaCount}명`,
              '보장을 과대 이해한 고객',
            ],
            [summary.averageScore, '점', '평균 이해도 (100점 만점)'],
          ].map(([value, unit, label]) => (
            <div
              key={label}
              className="report-metric-value grid min-w-0 content-start gap-[calc(6*var(--r))]"
            >
              <strong className="flex flex-wrap items-baseline gap-x-[calc(4*var(--r))] text-[length:calc(40*var(--r)*var(--sona-font-scale))] leading-tight font-bold tabular-nums">
                {value}
                <small className="text-[length:calc(17*var(--r)*var(--sona-font-scale))] font-medium whitespace-nowrap text-(color:--color-link)">
                  {unit}
                </small>
              </strong>
              <span className="text-[length:calc(15*var(--r)*var(--sona-font-scale))] wrap-anywhere break-keep text-(color:--color-body)">
                {label}
              </span>
            </div>
          ))}
        </div>
      </section>
      <section
        aria-label="가장 오해가 많은 고객"
        className={`${panel} report-weakest grid min-w-0 grid-cols-[minmax(0,max-content)_minmax(calc(48*var(--r)),1fr)_max-content] content-start gap-x-[calc(8*var(--r))] gap-y-[calc(8*var(--r)+var(--workspace-room)/2)] px-[calc(18*var(--r))] py-[calc(14*var(--r)+var(--workspace-room))] text-[length:calc(13*var(--r)*var(--sona-font-scale))]`}
      >
        <h2 className={`${cardTitle} col-span-full lg:mb-[calc(8*var(--r))]`}>
          가장 오해가 많은 고객
        </h2>
        {weak.map((cell) => (
          <div
            key={`${cell.age}-${cell.literacy}`}
            className="col-span-full grid grid-cols-subgrid items-center"
          >
            <span className="min-w-0 wrap-anywhere break-keep">
              {ageLabel(cell.age)} · 금융지식 {literacyLabel(cell.literacy)}
            </span>
            <Bar value={cell.value} color="#6f96c6" label={`${cell.value}점`} />
            <span className="text-right whitespace-nowrap tabular-nums">{cell.value}점</span>
          </div>
        ))}
        <div className="col-span-full grid grid-cols-subgrid items-center">
          <span className={muted}>전체 평균</span>
          <Bar
            value={summary.averageScore}
            color="#6f96c6"
            label={`전체 평균 ${summary.averageScore}점`}
          />
          <span className="text-right whitespace-nowrap tabular-nums">
            {summary.averageScore}점
          </span>
        </div>
      </section>
      <section
        aria-label={rankingTitle}
        className={`${panel} report-problems px-[calc(18*var(--r))] py-[calc(14*var(--r)+var(--workspace-room))] lg:col-span-2`}
      >
        <div className="mb-[calc(10*var(--r))] flex flex-wrap items-center justify-between gap-x-[calc(16*var(--r))] gap-y-2">
          <h2 className={cardTitle} aria-live="polite">
            {rankingTitle}
          </h2>
          <div className="flex flex-wrap items-center gap-x-[calc(16*var(--r))] gap-y-2">
            <select
              aria-label="문항 순위 정렬 기준"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              className="report-select report-top3-select h-[calc(34*var(--r))]"
            >
              {Object.entries(resultLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <ResultLegend compact />
          </div>
        </div>
        <ol className="divide-y divide-(--color-border)">
          {top.map((q, i) => {
            const counts = {
              correct: q.correctCount,
              wrong: q.wrongCount + q.undeterminedCount,
              critical: q.criticalCount,
            };
            const total = counts.correct + wrongTotal(q);
            return (
              <li key={q.questionId} className="py-[calc(4*var(--r))] first:pt-0 last:pb-0">
                <Link
                  to={paths.question(q.questionId)}
                  className="group grid grid-cols-[calc(26*var(--r))_minmax(0,1fr)] items-start gap-x-[calc(12*var(--r))] gap-y-[calc(8*var(--r))] rounded-[calc(16*var(--r))] px-[calc(7*var(--r))] py-[calc(9*var(--r))] hover:bg-(--color-selected) focus-visible:bg-(--color-selected) focus-visible:outline-2 focus-visible:outline-(--color-primary) lg:grid-cols-[calc(26*var(--r))_minmax(0,3fr)_minmax(0,2fr)]"
                >
                  <span className="grid size-[calc(26*var(--r))] place-items-center self-start rounded-full bg-(--color-selected) text-[length:calc(13*var(--r)*var(--sona-font-scale))] font-bold text-(color:--color-link) group-hover:bg-(--color-secondary-hover) group-focus-visible:bg-(--color-secondary-hover)">
                    {i + 1}
                  </span>
                  <span className="grid min-w-0 gap-[calc(3*var(--r))] wrap-anywhere">
                    <span className="flex min-h-[calc(26*var(--r))] flex-wrap items-center gap-x-[calc(8*var(--r))] text-[length:calc(15*var(--r)*var(--sona-font-scale))] font-bold group-hover:text-(color:--color-link)">
                      <span
                        className="tabular-nums"
                        style={{ minWidth: `${questionNumberWidth}ch` }}
                      >
                        Q{q.number}
                      </span>
                      {LEVELS[q.level] && (
                        <Pill tone={LEVELS[q.level].tone}>{LEVELS[q.level].label}</Pill>
                      )}
                      {q.title && q.title !== q.questionText && <span>{q.title}</span>}
                    </span>
                    {q.questionText && (
                      <span className="text-[length:calc(14*var(--r)*var(--sona-font-scale))] break-keep">
                        {q.questionText}
                      </span>
                    )}
                    <QuestionSummary question={q} />
                  </span>
                  <span className="col-start-2 grid min-w-0 gap-[calc(5*var(--r))] self-center lg:col-start-3">
                    <span
                      className={`text-right text-[length:calc(13*var(--r)*var(--sona-font-scale))] font-semibold tabular-nums ${sort === 'critical' ? 'text-(color:--report-result-critical-text)' : muted}`}
                    >
                      {resultLabel[sort]}률{' '}
                      {total ? percentFormat.format(counts[sort] / total) : '–'}
                    </span>
                    <ResultStack
                      correct={counts.correct}
                      wrong={counts.wrong}
                      undetermined={q.undeterminedCount}
                      critical={counts.critical}
                      thin
                    />
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
