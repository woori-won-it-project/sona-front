import { Link } from 'react-router';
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
  NOT_SEEN: 'M2 10s3-6 8-6 8 6 8 6-3 6-8 6-8-6-8-6zM3 3l14 14',
  NOT_REMEMBERED:
    'M6 2.5h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM7 7h6M7 10.5h3',
  REMEMBERED_BUT_WRONG: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM7.5 7.5l5 5M12.5 7.5l-5 5',
};

function QuestionBody({ question, personaCount }) {
  const maxCount = Math.max(1, ...question.options.map((o) => o.count));
  const wrong = wrongTotal(question);
  const top = mainCause(question);
  const evidence = question.evidence;
  return (
    <div className="grid gap-[calc(18*var(--r))] px-[calc(18*var(--r))] pt-[calc(4*var(--r))] pb-[calc(22*var(--r))] lg:pl-[calc(76*var(--r))]">
      <section className="grid gap-[calc(6*var(--r))]">
        <h3 className="text-[length:calc(14*var(--r))] font-bold">질문</h3>
        <p>{question.questionText}</p>
        <p className={`text-[length:calc(13*var(--r))] ${muted}`}>
          정답 <b className="text-(color:--color-text)">{question.correctAnswer ?? '확인 불가'}</b>
          {question.referenceReason && ` · ${question.referenceReason}`}
        </p>
      </section>
      <section className="grid gap-[calc(8*var(--r))]">
        <h3 className="text-[length:calc(14*var(--r))] font-bold">보기별로 고른 사람</h3>
        {question.options.map((o) => {
          const tone = o.correct ? 'ok' : o.critical ? 'crit' : 'wrong';
          const color = o.correct ? COLORS.correct : o.critical ? COLORS.critical : COLORS.wrong;
          return (
            <div
              key={o.key}
              className="grid grid-cols-[calc(24*var(--r))_minmax(0,calc(240*var(--r)))_minmax(0,1fr)_calc(54*var(--r))] items-center gap-[calc(10*var(--r))] text-[length:calc(14*var(--r))]"
            >
              <span className={`font-semibold ${muted}`}>{o.key}</span>
              <span className="flex flex-wrap items-center gap-[calc(6*var(--r))]">
                {o.text}
                <Pill tone={tone}>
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
      {wrong > 0 && (
        <section className="grid gap-[calc(8*var(--r))]">
          <h3 className="text-[length:calc(14*var(--r))] font-bold">
            왜 틀렸을까?{' '}
            <span className={`text-[length:calc(13*var(--r))] font-normal ${muted}`}>
              틀린 {wrong}명을 원인별로 나눴어요
            </span>
          </h3>
          <div className="grid gap-[calc(10*var(--r))] sm:grid-cols-3">
            {WRONG_CAUSES.map((key) => (
              <div
                key={key}
                className={`grid gap-[calc(4*var(--r))] rounded-[calc(12*var(--r))] border p-[calc(12*var(--r))] ${key === top ? 'border-(--color-primary) bg-(--color-selected)' : 'border-(--color-border) bg-(--color-background)'}`}
              >
                <span className="grid size-[calc(28*var(--r))] place-items-center rounded-[calc(8*var(--r))] bg-(--color-selected) text-(color:--color-link)">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    className="size-[calc(16*var(--r))]"
                  >
                    <path d={causeIcons[key]} />
                  </svg>
                </span>
                <strong className="text-[length:calc(22*var(--r))] tabular-nums">
                  {causeCount(question, key)}
                  <small className={`text-[length:calc(13*var(--r))] font-medium ${muted}`}>
                    명
                  </small>
                </strong>
                <span className="text-[length:calc(14*var(--r))] font-semibold">
                  {CAUSES[key].title}
                </span>
                <span className={`text-[length:calc(13*var(--r))] ${muted}`}>
                  {question.number === 3
                    ? CAUSES[key].detail.replace('읽는 중에 ', '')
                    : CAUSES[key].detail}
                </span>
              </div>
            ))}
          </div>
          {question.causes?.unknown > 0 && (
            <p className={`text-[length:calc(13*var(--r))] ${muted}`}>
              {question.causes.unknown}명은 읽기 기록이 없어 원인을 나누지 못했어요.
            </p>
          )}
        </section>
      )}
      <section className="grid gap-[calc(8*var(--r))]">
        <h3 className="text-[length:calc(14*var(--r))] font-bold">금융지식별 정답률</h3>
        {LITERACY.map(([key, label]) => {
          const value = question.accuracyByLiteracy?.[key];
          return value == null ? null : (
            <div
              key={key}
              className="grid grid-cols-[calc(90*var(--r))_minmax(0,1fr)_calc(50*var(--r))] items-center gap-[calc(10*var(--r))] text-[length:calc(13.5*var(--r))]"
            >
              <span>금융지식 {label}</span>
              <Bar value={value} label={`금융지식 ${label} ${value}%`} />
              <span className="tabular-nums">{value}%</span>
            </div>
          );
        })}
      </section>
      {evidence && (
        <section className="grid gap-[calc(8*var(--r))]">
          <h3 className="text-[length:calc(14*var(--r))] font-bold">정답 근거 문장</h3>
          <div
            className={`grid gap-[calc(4*var(--r))] border-l-[3px] py-[calc(6*var(--r))] pl-[calc(12*var(--r))] text-[length:calc(14*var(--r))] ${evidence.aside ? 'border-[#ff1a1a]' : 'border-(--color-border)'}`}
          >
            <p className="break-words">{evidence.text}</p>
            <p
              className={`flex flex-wrap items-center gap-[calc(6*var(--r))] text-[length:calc(13*var(--r))] ${muted}`}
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
export default function QuestionsView({ report, openId, paths }) {
  return (
    <div className="mt-[calc(14*var(--r))] grid gap-[calc(10*var(--r))]">
      <ResultLegend />
      <section className={`${panel} overflow-hidden`}>
        {report.questions.map((q, i) => {
          const open = String(openId) === String(q.questionId);
          return (
            <div
              key={q.questionId}
              id={`question-${q.questionId}`}
              className={i ? 'border-t border-(--color-border)' : ''}
            >
              <Link
                to={open ? paths.view('questions') : paths.question(q.questionId)}
                replace
                preventScrollReset
                aria-expanded={open}
                className="grid grid-cols-[calc(44*var(--r))_minmax(0,1fr)_calc(20*var(--r))] items-center gap-[calc(14*var(--r))] px-[calc(18*var(--r))] py-[calc(14*var(--r))] hover:bg-(--color-background) focus-visible:outline-2 focus-visible:outline-(--color-primary) lg:grid-cols-[calc(44*var(--r))_minmax(0,1fr)_calc(240*var(--r))_calc(20*var(--r))]"
              >
                <span className="text-[length:calc(18*var(--r))] font-bold text-(color:--color-link)">
                  Q{q.number}
                </span>
                <span className="grid min-w-0 gap-[calc(2*var(--r))]">
                  <b className="flex flex-wrap items-center gap-[calc(6*var(--r))]">
                    {q.title ?? `문항 ${q.number}`}
                    <Pill tone={LEVELS[q.level]?.tone}>{LEVELS[q.level]?.label}</Pill>
                  </b>
                  <span className={`truncate text-[length:calc(13*var(--r))] ${muted}`}>
                    {q.questionText}
                  </span>
                </span>
                <span aria-hidden="true" className={`lg:order-4 ${muted}`}>
                  {open ? '▴' : '▾'}
                </span>
                <span className="col-span-full grid gap-[calc(4*var(--r))] lg:order-3 lg:col-span-1">
                  <ResultStack
                    correct={q.correctCount}
                    wrong={q.wrongCount + q.undeterminedCount}
                    critical={q.criticalCount}
                  />
                  <span className={`text-[length:calc(12.5*var(--r))] tabular-nums ${muted}`}>
                    정답 {q.correctCount} · 일반 오답 {q.wrongCount}
                    {q.undeterminedCount > 0 ? ` · 판단 불가 ${q.undeterminedCount}` : ''} ·{' '}
                    <span className="text-(color:--color-critical-text)">
                      치명 {q.criticalCount}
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
