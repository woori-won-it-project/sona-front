import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import chevronIcon from '@/assets/review-home/chevron.svg';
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
  return [...earlier, ...later];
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
      className={`${motion ? 'workflow-dialog' : ''} ${panel} m-auto w-[calc(100%-32px)] max-w-[440px] p-5 text-(color:--color-text) backdrop:bg-(--color-text)/40 sm:p-6`}
    >
      <form onSubmit={compare}>
        <h2 id="report-comparison-title" className="text-xl font-semibold">
          실험 비교할 버전 선택
        </h2>
        <div className="mt-5 grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-3 text-sm">
          <div>
            <p className={`${muted} font-medium`}>현재 버전</p>
            <p className="mt-2 flex h-11 items-center rounded-lg border border-(--color-border) bg-(--color-background) px-3.5 font-semibold tabular-nums">
              V{report.roundNumber}
            </p>
          </div>
          <label className={`${muted} min-w-0 font-medium`}>
            비교할 버전
            <span className="relative mt-2 block">
              <select
                name="comparisonExperimentId"
                disabled={!versions.length || list.isFetching || list.isError}
                className="block h-11 w-full cursor-pointer appearance-none rounded-lg border border-(--color-control-border) bg-(--color-surface) pr-10 pl-3.5 font-semibold text-(color:--color-text) tabular-nums hover:bg-(--color-background) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--color-primary)"
              >
                {!versions.length && <option value="">선택 가능한 버전 없음</option>}
                {versions.map((version) => (
                  <option key={version.experimentId} value={version.experimentId}>
                    V{version.roundNumber}
                  </option>
                ))}
              </select>
              <img
                src={chevronIcon}
                alt=""
                className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 rotate-90"
              />
            </span>
          </label>
        </div>
        <p className={`${muted} mt-3 text-sm`} role={list.isError ? 'alert' : 'status'}>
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
        <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-(--color-border) pt-4">
          <button type="button" className={button} onClick={dismiss}>
            닫기
          </button>
          <button
            type="submit"
            className={primary}
            disabled={!versions.length || list.isFetching || list.isError}
          >
            비교 결과 보기 <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>
    </dialog>
  );
}
