import FigmaImage from '@/components/FigmaImage';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import chevronIcon from '@/assets/review-home/chevron.svg';
import clayArrow from '@/assets/figma-icons/arrow-back-dark.png';
import beigeArrow from '@/assets/figma-icons/arrow-right.png';
import { useReportVersions } from '@/hooks/useReportVersions';
import { comparisonReportVersions, reportComparisonRoute } from '@/pages/analysisReportState';
import { closeWorkflowDialog } from '@/pages/workflowMotion';
import { availableReportVersions, comparableReportVersions } from './reportVersions';

function getCandidates(entries, report) {
  const available = availableReportVersions(entries ?? [], report);
  const earlier = comparableReportVersions(available, report).reverse();
  const later = comparisonReportVersions({ ...report, versions: available })
    .filter((version) => version.roundNumber > report.roundNumber)
    .reverse();
  // 재실험이면 기준 실험(수정 제안을 받은 회차)을 맨 앞에 둬 기본으로 고른다.
  // V1 에서 다시 재실험한 V5 를 바로 앞 V4 와 비교하면 수정 제안과 상관없는 비교가 된다
  const parentId = (entries ?? []).find(
    (entry) => String(entry?.experimentId) === String(report.experimentId),
  )?.parentExperimentId;
  const candidates = [...earlier, ...later];
  const parent = candidates.find(
    (v) => parentId != null && String(v.experimentId) === String(parentId),
  );
  return parent ? [parent, ...candidates.filter((v) => v !== parent)] : candidates;
}

export default function ReportComparisonModal({
  report,
  mock,
  scenario,
  search,
  onClose,
  styles,
  motion,
}) {
  const { panel, muted, button, primary } = styles;
  const dialog = useRef(null);
  const submitting = useRef(false);
  const navigate = useNavigate();
  const list = useReportVersions({
    ...report,
    mock,
    scenario,
    personaSource: search.get('personaSource') === '1',
    personaScenario: search.get('personaScenario'),
  });
  const versions = getCandidates(list.data?.versions, report);

  useEffect(() => {
    const previous = document.activeElement;
    const element = dialog.current;
    element.showModal();
    return () => {
      element.close();
      if (!motion) previous?.focus();
    };
  }, [motion]);

  const dismiss = () => {
    if (motion) void closeWorkflowDialog(dialog.current, onClose);
    else onClose();
  };

  async function compare(event) {
    event.preventDefault();
    if (submitting.current || list.isFetching || list.isError) return;
    const id = new FormData(event.currentTarget).get('comparisonExperimentId');
    if (!id) return;
    submitting.current = true;
    try {
      const fresh = await list.refetch({ cancelRefetch: false });
      if (!fresh.isSuccess || !dialog.current?.open) return;
      const selected = getCandidates(fresh.data?.versions, report).find(
        (version) => String(version.experimentId) === id,
      );
      if (!selected) return;
      const currentIsBaseline = report.roundNumber < selected.roundNumber;
      onClose();
      navigate(
        reportComparisonRoute({
          ...report,
          experimentId: currentIsBaseline ? selected.experimentId : report.experimentId,
          baselineExperimentId: currentIsBaseline ? report.experimentId : selected.experimentId,
          returnToBaseline: currentIsBaseline,
          search,
        }),
      );
    } finally {
      submitting.current = false;
    }
  }

  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        if (motion) event.preventDefault();
        dismiss();
      }}
      aria-labelledby="report-comparison-title"
      className={`${motion ? 'workflow-dialog' : ''} ${panel} m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[calc(440*var(--r))] overflow-y-auto p-[calc(22*var(--r))] text-(color:--color-text) backdrop:bg-(--color-text)/40`}
    >
      <form onSubmit={compare} className="flex min-h-[calc(210*var(--r))] flex-col">
        <h2
          id="report-comparison-title"
          className="text-[length:calc(20*var(--r)*var(--sona-font-scale))] font-semibold"
        >
          실험 비교할 버전 선택
        </h2>
        <div className="mt-[calc(22*var(--r))] grid grid-cols-2 gap-[calc(12*var(--r))] text-[length:calc(14*var(--r)*var(--sona-font-scale))]">
          <div>
            <p className={`${muted} font-medium`}>현재 버전</p>
            <p
              data-tone="mist"
              className="sona-clay mt-[calc(8*var(--r))] flex min-h-[calc(38*var(--r))] items-center rounded-[calc(12*var(--r))] px-[calc(12*var(--r))] font-semibold tabular-nums"
            >
              V{report.roundNumber}
            </p>
          </div>
          <label className={`${muted} min-w-0 font-medium`}>
            비교할 버전
            <span className="relative mt-[calc(8*var(--r))] block">
              <select
                name="comparisonExperimentId"
                data-tone="mist"
                disabled={!versions.length || list.isFetching || list.isError}
                className="sona-clay block min-h-[calc(38*var(--r))] w-full cursor-pointer appearance-none rounded-[calc(12*var(--r))] pr-[calc(36*var(--r))] pl-[calc(12*var(--r))] font-semibold text-(color:--color-text) tabular-nums focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--color-primary) disabled:cursor-not-allowed disabled:text-(color:--color-sub-text)"
              >
                {!versions.length && <option value="">선택 가능한 버전 없음</option>}
                {versions.map((version) => (
                  <option key={version.experimentId} value={version.experimentId}>
                    V{version.roundNumber}
                  </option>
                ))}
              </select>
              <FigmaImage
                src={chevronIcon}
                alt=""
                className="pointer-events-none absolute top-1/2 right-[calc(12*var(--r))] size-[calc(16*var(--r))] -translate-y-1/2 rotate-90"
              />
            </span>
          </label>
        </div>
        <p
          className={`${muted} my-[calc(12*var(--r))] text-[length:calc(14*var(--r)*var(--sona-font-scale))]`}
          role={list.isError ? 'alert' : 'status'}
        >
          {list.isPending
            ? '비교 가능한 버전을 불러오고 있어요.'
            : list.isError
              ? '비교 가능한 버전 목록을 불러오지 못했어요.'
              : !list.data?.supported
                ? '이 리포트의 비교 대상 목록을 확인할 수 없어요.'
                : !versions.length &&
                  '비교할 수 있는 실험 결과가 아직 없어요. 재실험을 진행한 후 결과를 비교해 주세요.'}
          {list.isError && (
            <button
              type="button"
              className="ml-2 underline"
              disabled={list.isFetching}
              onClick={() => void list.refetch()}
            >
              다시 시도
            </button>
          )}
        </p>
        <div className="mt-auto flex flex-wrap justify-end gap-[calc(10*var(--r))] pt-[calc(12*var(--r))]">
          <button type="button" className={button} onClick={dismiss}>
            닫기
          </button>
          <button
            type="submit"
            className={primary}
            disabled={!versions.length || list.isFetching || list.isError}
          >
            비교 결과 보기{' '}
            <FigmaImage
              src={versions.length && !list.isFetching && !list.isError ? beigeArrow : clayArrow}
              width={22}
              height={18}
              alt=""
              className="relative -top-[calc(1*var(--r))] h-[calc(18*var(--r))] w-[calc(22*var(--r))] shrink-0 rotate-180 object-contain"
            />
          </button>
        </div>
      </form>
    </dialog>
  );
}
