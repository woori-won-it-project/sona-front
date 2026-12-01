import { Link } from 'react-router';
import {
  LEVELS,
  ageLabel,
  causeSentence,
  literacyLabel,
  topProblems,
  weakestCells,
  wrongTotal,
} from '@/pages/experimentReportState';
import { Bar, Pill, ResultLegend, ResultStack } from './ui';
import { COLORS, cardTitle, linkText, muted, panel } from './styles';

/** 요약: 담당자가 첫 화면에서 '이 설명서의 문제'를 한 번에 보도록 한 화면에 담는다 */
export default function SummaryView({ report, paths }) {
  const { summary, questions, personas } = report;
  const top = topProblems(questions, summary.personaCount);
  const weak = weakestCells(personas);
  const worst = weak[0];
  return (
    <div className="mt-[calc(14*var(--r))] grid gap-[calc(12*var(--r))]">
      <div className="grid gap-[calc(12*var(--r))] lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section
          aria-label="핵심 지표"
          className="grid content-center gap-[calc(8*var(--r))] rounded-[calc(14*var(--r))] bg-[#004c80] px-[calc(22*var(--r))] py-[calc(14*var(--r))] text-white"
        >
          <p className="text-[length:calc(17*var(--r))] font-semibold text-[#eaf5fc]">
            {report.hasReadingTrace === false
              ? `가상 고객 ${summary.personaCount}명이 ${summary.questionCount}문항에 답했어요`
              : `고객 ${summary.personaCount}명이 이 설명서를 읽고 ${summary.questionCount}문항에 답했어요`}
          </p>
          <div className="grid gap-[calc(12*var(--r))] sm:grid-cols-3">
            {[
              [
                summary.riskyQuestionCount,
                `/ ${summary.questionCount}문항`,
                '고객 절반 이상이 틀린 문항',
              ],
              [
                summary.overconfidentPersonaCount,
                `/ ${summary.personaCount}명`,
                '보장을 실제보다 크게 믿은 고객 (1문항 이상)',
              ],
              [summary.averageScore, '점', '평균 이해도 (100점 만점)'],
            ].map(([value, unit, label], i) => (
              <div
                key={label}
                className={`grid gap-[calc(2*var(--r))] ${i ? 'sm:border-l sm:border-white/20 sm:pl-[calc(14*var(--r))]' : ''}`}
              >
                <strong className="text-[length:calc(34*var(--r))] leading-tight font-bold tabular-nums">
                  {value}
                  <small className="ml-[calc(3*var(--r))] text-[length:calc(15*var(--r))] font-medium text-[#b8d5e8]">
                    {unit}
                  </small>
                </strong>
                <span className="text-[length:calc(13*var(--r))] text-[#d7e8f5]">{label}</span>
              </div>
            ))}
          </div>
        </section>
        <section
          aria-label="가장 이해가 낮은 고객"
          className={`${panel} grid content-start gap-[calc(8*var(--r))] px-[calc(18*var(--r))] py-[calc(14*var(--r))]`}
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className={cardTitle}>가장 이해가 낮은 고객</h2>
            <Link className={linkText} to={paths.view('segments')}>
              유형별 보기
            </Link>
          </div>
          {worst && (
            <p className={`text-[length:calc(13*var(--r))] ${muted}`}>
              <b className="text-[#172b4d]">
                {ageLabel(worst.age)} · 금융지식 {literacyLabel(worst.literacy)}
              </b>{' '}
              고객이 전체 평균보다 {Math.round(summary.averageScore - worst.value)}점 낮아요
            </p>
          )}
          {weak.map((cell) => (
            <div
              key={`${cell.age}-${cell.literacy}`}
              className="grid grid-cols-[calc(116*var(--r))_minmax(0,1fr)_calc(48*var(--r))] items-center gap-[calc(8*var(--r))] text-[length:calc(13*var(--r))]"
            >
              <span>
                {ageLabel(cell.age)} · 금융지식 {literacyLabel(cell.literacy)}
              </span>
              <Bar value={cell.value} color={COLORS.critical} label={`${cell.value}점`} />
              <span className="text-right tabular-nums">{cell.value}점</span>
            </div>
          ))}
          <div className="grid grid-cols-[calc(116*var(--r))_minmax(0,1fr)_calc(48*var(--r))] items-center gap-[calc(8*var(--r))] text-[length:calc(13*var(--r))]">
            <span className={muted}>전체 평균</span>
            <Bar value={summary.averageScore} label={`전체 평균 ${summary.averageScore}점`} />
            <span className="text-right tabular-nums">{summary.averageScore}점</span>
          </div>
        </section>
      </div>
      <div className="grid gap-[calc(12*var(--r))] lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section
          aria-label="이 설명서의 문제점"
          className={`${panel} px-[calc(18*var(--r))] py-[calc(14*var(--r))]`}
        >
          <div className="mb-[calc(6*var(--r))] flex flex-wrap items-baseline justify-between gap-2">
            <h2 className={cardTitle}>이 설명서의 문제점 TOP {top.length}</h2>
            <ResultLegend />
          </div>
          <ol>
            {top.map((q, i) => {
              const critical = q.options.filter((o) => o.critical && o.count > 0);
              const sentence = causeSentence(q, summary.personaCount);
              return (
                <li key={q.questionId} className={i ? 'border-t border-[#e2e8f0]' : ''}>
                  <Link
                    to={paths.question(q.questionId)}
                    className="group grid grid-cols-[calc(26*var(--r))_minmax(0,1fr)] gap-[calc(12*var(--r))] py-[calc(7*var(--r))] focus-visible:outline-2 focus-visible:outline-[#0067ac]"
                  >
                    <span className="grid size-[calc(26*var(--r))] place-items-center rounded-full bg-[#eaf5fc] text-[length:calc(13*var(--r))] font-bold text-[#0067ac]">
                      {i + 1}
                    </span>
                    <span className="grid gap-[calc(3*var(--r))]">
                      <span className="flex flex-wrap items-center gap-[calc(6*var(--r))] text-[length:calc(15*var(--r))] font-bold group-hover:text-[#0067ac]">
                        Q{q.number} · {q.title ?? q.questionText}
                        <Pill tone={LEVELS[q.level]?.tone}>{LEVELS[q.level]?.label}</Pill>
                      </span>
                      <span className="text-[length:calc(13.5*var(--r))]">
                        {summary.personaCount}명 중 <b>{wrongTotal(q)}명</b>이 틀렸어요.
                        {q.criticalCount > 0 && critical.length > 0 && (
                          <>
                            {' '}
                            정답은 <b>{q.correctAnswer}</b>인데{' '}
                            {critical.length === 1 ? (
                              <>
                                <b className="text-[#991b1b]">{q.criticalCount}명</b>이{' '}
                                {critical[0].text}로 믿었어요.
                              </>
                            ) : (
                              <>
                                <b className="text-[#991b1b]">{q.criticalCount}명</b>이{' '}
                                {critical
                                  .map((option) => `${option.text} (${option.count}명)`)
                                  .join(', ')}
                                로 믿었어요.
                              </>
                            )}
                          </>
                        )}
                      </span>
                      <ResultStack
                        correct={q.correctCount}
                        wrong={q.wrongCount + q.undeterminedCount}
                        critical={q.criticalCount}
                        thin
                      />
                      {sentence && (
                        <span className={`text-[length:calc(12.5*var(--r))] ${muted}`}>
                          원인 · {sentence}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
        <section
          aria-label="전체 문항 정답률"
          className={`${panel} px-[calc(18*var(--r))] py-[calc(14*var(--r))]`}
        >
          <div className="mb-[calc(6*var(--r))] flex items-baseline justify-between gap-2">
            <h2 className={cardTitle}>전체 문항 정답률</h2>
            <Link className={linkText} to={paths.view('questions')}>
              문항별 보기
            </Link>
          </div>
          <ul>
            {questions.map((q) => (
              <li key={q.questionId}>
                <Link
                  to={paths.question(q.questionId)}
                  className="grid grid-cols-[calc(34*var(--r))_minmax(0,1fr)_auto_calc(56*var(--r))] items-center gap-[calc(8*var(--r))] rounded-[calc(8*var(--r))] px-[calc(4*var(--r))] py-[calc(7*var(--r))] text-[length:calc(13.5*var(--r))] hover:bg-[#f7f9fc] focus-visible:outline-2 focus-visible:outline-[#0067ac]"
                >
                  <span className="font-bold text-[#0067ac]">Q{q.number}</span>
                  <span className="truncate">{q.title ?? q.questionText}</span>
                  <Pill tone={LEVELS[q.level]?.tone}>{LEVELS[q.level]?.label}</Pill>
                  <span className="text-right font-semibold tabular-nums">{q.accuracy}%</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className={`mt-[calc(8*var(--r))] text-[length:calc(12*var(--r))] ${muted}`}>
            위험: 정답률 50% 미만 · 주의: 80% 미만 · 양호: 80% 이상
          </p>
        </section>
      </div>
    </div>
  );
}
