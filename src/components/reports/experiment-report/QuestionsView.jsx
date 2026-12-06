import FigmaImage from '@/components/FigmaImage';
import { useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router';
import { readReportQuestion, rememberReportQuestion } from '@/pages/reportQuestionMemory';
import filterChevron from '@/assets/analysis-report/filter-chevron.svg';
import bookIcon from '@/assets/figma-icons/report-book.png';
import notepadIcon from '@/assets/figma-icons/report-notepad.png';
import checklistIcon from '@/assets/figma-icons/report-checklist.png';
import {
  CAUSES,
  LEVELS,
  LITERACY,
  WRONG_CAUSES,
  causeCount,
  mainCause,
  wrongTotal,
} from '@/pages/experimentReportState';
import { Bar, Pill, ResultLegend, ResultStack } from './ui';
import { COLORS, muted, panel, resultLabel } from './styles';

const causeIcons = {
  NOT_SEEN: [bookIcon, 38.2245],
  NOT_REMEMBERED: [notepadIcon, 28.34],
  REMEMBERED_BUT_WRONG: [checklistIcon, 28.9565],
};

function QuestionBody({ question, personaCount }) {
  const maxCount = Math.max(1, ...question.options.map((o) => o.count));
  const wrong = wrongTotal(question);
  const top = mainCause(question);
  const evidence = question.evidence;
  return (
    <div className="grid gap-[calc(18*var(--r))] px-[calc(18*var(--r))] pt-[calc(4*var(--r))] pb-[calc(22*var(--r))] lg:pl-[calc(76*var(--r))]">
      <section className="grid gap-[calc(8*var(--r))]">
        <h3 className="text-[length:calc(14*var(--r)*var(--sona-font-scale))] font-bold">
          선택지별 응답 분포
        </h3>
        {question.options.map((o) => {
          const tone = o.correct
            ? 'result-correct'
            : o.critical
              ? 'result-critical'
              : 'result-wrong';
          const color = o.correct ? COLORS.correct : o.critical ? COLORS.critical : COLORS.wrong;
          return (
            <div
              key={o.key}
              className="grid grid-cols-[calc(60*var(--r))_minmax(0,calc(204*var(--r)))_minmax(0,1fr)_calc(54*var(--r))] items-center gap-[calc(10*var(--r))] text-[length:calc(14*var(--r)*var(--sona-font-scale))] font-medium"
            >
              <span className="rounded-[calc(6*var(--r))] bg-(--color-selected) px-[calc(7*var(--r))] py-[calc(4*var(--r))] text-center font-semibold whitespace-nowrap text-(color:--color-link)">
                보기 {o.key}
              </span>
              <span className="flex flex-wrap items-center gap-[calc(6*var(--r))] [&>span+span]:rounded-[calc(7*var(--r))]">
                <span className="font-semibold">{o.text}</span>
                <Pill tone={tone} className={`report-answer-badge ${tone}`}>
                  {o.correct ? '정답' : o.critical ? resultLabel.critical : resultLabel.wrong}
                </Pill>
              </span>
              <Bar
                value={(o.count / maxCount) * 100}
                color={color}
                label={`${o.text} ${o.count}명`}
              />
              <span className="text-right tabular-nums">{o.count}명</span>
            </div>
          );
        })}
      </section>
      <div className="report-panel report-question-insights grid gap-[calc(20*var(--r))] p-[calc(20*var(--r))]">
        {wrong > 0 && (
          <section className="grid gap-[calc(8*var(--r))]">
            <h3 className="text-[length:calc(14*var(--r)*var(--sona-font-scale))] font-bold">
              왜 틀렸을까?{' '}
              <span
                className={`text-[length:calc(13*var(--r)*var(--sona-font-scale))] font-normal ${muted}`}
              >
                틀린 {wrong}명을 원인별로 나눴어요
              </span>
            </h3>
            <div className="grid gap-[calc(10*var(--r))] sm:grid-cols-3">
              {WRONG_CAUSES.map((key) => (
                <div
                  key={key}
                  className={`grid gap-[calc(4*var(--r))] rounded-[calc(12*var(--r))] border p-[calc(12*var(--r))] ${key === top ? 'border-(--color-primary) bg-(--color-selected)' : 'border-(--color-border) bg-(--color-background)'}`}
                >
                  <FigmaImage
                    src={causeIcons[key][0]}
                    alt=""
                    width={causeIcons[key][1]}
                    height={27.67}
                    className="h-[calc(27.67*var(--r))] w-auto object-contain"
                  />
                  <strong className="text-[length:calc(22*var(--r)*var(--sona-font-scale))] tabular-nums">
                    {causeCount(question, key)}
                    <small
                      className={`text-[length:calc(13*var(--r)*var(--sona-font-scale))] font-medium ${muted}`}
                    >
                      명
                    </small>
                  </strong>
                  <span className="text-[length:calc(14*var(--r)*var(--sona-font-scale))] font-semibold">
                    {CAUSES[key].title}
                  </span>
                  <span
                    className={`text-[length:calc(13*var(--r)*var(--sona-font-scale))] ${muted}`}
                  >
                    {CAUSES[key].detail}
                  </span>
                </div>
              ))}
            </div>
            {question.causes?.unknown > 0 && (
              <p className={`text-[length:calc(13*var(--r)*var(--sona-font-scale))] ${muted}`}>
                {question.causes.unknown}명은 읽기 기록이 없어 원인을 나누지 못했어요.
              </p>
            )}
          </section>
        )}
        <section className="grid gap-[calc(8*var(--r))]">
          <h3 className="text-[length:calc(14*var(--r)*var(--sona-font-scale))] font-bold">
            금융지식별 정답률
          </h3>
          {LITERACY.map(([key, label]) => {
            const value = question.accuracyByLiteracy?.[key];
            return value == null ? null : (
              <div
                key={key}
                className="grid grid-cols-[calc(90*var(--r))_minmax(0,1fr)_calc(50*var(--r))] items-center gap-[calc(10*var(--r))] text-[length:calc(13.5*var(--r)*var(--sona-font-scale))]"
              >
                <span>금융지식 {label}</span>
                <Bar value={value} label={`금융지식 ${label} ${value}%`} />
                <span className="tabular-nums">{value}%</span>
              </div>
            );
          })}
        </section>
      </div>
      {evidence && (
        <section className="grid gap-[calc(8*var(--r))]">
          <h3 className="text-[length:calc(14*var(--r)*var(--sona-font-scale))] font-bold">
            정답 근거 문장
          </h3>
          <div className="grid gap-[calc(4*var(--r))] border-l-[3px] border-(--color-border) py-[calc(6*var(--r))] pl-[calc(12*var(--r))] text-[length:calc(14*var(--r)*var(--sona-font-scale))]">
            <p className="break-words">{evidence.text}</p>
            <p
              className={`flex flex-wrap items-center gap-[calc(6*var(--r))] text-[length:calc(13*var(--r)*var(--sona-font-scale))] ${muted}`}
            >
              {evidence.readCount != null ? (
                <span>
                  {personaCount}명 중{' '}
                  <b className="text-(color:--color-text)">{evidence.readCount}명</b>이 이 문장을
                  읽었어요
                </span>
              ) : (
                <span>이 실험에는 읽기 기록이 없어요</span>
              )}
              {evidence.aside && <Pill tone="crit">괄호 안 문장</Pill>}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

/** 문항별: Q1부터 순서대로, 누르면 펼친다 (주소: report/questions/:questionId) */
export default function QuestionsView({ report, openId, paths, memoryKey }) {
  const { state } = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  // 목록과 상세 사이에서 카드가 다시 마운트되어도 클릭 직전 방향에서 회전을 시작한다.
  const previousOpenId = navigationType === 'REPLACE' ? state?.questionChevronFrom : undefined;
  const openedQuestion = useRef(null);

  useLayoutEffect(() => {
    if (openId != null) {
      if (report.questions.some((question) => String(question.questionId) === String(openId))) {
        rememberReportQuestion(memoryKey, openId);
      }
      return;
    }
    const remembered = readReportQuestion(memoryKey, report.questions);
    if (remembered)
      navigate(paths.question(remembered), { replace: true, preventScrollReset: true });
  }, [memoryKey, navigate, openId, paths, report.questions]);

  useLayoutEffect(() => {
    const question = openedQuestion.current;
    if (!question) return;
    const viewport = question.closest('.report-body-scroll');
    if (viewport && ['auto', 'scroll'].includes(getComputedStyle(viewport).overflowY)) {
      // 마지막 문항도 본문 상단까지 올릴 수 있도록 펼친 영역의 최소 높이를 확보한다.
      question.style.minHeight = `${viewport.clientHeight}px`;
      viewport.scrollTo({
        top:
          viewport.scrollTop +
          question.getBoundingClientRect().top -
          viewport.getBoundingClientRect().top -
          viewport.clientTop,
        behavior: 'instant',
      });
      return () => {
        question.style.minHeight = '';
      };
    }
    question.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [openId, report]);

  return (
    <div className="mt-[calc(14*var(--r))] grid gap-[calc(10*var(--r))] [&>span]:justify-end">
      <ResultLegend />
      <section
        aria-label="문항별 상세 목록"
        className="grid gap-[calc(16*var(--r))] pb-[calc(20*var(--r))]"
      >
        {report.questions.map((q) => {
          const open = String(openId) === String(q.questionId);
          const rotation = open
            ? `rotate-180 ${previousOpenId !== undefined ? 'motion-safe:starting:rotate-0' : ''}`
            : `rotate-0 ${previousOpenId === String(q.questionId) ? 'motion-safe:starting:rotate-180' : ''}`;
          return (
            <div
              key={q.questionId}
              id={`question-${q.questionId}`}
              ref={open ? openedQuestion : undefined}
              data-open={open}
              className={`${panel} report-question-item overflow-hidden`}
            >
              <Link
                to={open ? paths.view('questions') : paths.question(q.questionId)}
                onClick={(event) => {
                  if (
                    event.button === 0 &&
                    !event.metaKey &&
                    !event.ctrlKey &&
                    !event.shiftKey &&
                    !event.altKey
                  )
                    rememberReportQuestion(memoryKey, open ? null : q.questionId);
                }}
                state={{ questionChevronFrom: openId ?? null }}
                replace
                preventScrollReset
                aria-expanded={open}
                className="grid grid-cols-[calc(44*var(--r))_minmax(0,1fr)_calc(20*var(--r))] items-center gap-[calc(14*var(--r))] px-[calc(18*var(--r))] py-[calc(17*var(--r))] hover:bg-(--color-background) focus-visible:outline-2 focus-visible:outline-(--color-primary) lg:grid-cols-[calc(44*var(--r))_minmax(0,1fr)_minmax(0,calc(240*var(--r)))_calc(20*var(--r))]"
              >
                <span className="text-[length:calc(18*var(--r)*var(--sona-font-scale))] font-bold text-(color:--color-link)">
                  Q{q.number}
                </span>
                <span className="grid min-w-0 gap-[calc(2*var(--r))]">
                  <b className="flex flex-wrap items-center gap-[calc(6*var(--r))]">
                    {q.title ?? `문항 ${q.number}`}
                    <Pill tone={LEVELS[q.level]?.tone}>{LEVELS[q.level]?.label}</Pill>
                  </b>
                  <span
                    className={`text-[length:calc(13*var(--r)*var(--sona-font-scale))] wrap-anywhere break-keep ${muted} ${open ? '' : 'line-clamp-2'}`}
                  >
                    {q.questionText}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  style={{ maskImage: `url("${filterChevron}")` }}
                  className={`size-[calc(24*var(--r))] justify-self-center bg-(--color-primary) mask-contain mask-center mask-no-repeat motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out lg:order-4 forced-colors:bg-[CanvasText] forced-colors:forced-color-adjust-none ${rotation}`}
                />
                <span className="col-span-full grid gap-[calc(4*var(--r))] lg:order-3 lg:col-span-1">
                  <ResultStack
                    correct={q.correctCount}
                    wrong={q.wrongCount + q.undeterminedCount}
                    undetermined={q.undeterminedCount}
                    critical={q.criticalCount}
                  />
                  <span
                    className={`text-[length:calc(12.5*var(--r)*var(--sona-font-scale))] break-keep tabular-nums ${muted}`}
                  >
                    정답 {q.correctCount} · 일반 오답 {q.wrongCount}
                    {q.undeterminedCount > 0 ? ` · 판단 불가 ${q.undeterminedCount}` : ''} ·{' '}
                    <span className="whitespace-nowrap text-(color:--report-result-critical-text)">
                      치명적 오답 {q.criticalCount}
                    </span>
                  </span>
                </span>
              </Link>
              {open && <QuestionBody question={q} personaCount={report.summary.personaCount} />}
            </div>
          );
        })}
      </section>
    </div>
  );
}
