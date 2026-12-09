import FigmaImage from '@/components/FigmaImage';
import clayArrow from '@/assets/figma-icons/comparison-arrow.png';
import './experimentComparison.css';
import { reportResultColorVariables } from './reportResultColors';

const card = 'comparison-panel min-w-0';
const heading = 'text-[length:calc(18*var(--review-pixel)*var(--sona-font-scale))] font-semibold';
const responseTypes = [
  { key: 'correctCount', label: '정답', dot: 'bg-(--report-result-correct)' },
  { key: 'incorrectCount', label: '오답', dot: 'bg-(--report-result-wrong)' },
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
  const metric = '전체 오답';
  const wrongCount = ({ incorrectCount, criticalCount }) =>
    Number.isSafeInteger(incorrectCount) && (!numeric || Number.isSafeInteger(criticalCount))
      ? incorrectCount + (numeric ? criticalCount : 0)
      : null;
  const before = wrongCount(baseline);
  const after = wrongCount(target);
  const types = numeric
    ? [
        { key: 'correctCount', label: '정답', dot: 'bg-(--report-result-correct)' },
        { key: 'incorrectCount', label: '일반 오답', dot: 'bg-(--report-result-wrong)' },
        { key: 'criticalCount', label: '치명적 오답', dot: 'bg-(--report-result-critical)' },
      ]
    : responseTypes;
  return (
    <div
      className="grid gap-[calc(18*var(--review-pixel))] md:grid-cols-[378fr_584fr]"
      style={reportResultColorVariables}
    >
      <section
        className={`comparison-panel comparison-panel-metric min-h-[calc(193*var(--review-pixel))] min-w-0 px-[calc(20*var(--review-pixel))] py-[calc(14*var(--review-pixel))] ${numeric ? 'flex flex-col' : ''}`}
      >
        <h2 className={heading}>{metric} 변화</h2>
        <div className="mt-[calc(24*var(--review-pixel))] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-[calc(24*var(--review-pixel))]">
          {[baseline, target].map(({ roundNumber }, index) => (
            <div key={roundNumber} className={index ? 'col-start-3 row-start-1' : ''}>
              <p className="text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))]">
                V{roundNumber} {metric} 수
              </p>
              <p className="mt-1 font-bold">
                {count(index ? after : before) ? (
                  <span className="text-[length:calc(44*var(--review-pixel)*var(--sona-font-scale))] leading-tight wrap-anywhere tabular-nums">
                    {count(index ? after : before)}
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
        {before != null && after != null && (
          <div className="mt-auto flex justify-end pt-2">
            <p className="rounded-full bg-(--color-secondary-hover) px-[calc(9*var(--review-pixel))] text-[length:calc(12*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(21*var(--review-pixel))] text-(color:--color-body) shadow-[0_1px_2px_#29405712,inset_0_1px_0_#ffffffa6]">
              차이{' '}
              <strong className="text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] font-bold tabular-nums">
                {after - before}건
              </strong>
            </p>
          </div>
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
          className="mt-[calc(6*var(--review-pixel))] w-full table-fixed text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] text-(color:--color-sub-text)"
        >
          <thead className="border-b border-(--color-selected) text-[length:calc(13*var(--review-pixel)*var(--sona-font-scale))]">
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
                <td className="text-center text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] font-semibold">
                  {count(baseline[key]) ?? '집계 없음'}
                </td>
                <td className="text-center text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] font-semibold text-(color:--color-link)">
                  {count(target[key]) ?? '집계 없음'}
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

function isValidErrorRate(rate) {
  return Number.isFinite(rate) && rate >= 0 && rate <= 100;
}

/** 오답률이 이만큼(%p) 미만으로 오르면 실험마다 생기는 흔들림으로 보고 '오해 증가'라 하지 않는다 */
const SMALL_RISE = 10;

function getClauseBadge(before, after) {
  if (before === after) return { tone: 'unchanged', text: '개선 없음' };
  if (after > before) {
    return after - before < SMALL_RISE - 1e-9
      ? { tone: 'unchanged', text: '변동 적음' }
      : { tone: 'worse', text: '오해 증가' };
  }
  if (after === 0) return { tone: 'resolved', text: '개선 완료' };
  return { tone: 'improved', text: '일부 개선' };
}

function RowResult({ result }) {
  if (!result) return '비교 결과를 확인할 수 없어요.';
  const { before, after, label } = result;
  const hasRates = isValidErrorRate(before) && isValidErrorRate(after);
  const badge = hasRates ? getClauseBadge(before, after) : null;
  return (
    <>
      {badge && (
        <p
          data-result={badge.tone}
          className="comparison-result-badge sona-clay mx-auto mb-[calc(6*var(--review-pixel))] grid min-h-[calc(31*var(--review-pixel))] max-w-[calc(114*var(--review-pixel))] place-items-center rounded-[calc(11*var(--review-pixel))] font-medium"
        >
          {badge.text}
        </p>
      )}
      <p
        aria-label={result.metric ?? '오답·판단 불가 비율'}
        className={`font-semibold tabular-nums ${label === '오해 해소' ? 'text-(color:--color-correct-text)' : 'text-(color:--color-text)'}`}
      >
        {Number.isFinite(before) && Number.isFinite(after) ? (
          <>
            {/* 정답률인지 오답률인지 화면에서 바로 알 수 있게 (이슈 #121) */}
            <span className="block text-[length:calc(13*var(--review-pixel)*var(--sona-font-scale))] font-normal text-(color:--color-sub-text)">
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
    'comparison-heading-cell grid content-center bg-(--color-selected) px-[calc(16*var(--review-pixel))] py-[calc(9*var(--review-pixel))] font-semibold text-(color:--color-text)';
  const cell =
    'px-[calc(16*var(--review-pixel))] py-[calc(18*var(--review-pixel))] align-top wrap-anywhere whitespace-pre-line';
  return (
    <section
      className={`${card} comparison-clause-panel mt-[calc(16*var(--review-pixel))] px-[calc(17*var(--review-pixel))] pt-[calc(15*var(--review-pixel))] pb-[calc(10*var(--review-pixel))]`}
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
        className="comparison-clause-region overflow-x-auto rounded-[calc(6*var(--review-pixel))] focus-visible:outline-2 focus-visible:outline-(--color-primary) lg:overflow-visible"
      >
        <table
          aria-labelledby="clause-comparison"
          role="table"
          className="comparison-clause-table w-full min-w-[550px] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] leading-[1.5] text-(color:--color-sub-text) lg:min-w-0"
        >
          <thead role="rowgroup" className="comparison-clause-head sona-scrollbar">
            <tr role="row">
              <th role="columnheader" scope="col" className={`${headingCell} text-center`}>
                위치
              </th>
              <th role="columnheader" scope="col" className={`${headingCell} text-left`}>
                수정 전 (V{baseline.roundNumber})
              </th>
              <th role="columnheader" scope="col" className={`${headingCell} text-left`}>
                수정 후 (V{target.roundNumber})
              </th>
              <th role="columnheader" scope="col" className={`${headingCell} text-center`}>
                결과 (오답률)
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup" tabIndex={0} className="comparison-clause-body sona-scrollbar">
            {rows?.length ? (
              rows.map((row) => (
                <tr
                  role="row"
                  key={JSON.stringify([row.questionId, row.clauseId])}
                  className="min-h-[calc(114*var(--review-pixel))] [&:not(:last-child)>*]:border-b [&:not(:last-child)>*]:border-(--color-selected)"
                >
                  <th role="rowheader" scope="row" className={`${cell} text-center font-medium`}>
                    {row.page == null ? '페이지 없음' : `p.${row.page}`}
                    <br />
                    {row.clause || '조항 없음'}
                  </th>
                  <td role="cell" className={`${cell} text-left`}>
                    {row.before || '등록 원문을 확인할 수 없어요.'}
                  </td>
                  {row.revised === false ? (
                    // 수정 제안을 받았지만 수정본에서 바뀐 곳을 찾지 못한 문항도 오답률 비교는 보여 준다
                    <td role="cell" className={`${cell} text-left`}>
                      수정본에서 바뀐 곳을 찾지 못했어요.
                    </td>
                  ) : (
                    <td role="cell" className={`${cell} text-left text-(color:--color-hover)`}>
                      {row.after || '등록 원문을 확인할 수 없어요.'}
                    </td>
                  )}
                  <td role="cell" className={`${cell} text-center`}>
                    <RowResult result={row.result} />
                  </td>
                </tr>
              ))
            ) : (
              <tr role="row">
                <td role="cell" colSpan={4} aria-colspan={4} className={`${cell} col-span-full`}>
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
