import NavigationArrow from '@/components/NavigationArrow';
import { Link } from 'react-router';
import {
  CAUSES,
  ageLabel,
  answerResult,
  householdLabel,
  literacyLabel,
  markSegments,
  memoKeys,
  memoLines,
} from '@/pages/experimentReportState';
import { Avatar, Bar, Pill, ResultDots, ResultPill } from './ui';
import { button, cardTitle, muted, panel } from './styles';

function Fact({ label, children }) {
  return (
    <div className="grid gap-[calc(1*var(--r))]">
      <span className={`text-[length:calc(12*var(--r))] ${muted}`}>{label}</span>
      <span className="text-[length:calc(14*var(--r))] font-semibold">{children}</span>
    </div>
  );
}

/** 페르소나 상세: 프로필 → 놓친 내용·가려진 용어 → 메모(노트) → 문항별 답 */
export default function PersonaDetail({ report, persona: p, backTo, paths }) {
  const { questions } = report;
  const keys = memoKeys(questions);
  const lines = memoLines(p.memo?.text);
  const missed = questions.filter((q) =>
    p.missedQuestionIds?.some((id) => String(id) === String(q.questionId)),
  );
  const budget = p.memo?.budget;
  return (
    <div className="mt-[calc(14*var(--r))] grid gap-[calc(12*var(--r))]">
      <Link to={backTo} className={`${button} justify-self-start`}>
        <NavigationArrow /> 가상 고객 목록
      </Link>
      <section className={`${panel} p-[calc(18*var(--r))]`}>
        <div className="grid grid-cols-[calc(96*var(--r))_minmax(0,1fr)] items-center gap-[calc(20*var(--r))]">
          <Avatar persona={p} size={96} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-[calc(12*var(--r))]">
              <div>
                <h2 className="text-[length:calc(22*var(--r))] font-bold">{p.name}</h2>
                <p className={muted}>
                  {[p.age != null && `${p.age}세`, p.sex].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="text-right">
                <strong className="text-[length:calc(34*var(--r))] text-(color:--color-link) tabular-nums">
                  {p.correctCount}
                </strong>
                <span className={muted}> / {questions.length}문항 정답</span>
                {p.criticalCount > 0 && (
                  <div>
                    <Pill tone="crit">치명적 오답 {p.criticalCount}개</Pill>
                  </div>
                )}
              </div>
            </div>
            <div className="mt-[calc(10*var(--r))] grid grid-cols-2 gap-x-[calc(16*var(--r))] gap-y-[calc(8*var(--r))] lg:grid-cols-4">
              <Fact label="나이대">{ageLabel(p.ageGroup)}</Fact>
              <Fact label="가구 형태">{householdLabel(p.household)}</Fact>
              <Fact label="금융지식">
                {literacyLabel(p.financialLiteracy)}
                {p.finScore != null && ` (점수 ${p.finScore})`}
              </Fact>
              <Fact label="꼼꼼함">
                {p.diligence != null ? Number(p.diligence).toFixed(2) : '—'}
              </Fact>
              <Fact label="학력">{p.education ?? '—'}</Fact>
              <Fact label="직업">{p.occupation ?? '—'}</Fact>
              <Fact label="메모 한도">
                {budget != null ? `${budget.toLocaleString()}자` : '기록 없음'}
              </Fact>
              <Fact label={`Q1~Q${questions.length} 결과`}>
                <ResultDots answers={p.answers} questions={questions} />
              </Fact>
            </div>
          </div>
        </div>
        {p.description && (
          <p
            className={`mt-[calc(12*var(--r))] rounded-[calc(10*var(--r))] bg-(--color-background) px-[calc(12*var(--r))] py-[calc(10*var(--r))] text-[length:calc(14*var(--r))] ${muted}`}
          >
            {p.description}
          </p>
        )}
      </section>
      <div className="grid gap-[calc(12*var(--r))] lg:grid-cols-2">
        <section className={`${panel} p-[calc(18*var(--r))]`}>
          <h2 className="mb-[calc(8*var(--r))] text-[length:calc(15*var(--r))] font-semibold">
            읽다가 통째로 놓친 내용
          </h2>
          {missed.length ? (
            <>
              <ul className="list-disc pl-[calc(18*var(--r))]">
                {missed.map((q) => (
                  <li key={q.questionId}>
                    <Link
                      className="text-(color:--color-link) hover:underline"
                      to={paths.question(q.questionId)}
                    >
                      Q{q.number} {q.title ?? q.questionText}
                    </Link>
                  </li>
                ))}
              </ul>
              <p className={`mt-[calc(6*var(--r))] text-[length:calc(13*var(--r))] ${muted}`}>
                이 내용이 나온 문장을 아예 보지 못했어요.
              </p>
            </>
          ) : (
            <p className={muted}>
              {report.hasReadingTrace === false
                ? '이 실험에는 읽기 기록이 없어요.'
                : '놓친 내용이 없어요.'}
            </p>
          )}
        </section>
        <section className={`${panel} p-[calc(18*var(--r))]`}>
          <h2 className="mb-[calc(8*var(--r))] text-[length:calc(15*var(--r))] font-semibold">
            어려워서 가려진 용어
          </h2>
          {p.maskedTerms?.length ? (
            <>
              <div className="flex flex-wrap gap-[calc(6*var(--r))]">
                {p.maskedTerms.map((t) => (
                  <span
                    key={t}
                    className="rounded-[calc(7*var(--r))] bg-(--color-disabled-bg) px-[calc(10*var(--r))] py-[calc(3*var(--r))] text-[length:calc(13*var(--r))]"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <p className={`mt-[calc(8*var(--r))] text-[length:calc(13*var(--r))] ${muted}`}>
                금융지식이 낮을수록 어려운 용어가 뜻을 모르는 말(□□)로 보여요.
              </p>
            </>
          ) : (
            <p className={muted}>
              {report.hasReadingTrace === false
                ? '이 실험에는 가려진 용어 기록이 없어요.'
                : '가려진 용어가 없어요.'}
            </p>
          )}
        </section>
      </div>
      <section className={`${panel} grid gap-[calc(12*var(--r))] p-[calc(18*var(--r))]`}>
        <h2 className={cardTitle}>이 사람이 설명서를 읽고 남긴 메모</h2>
        <ol
          className={`flex flex-wrap items-center gap-[calc(8*var(--r))] text-[length:calc(13*var(--r))] ${muted}`}
          aria-label="메모가 쓰이는 순서"
        >
          {[
            '① 설명서를 한 번 읽음',
            '② 기억나는 것을 메모',
            '③ 설명서를 덮고 메모만 보고 답함',
          ].map((step, i) => (
            <li key={step} className="flex items-center gap-[calc(8*var(--r))]">
              {i > 0 && <span aria-hidden="true">→</span>}
              <span
                className={`rounded-[calc(8*var(--r))] px-[calc(10*var(--r))] py-[calc(4*var(--r))] font-semibold ${i === 1 ? 'bg-(--color-selected) text-(color:--color-text)' : 'bg-(--color-selected) text-(color:--color-link)'}`}
              >
                {step}
              </span>
            </li>
          ))}
        </ol>
        {budget != null && (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-[calc(10*var(--r))] text-[length:calc(13*var(--r))]">
            <Bar value={(p.memo.length / budget) * 100} label="기억할 수 있는 양 중 사용한 비율" />
            <span className={`tabular-nums ${muted}`}>
              기억할 수 있는 양 {budget.toLocaleString()}자 중 {p.memo.length.toLocaleString()}자
              사용
            </span>
          </div>
        )}
        <div
          className="relative rounded-[calc(12*var(--r))] border border-[#efe3a6] bg-[#fff9db] py-[calc(12*var(--r))] pr-[calc(18*var(--r))] pl-[calc(44*var(--r))] text-[length:calc(14.5*var(--r))] leading-[calc(30*var(--r))] before:absolute before:inset-y-0 before:left-[calc(30*var(--r))] before:w-px before:bg-[#f2b8b5]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(transparent 0 calc(29*var(--r)), #efe3a6 calc(29*var(--r)) calc(30*var(--r)))',
            backgroundPosition: '0 calc(12*var(--r))',
          }}
        >
          {lines.length ? (
            <ol>
              {lines.map((line, i) => (
                <li key={i} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[calc(36*var(--r))] w-[calc(22*var(--r))] text-right text-[length:calc(12*var(--r))] text-[#c9a227]"
                  >
                    {i + 1}
                  </span>
                  {markSegments(line, keys).map((part, j) =>
                    part.mark ? (
                      <mark
                        key={j}
                        className="rounded-[3px] bg-[#ffd84d] px-[3px] font-bold text-inherit"
                      >
                        {part.text}
                      </mark>
                    ) : (
                      <span key={j}>{part.text}</span>
                    ),
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className={muted}>메모가 없어요.</p>
          )}
        </div>
        <p className={`text-[length:calc(13*var(--r))] ${muted}`}>
          <mark className="rounded-[3px] bg-[#ffd84d] px-[3px] font-bold text-inherit">
            노란 표시
          </mark>
          는 문항의 정답 숫자가 메모에 남은 부분이에요. 메모에 없는 내용은 기억하지 못한 것으로
          봐요.
        </p>
        {p.memo?.firstImpression && (
          <p className="text-[length:calc(14*var(--r))]">
            <b>첫인상</b> <span className={muted}>“{p.memo.firstImpression}”</span>
          </p>
        )}
      </section>
      <section className={`${panel} p-[calc(18*var(--r))]`}>
        <h2 className={`${cardTitle} mb-[calc(8*var(--r))]`}>문항별 답</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[calc(720*var(--r))] border-collapse text-left text-[length:calc(14*var(--r))]">
            <thead className={`bg-(--color-background) text-[length:calc(13*var(--r))] ${muted}`}>
              <tr>
                {['문항', '고른 답', '정답', '결과', '이유'].map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className="px-[calc(12*var(--r))] py-[calc(10*var(--r))] font-semibold"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {questions.map((q) => {
                const a = p.answers.find((x) => String(x.questionId) === String(q.questionId));
                return (
                  <tr key={q.questionId} className="border-b border-(--color-border) align-top">
                    <th
                      scope="row"
                      className="px-[calc(12*var(--r))] py-[calc(10*var(--r))] font-normal"
                    >
                      <Link
                        className="text-(color:--color-link) hover:underline"
                        to={paths.question(q.questionId)}
                      >
                        Q{q.number} {q.title ?? ''}
                      </Link>
                    </th>
                    <td className="px-[calc(12*var(--r))] py-[calc(10*var(--r))]">
                      {a?.selectedOptionText ?? '응답 없음'}
                    </td>
                    <td className="px-[calc(12*var(--r))] py-[calc(10*var(--r))]">
                      {q.correctAnswer ?? '—'}
                    </td>
                    <td className="px-[calc(12*var(--r))] py-[calc(10*var(--r))]">
                      {a ? <ResultPill result={answerResult(a)} /> : '—'}
                    </td>
                    <td className="px-[calc(12*var(--r))] py-[calc(10*var(--r))] text-[length:calc(13*var(--r))]">
                      {a?.cause ? CAUSES[a.cause]?.title : '—'}
                      {a?.reason && <span className={`block ${muted}`}>“{a.reason}”</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
