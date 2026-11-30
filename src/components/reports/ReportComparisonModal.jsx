import { useEffect, useRef, useState } from 'react';
import { useReportVersions } from '@/hooks/useReportVersions';
import { comparableReportVersions } from './reportVersions';

const control =
  'rounded-lg border px-3 py-3 text-sm focus-visible:outline-2 focus-visible:outline-[#0067ac]';
export default function ReportComparisonModal({ report, mock, scenario, onClose }) {
  const dialog = useRef(null);
  const [selection, setSelection] = useState(null);
  const versions = useReportVersions({ ...report, mock, scenario });
  const candidates = comparableReportVersions(versions.data?.versions ?? [], report);
  const selected = selection ?? String(candidates[0]?.experimentId ?? '');
  const valid = candidates.some((v) => String(v.experimentId) === selected);
  useEffect(() => {
    const previous = document.activeElement;
    const element = dialog.current;
    element.showModal();
    return () => {
      element.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      aria-labelledby="comparison-title"
      aria-describedby="comparison-notice"
      className="fixed inset-0 m-auto w-[min(560px,calc(100vw-32px))] rounded-[14px] border border-[#e2e8f0] bg-white p-6 font-['Pretendard',sans-serif] text-[#172b4d] shadow-xl backdrop:bg-[#172b4d]/30"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="comparison-title" className="text-xl font-medium">
          실험 비교할 버전 선택
        </h2>
        <button type="button" className={`${control} border-[#e2e8f0]`} onClick={onClose}>
          닫기
        </button>
      </div>
      <div className="mt-7 grid grid-cols-[1fr_auto_1fr] items-end gap-3">
        <div>
          <p className="mb-2 text-sm text-[#64748b]">현재 버전</p>
          <div className={`${control} border-[#e2e8f0] bg-[#f7f9fc]`}>V{report.roundNumber}</div>
        </div>
        <span className="pb-3" aria-hidden="true">
          ⇄
        </span>
        <label className="min-w-0">
          <span className="mb-2 block text-sm text-[#64748b]">비교할 버전</span>
          <select
            value={selected}
            disabled={!valid || versions.isFetching}
            onChange={(e) => setSelection(e.target.value)}
            className={`${control} w-full border-[#0067ac] text-[#0067ac] disabled:border-[#e2e8f0] disabled:bg-[#f7f9fc] disabled:text-[#64748b]`}
          >
            {!candidates.length && <option value="">선택 가능한 버전 없음</option>}
            {candidates.map((v) => (
              <option key={v.experimentId} value={v.experimentId}>
                V{v.roundNumber}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div
        id="comparison-notice"
        className="mt-4 text-sm text-[#64748b]"
        role={versions.isError ? 'alert' : 'status'}
      >
        {versions.isPending
          ? '비교 가능한 버전을 불러오고 있어요.'
          : versions.isError
            ? '비교 가능한 버전 목록을 불러오지 못했어요.'
            : !versions.data?.supported
              ? '완료 실험 버전 목록 조회 연동이 필요해요.'
              : candidates.length
                ? '현재 버전보다 이전인 버전만 비교할 수 있어요.'
                : report.roundNumber === 1
                  ? 'V1보다 이전 버전이 없어 비교할 수 없습니다.'
                  : `V${report.roundNumber}보다 이전에 완료된 유효한 버전이 없어 비교할 수 없습니다.`}
        {versions.isError && (
          <button
            type="button"
            className="ml-2 underline"
            disabled={versions.isFetching}
            onClick={() => void versions.refetch()}
          >
            다시 시도
          </button>
        )}
      </div>
      <p className="mt-3 text-sm text-[#64748b]" role="status">
        실험 비교 화면은 준비 중이에요.
      </p>
      <div className="mt-5 flex justify-end gap-2 border-t border-[#e2e8f0] pt-4">
        {candidates.length > 0 && (
          <button type="button" className={`${control} border-[#e2e8f0]`} onClick={onClose}>
            닫기
          </button>
        )}
        <button
          type="button"
          disabled
          className={`${control} border-[#0067ac] bg-[#0067ac] font-semibold text-white disabled:cursor-not-allowed disabled:border-[#e2e8f0] disabled:bg-[#e2e8f0] disabled:text-[#64748b]`}
        >
          비교 결과 보기 →
        </button>
      </div>
    </dialog>
  );
}
