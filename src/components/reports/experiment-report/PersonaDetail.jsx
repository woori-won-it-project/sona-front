import NavigationArrow from '@/components/NavigationArrow';
import { Link } from 'react-router';
import {
  CAUSES,
  ageLabel,
  answerResult,
  householdLabel,
  literacyLabel,
  markSegments,
  memoEvidence,
  memoKeys,
  memoLines,
} from '@/pages/experimentReportState';
import { Avatar, Bar, Pill, ResultDots } from './ui';
import { button, cardTitle, muted, panel, resultLabel } from './styles';

function Fact({ label, children, emphasized = false }) {
  return (
    <div
      className={`grid min-w-0 content-start gap-[calc(2*var(--r))] ${emphasized ? 'rounded-[calc(10*var(--r))] bg-(--color-selected) px-[calc(10*var(--r))] py-[calc(9*var(--r))]' : ''}`}
    >
      <span
        className={`text-[length:calc(max(11px,calc(12*var(--r)))*var(--sona-font-scale))] ${emphasized ? 'text-(color:--color-link)' : muted}`}
      >
        {label}
      </span>
      <span
        className={`wrap-anywhere break-keep ${emphasized ? 'text-[length:calc(max(14px,calc(17*var(--r)))*var(--sona-font-scale))] leading-snug font-bold tabular-nums' : 'text-[length:calc(max(12px,calc(14*var(--r)))*var(--sona-font-scale))] font-semibold'}`}
      >
        {children}
      </span>
    </div>
  );
}

/** 페르소나 상세: 프로필 → 놓친 내용·가려진 용어 → 메모(노트) → 문항별 답 */
export default function PersonaDetail({ report, persona: p, backTo, paths }) {
  const { questions } = report;
  const lines = memoLines(p.memo?.text);
  // 답할 때 본 메모 줄 → 문항. 예전 실험은 기록이 없어 칠하지 않는다
  const evidence = memoEvidence(p.answers, questions);
  const missed = questions.filter((q) =>
    p.missedQuestionIds?.some((id) => String(id) === String(q.questionId)),
  );
  const budget = p.memo?.budget;
  return (
    <div className="mt-[calc(14*var(--r))] grid gap-[calc(12*var(--r))]">
      <Link to={backTo} className={`${button} justify-self-start`}>
        <NavigationArrow /> 가상 고객 목록
      </Link>
      <section className={`${panel} grid gap-[calc(10*var(--r))] p-[calc(15*var(--r))]`}>
        <div className="flex flex-wrap items-center gap-x-[calc(24*var(--r))] gap-y-[calc(10*var(--r))]">
          <div className="grid min-w-0 flex-[1_1_14rem] grid-cols-[auto_minmax(0,1fr)] items-center gap-[calc(12*var(--r))]">
            <Avatar persona={p} size={68} />
            <div>
              <h2 className="text-[length:calc(max(18px,calc(22*var(--r)))*var(--sona-font-scale))] leading-tight font-bold wrap-anywhere break-keep">
                {p.name}
              </h2>
              <p className={muted}>
                {[p.age != null && `${p.age}세`, p.sex].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <div className="flex min-w-0 flex-[1_1_14rem] items-center justify-between gap-[calc(12*var(--r))]">
            <div className="min-w-0">
              <Fact label={`Q1~Q${questions.length} 결과`}>
                <ResultDots answers={p.answers} questions={questions} />
              </Fact>
            </div>
            <div className="min-w-max shrink-0 text-right">
              <strong className="text-[length:calc(max(22px,calc(30*var(--r)))*var(--sona-font-scale))] leading-tight text-(color:--color-link) tabular-nums">
                {p.correctCount}
              </strong>
              <span className={muted}> / {questions.length}문항 정답</span>
              {p.criticalCount > 0 && (
                <div className="[&>span]:rounded-[calc(7*var(--r))]">
                  <Pill tone="result-critical" className="report-answer-badge result-critical">
                    치명적 오답 {p.criticalCount}개
                  </Pill>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,19rem),1fr))] items-center gap-x-[calc(24*var(--r))] gap-y-[calc(10*var(--r))] border-t border-(--color-border) pt-[calc(8*var(--r))]">
          <div className="grid grid-cols-2 gap-x-[calc(12*var(--r))] gap-y-[calc(5*var(--r))]">
            <Fact label="연령대">{ageLabel(p.ageGroup)}</Fact>
            <Fact label="가구 형태">{householdLabel(p.household)}</Fact>
            <Fact label="학력">{p.education ?? '—'}</Fact>
            <Fact label="직업">{p.occupation ?? '—'}</Fact>
          </div>
          <div className="grid grid-cols-3 gap-[calc(6*var(--r))]">
            <Fact label="금융지식" emphasized>
              {literacyLabel(p.financialLiteracy)}
              {p.finScore != null && ` (점수 ${p.finScore})`}
            </Fact>
            <Fact label="메모 한도" emphasized>
              {budget != null ? `${budget.toLocaleString()}자` : '기록 없음'}
            </Fact>
            <Fact label="꼼꼼함" emphasized>
              {p.diligence != null ? Number(p.diligence).toFixed(2) : '—'}
            </Fact>
          </div>
        </div>
      </section>
      <div className="grid gap-[calc(12*var(--r))] lg:grid-cols-2">
        <section className={`${panel} p-[calc(18*var(--r))]`}>
          <h2 className="mb-[calc(8*var(--r))] text-[length:calc(15*var(--r)*var(--sona-font-scale))] font-semibold">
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
              <p
                className={`mt-[calc(6*var(--r))] text-[length:calc(13*var(--r)*var(--sona-font-scale))] ${muted}`}
              >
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
          <h2 className="mb-[calc(8*var(--r))] text-[length:calc(15*var(--r)*var(--sona-font-scale))] font-semibold">
            어려워서 가려진 용어
          </h2>
          {p.maskedTerms?.length ? (
            <>
              <div className="flex flex-wrap gap-[calc(6*var(--r))]">
                {p.maskedTerms.map((t) => (
                  <span
                    key={t}
                    className="rounded-[calc(7*var(--r))] bg-(--color-disabled-bg) px-[calc(10*var(--r))] py-[calc(3*var(--r))] text-[length:calc(13*var(--r)*var(--sona-font-scale))]"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <p
                className={`mt-[calc(8*var(--r))] text-[length:calc(13*var(--r)*var(--sona-font-scale))] ${muted}`}
              >
                금융지식 수준에 따라 이해하기 어려운 용어는 마스킹(□□) 처리돼요.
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
          className={`flex flex-wrap items-center gap-[calc(8*var(--r))] text-[length:calc(13*var(--r)*var(--sona-font-scale))] ${muted}`}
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
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-[calc(10*var(--r))] text-[length:calc(13*var(--r)*var(--sona-font-scale))]">
            <Bar value={(p.memo.length / budget) * 100} label="기억할 수 있는 양 중 사용한 비율" />
            <span className={`tabular-nums ${muted}`}>
              기억할 수 있는 양 {budget.toLocaleString()}자 중 {p.memo.length.toLocaleString()}자
              사용
            </span>
          </div>
        )}
        <div
          className="relative rounded-[calc(12*var(--r))] border border-[#efe3a6] bg-[#fff9db] py-[calc(12*var(--r))] pr-[calc(18*var(--r))] pl-[calc(44*var(--r))] text-[length:calc(14.5*var(--r)*var(--sona-font-scale))] leading-[calc(30*var(--r))] before:absolute before:inset-y-0 before:left-[calc(30*var(--r))] before:w-px before:bg-[#f2b8b5]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(transparent 0 calc(29*var(--r)), #efe3a6 calc(29*var(--r)) calc(30*var(--r)))',
            backgroundPosition: '0 calc(12*var(--r))',
          }}
        >
          {lines.length ? (
            <ol>
              {lines.map((line, i) => {
                // 이 줄을 보고 답한 문항: 줄을 옅게 칠하고, 그 문항의 정답 숫자만 진하게
                const used = evidence?.get(i + 1) ?? [];
                return (
                  <li
                    key={i}
                    className={`relative ${used.length ? '-mx-[calc(6*var(--r))] rounded-[calc(6*var(--r))] bg-[#fff1a6] px-[calc(6*var(--r))]' : ''}`}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -left-[calc(36*var(--r))] w-[calc(22*var(--r))] text-right text-[length:calc(12*var(--r)*var(--sona-font-scale))] text-[#c9a227]"
                    >
                      {i + 1}
                    </span>
                    {markSegments(line, memoKeys(used)).map((part, j) =>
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
                    {used.length > 0 && (
                      <span className="ml-[calc(6*var(--r))] inline-block rounded-[calc(4*var(--r))] bg-[#c9a227] px-[calc(5*var(--r))] align-middle text-[length:calc(11*var(--r)*var(--sona-font-scale))] leading-[calc(18*var(--r))] font-semibold text-white">
                        문항 {used.map((q) => q.number).join('·')}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className={muted}>메모가 없어요.</p>
          )}
        </div>
        <div
          className={`grid gap-[calc(6*var(--r))] text-[length:calc(13*var(--r)*var(--sona-font-scale))] ${muted}`}
        >
          {evidence ? (
            <>
              <p className="flex items-center gap-[calc(8*var(--r))] text-(color:--color-text)">
                <span
                  aria-hidden="true"
                  className="size-[calc(12*var(--r))] shrink-0 rounded-full bg-[#fff1a6]"
                />
                참고 내용 — 응답 과정에서 참고한 정보
              </p>
              <p className="flex items-center gap-[calc(8*var(--r))] text-(color:--color-text)">
                <span
                  aria-hidden="true"
                  className="size-[calc(12*var(--r))] shrink-0 rounded-full bg-[#ffd84d]"
                />
                핵심 정보 — 답변에 직접 활용한 정보
              </p>
              <p>참고 내용이 없는 문항은 추론에 기반한 응답일 수 있습니다.</p>
            </>
          ) : (
            '이 실험은 답할 때 본 메모 줄 기록이 없어 표시하지 않아요. 메모에 없는 내용은 기억하지 못한 것으로 봐요.'
          )}
        </div>
        {p.memo?.firstImpression && (
          <p className="text-[length:calc(14*var(--r)*var(--sona-font-scale))]">
            <b>첫인상</b> <span className={muted}>“{p.memo.firstImpression}”</span>
          </p>
        )}
      </section>
      <section className={`${panel} min-w-0 p-[calc(18*var(--r))]`}>
        <h2 className={`${cardTitle} mb-[calc(8*var(--r))]`}>문항별 답</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[calc(720*var(--r))] table-fixed border-collapse text-left text-[length:calc(14*var(--r)*var(--sona-font-scale))]">
            <colgroup>
              <col className="w-[9%]" />
              <col className="w-[13%]" />
              <col className="w-[13%]" />
              <col className="w-[15%]" />
              <col />
            </colgroup>
            <thead
              className={`bg-(--color-background) text-[length:calc(13*var(--r)*var(--sona-font-scale))] ${muted}`}
            >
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
                const result = a && answerResult(a);
                return (
                  <tr
                    key={q.questionId}
                    className="border-b border-(--color-border) align-top wrap-anywhere break-keep"
                  >
                    <th
                      scope="row"
                      className="py-[calc(10*var(--r))] pr-[calc(6*var(--r))] pl-[calc(12*var(--r))] font-normal"
                    >
                      <Link
                        className="text-(color:--color-link) hover:underline"
                        to={paths.question(q.questionId)}
                      >
                        <span className="whitespace-nowrap">Q{q.number}</span> {q.title ?? ''}
                      </Link>
                    </th>
                    <td className="px-[calc(12*var(--r))] py-[calc(10*var(--r))]">
                      {a?.selectedOptionText ?? '응답 없음'}
                    </td>
                    <td className="px-[calc(12*var(--r))] py-[calc(10*var(--r))]">
                      {q.correctAnswer ?? '—'}
                    </td>
                    <td className="px-[calc(12*var(--r))] py-[calc(10*var(--r))] whitespace-nowrap [&>span]:rounded-[calc(7*var(--r))]">
                      {result ? (
                        <Pill
                          tone={`result-${result}`}
                          className={`report-answer-badge result-${result}`}
                        >
                          {resultLabel[result]}
                        </Pill>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-[calc(12*var(--r))] py-[calc(10*var(--r))] text-[length:calc(13*var(--r)*var(--sona-font-scale))] leading-relaxed">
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
