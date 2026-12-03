import FigmaImage from '@/components/FigmaImage';
import clayArrow from '@/assets/figma-icons/comparison-arrow.png';
import './experimentComparison.css';

const card = 'comparison-panel min-w-0';
const heading = 'text-[length:calc(18*var(--review-pixel))] font-semibold';
const responseTypes = [
  { key: 'correctCount', label: '정답', dot: 'bg-(--color-correct)' },
  { key: 'incorrectCount', label: '오답', dot: 'bg-(--color-incorrect)' },
  { key: 'undeterminedCount', label: '판단 불가', dot: 'bg-amber-600' },
];

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? `${value.toLocaleString('ko-KR')}개` : null;
}

function versionLabel(roundNumber) {
  return `V${roundNumber} ${roundNumber === 1 ? '원본' : '수정'}`;
}

export function ComparisonSummary({ baseline, target }) {
  const numeric = baseline.rates && target.rates;
  const metric = numeric ? '치명적 오답' : '오답 응답';
  const types = numeric
    ? [
        { key: 'correctCount', label: '정답', dot: 'bg-(--color-correct)' },
        { key: 'incorrectCount', label: '일반 오답', dot: 'bg-(--color-incorrect)' },
        { key: 'criticalCount', label: '치명적 오답', dot: 'bg-(--color-critical)' },
      ]
    : responseTypes;
  return (
    <div className="grid gap-[calc(18*var(--review-pixel))] md:grid-cols-[378fr_584fr]">
      <section className="comparison-panel comparison-panel-metric min-h-[calc(193*var(--review-pixel))] min-w-0 px-[calc(20*var(--review-pixel))] py-[calc(14*var(--review-pixel))]">
        <h2 className={heading}>{metric} 변화</h2>
        <div className="mt-[calc(24*var(--review-pixel))] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-[calc(24*var(--review-pixel))]">
          {[baseline, target].map(({ roundNumber, incorrectCount, criticalCount }, index) => (
            <div key={roundNumber} className={index ? 'col-start-3 row-start-1' : ''}>
              <p className="text-[length:calc(14*var(--review-pixel))]">
                V{roundNumber} {metric} 수
              </p>
              <p className="mt-1 font-bold">
                {count(numeric ? criticalCount : incorrectCount) ? (
                  <span className="text-[length:calc(44*var(--review-pixel))] leading-tight wrap-anywhere tabular-nums">
                    {count(numeric ? criticalCount : incorrectCount)}
                  </span>
                ) : (
                  '집계 없음'
                )}
              </p>
            </div>
          ))}
          <FigmaImage
            src={clayArrow}
            alt="에서"
            className="col-start-2 row-start-1 mt-[calc(16*var(--review-pixel))] h-[calc(32*var(--review-pixel))] w-[calc(40*var(--review-pixel))] object-contain"
          />
        </div>
        {numeric && (
          <p className="mt-2 text-[length:calc(14*var(--review-pixel))] text-(color:--color-body)">
            차이 {target.criticalCount - baseline.criticalCount}건
          </p>
        )}
      </section>
      <section
        className={`${card} px-[calc(19*var(--review-pixel))] py-[calc(14*var(--review-pixel))]`}
      >
        <h2 className={`${heading} text-(color:--color-hover)`} id="response-distribution">
          응답 분포
        </h2>
        <table
          aria-labelledby="response-distribution"
          className="mt-[calc(6*var(--review-pixel))] w-full table-fixed text-[length:calc(14*var(--review-pixel))] text-(color:--color-sub-text)"
        >
          <thead className="border-b border-(--color-selected) text-[length:calc(13*var(--review-pixel))]">
            <tr>
              <th
                scope="col"
                className="py-[calc(4*var(--review-pixel))] pl-[calc(18*var(--review-pixel))] text-left font-medium"
              >
                분류
              </th>
              <th scope="col" className="font-medium">
                {versionLabel(baseline.roundNumber)}
              </th>
              <th scope="col" className="font-medium text-(color:--color-link)">
                {versionLabel(target.roundNumber)}
              </th>
              {numeric && (
                <th scope="col" className="font-medium">
                  비율 변화
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {types.map(({ key, label, dot }) => (
              <tr key={key}>
                <th
                  scope="row"
                  className="py-[calc(5*var(--review-pixel))] pl-[calc(7*var(--review-pixel))] text-left font-normal"
                >
                  <span
                    aria-hidden="true"
                    className={`mr-[calc(9*var(--review-pixel))] inline-block size-[calc(7*var(--review-pixel))] rounded-full ${dot}`}
                  />
                  {label}
                </th>
                <td className="text-center text-[length:calc(16*var(--review-pixel))] font-semibold">
                  {count(baseline[key]) ?? '집계 없음'}
                  {numeric && <small className="block">({baseline.rates[key].toFixed(1)}%)</small>}
                </td>
                <td className="text-center text-[length:calc(16*var(--review-pixel))] font-semibold text-(color:--color-link)">
                  {count(target[key]) ?? '집계 없음'}
                  {numeric && <small className="block">({target.rates[key].toFixed(1)}%)</small>}
                </td>
                {numeric && (
                  <td className="text-center font-semibold tabular-nums">
                    {(target.rates[key] - baseline.rates[key] >= 0 ? '+' : '') +
                      (target.rates[key] - baseline.rates[key]).toFixed(1)}
                    %p
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function RowResult({ result }) {
  if (!result) return '비교 결과를 확인할 수 없어요.';
  const { before, after, label } = result;
  return (
    <>
      {label && (
        <p
          data-tone={label === '오해 해소' ? 'mist' : undefined}
          className={`sona-clay mx-auto mb-[calc(6*var(--review-pixel))] grid min-h-[calc(31*var(--review-pixel))] max-w-[calc(114*var(--review-pixel))] place-items-center rounded-[calc(11*var(--review-pixel))] font-medium ${label === '오해 해소' ? '' : 'comparison-badge-taupe'}`}
        >
          {label}
        </p>
      )}
      <p
        aria-label={result.metric ?? '오답·판단 불가 비율'}
        className={`font-semibold tabular-nums ${label === '오해 해소' ? 'text-(color:--color-correct-text)' : 'text-(color:--color-text)'}`}
      >
        {Number.isFinite(before) && Number.isFinite(after) ? (
          <>
            {/* 정답률인지 오답률인지 화면에서 바로 알 수 있게 (이슈 #121) */}
            <span className="block text-[length:calc(13*var(--review-pixel))] font-normal text-(color:--color-sub-text)">
              오답률
            </span>
            {`${before}% → ${after}%`}
          </>
        ) : (
          '비율을 확인할 수 없어요.'
        )}
      </p>
    </>
  );
}

export function ClauseComparison({ baseline, target, rows }) {
  const headingCell =
    'comparison-heading-cell sticky top-0 z-10 bg-(--color-selected) px-[calc(16*var(--review-pixel))] py-[calc(9*var(--review-pixel))] text-left font-semibold text-(color:--color-text)';
  const cell =
    'px-[calc(16*var(--review-pixel))] py-[calc(18*var(--review-pixel))] align-top wrap-anywhere whitespace-pre-line';
  return (
    <section
      className={`${card} mt-[calc(16*var(--review-pixel))] px-[calc(17*var(--review-pixel))] pt-[calc(15*var(--review-pixel))] pb-[calc(10*var(--review-pixel))]`}
    >
      <h2
        className={`${heading} mb-[calc(11*var(--review-pixel))] pl-[calc(2*var(--review-pixel))] text-(color:--color-hover)`}
        id="clause-comparison"
      >
        조항별 수정 전후 비교
      </h2>
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="clause-comparison"
        className="sona-scrollbar h-[calc(262*var(--review-pixel))] overflow-auto overscroll-contain rounded-[calc(6*var(--review-pixel))] focus-visible:outline-2 focus-visible:outline-(--color-primary)"
      >
        <table
          aria-labelledby="clause-comparison"
          className="w-full min-w-[550px] table-fixed border-separate border-spacing-0 text-[length:calc(14*var(--review-pixel))] leading-[1.5] text-(color:--color-sub-text) lg:min-w-0"
        >
          <colgroup>
            <col className="w-[10%]" />
            <col className="w-[27%]" />
            <col className="w-[44%]" />
            <col className="w-[19%]" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={headingCell}>
                위치
              </th>
              <th scope="col" className={headingCell}>
                수정 전 (V{baseline.roundNumber})
              </th>
              <th scope="col" className={headingCell}>
                수정 후 (V{target.roundNumber})
              </th>
              <th scope="col" className={`${headingCell} text-center`}>
                결과 (오답률)
              </th>
            </tr>
          </thead>
          <tbody>
            {rows?.length ? (
              rows.map((row) => (
                <tr
                  key={JSON.stringify([row.questionId, row.clauseId])}
                  className="h-[calc(114*var(--review-pixel))] [&:not(:last-child)>*]:border-b [&:not(:last-child)>*]:border-(--color-selected)"
                >
                  <th scope="row" className={`${cell} text-left font-medium`}>
                    {row.page == null ? '페이지 없음' : `p.${row.page}`}
                    <br />
                    {row.clause || '조항 없음'}
                  </th>
                  <td className={cell}>
                    <p className="border-r border-(--color-selected) pr-[calc(8*var(--review-pixel))]">
                      {row.before || '등록 원문을 확인할 수 없어요.'}
                    </p>
                  </td>
                  <td className={`${cell} text-(color:--color-hover)`}>
                    {row.after || '등록 원문을 확인할 수 없어요.'}
                  </td>
                  <td className={`${cell} text-center`}>
                    <RowResult result={row.result} />
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className={cell}>
                  비교할 조항의 등록 원문과 결과를 확인할 수 없어요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
