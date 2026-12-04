import { Link } from 'react-router';
import guideIcon from '@/assets/analysis-report/clay-report-guide.png';
import pdfIcon from '@/assets/analysis-report/clay-pdf-download.png';
import ReviewWorkflowSteps from '@/components/layout/ReviewWorkflowSteps';

/** 같은 검수에 완료된 실험이 둘 이상일 때 기존 버전 이동을 제공한다. */
function VersionSelect({ versions, reviewId, experimentId, onSelect }) {
  const options = (versions ?? [])
    .filter(
      (version) => String(version.reviewId) === String(reviewId) && version.status === 'COMPLETED',
    )
    .sort((a, b) => a.roundNumber - b.roundNumber);
  if (options.length < 2) return null;

  return (
    <label className="inline-flex min-w-0">
      <span className="sr-only">리포트 버전</span>
      <select
        className="report-select report-version-select"
        value={String(experimentId)}
        onChange={(event) => onSelect(event.target.value)}
      >
        {options.map((version) => (
          <option key={version.experimentId} value={String(version.experimentId)}>
            V{version.roundNumber} {version.roundNumber === 1 ? '원본' : '수정'}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function ReportHeader({
  report,
  versionSelection,
  uploadPath,
  revisionPath,
  onHowTo,
  onCompare,
  onDownload,
  downloadDisabled,
  downloading,
}) {
  const version = report?.roundNumber;
  const action = 'report-header-action sona-clay workflow-control workflow-press';

  return (
    <header className="report-heading">
      <div className="report-context">
        <div className="report-title-row">
          <h1 className="report-title">
            {version && <span className="sr-only">V{version} </span>}
            분석 리포트
            {version && (
              <span className="report-version" aria-hidden="true">
                V{version}
              </span>
            )}
          </h1>
          <VersionSelect {...versionSelection} />
        </div>
      </div>
      {report && (
        <div className="report-header-tools">
          <div className="report-header-guide">
            <button
              type="button"
              className="report-header-action report-header-guide-button workflow-control"
              aria-describedby="report-guide-tooltip"
              onClick={onHowTo}
            >
              <span className="report-header-action-icon" aria-hidden="true">
                <img src={guideIcon} alt="" />
              </span>
              이 리포트 읽는 법
            </button>
            <span id="report-guide-tooltip" className="report-header-guide-tooltip" role="tooltip">
              <span>클릭하면 리포트 이용 가이드가 열립니다.</span>
            </span>
          </div>
          <div className="report-steps">
            <ReviewWorkflowSteps current={version > 1 ? '12' : '08'} />
          </div>
          <div className="report-header-actions">
            <div className="report-header-action-groups">
              <div className="report-header-action-group">
                {revisionPath ? (
                  <Link className={action} data-action="revision" to={revisionPath}>
                    수정 제안 보기
                  </Link>
                ) : (
                  <button
                    type="button"
                    className={action}
                    data-action="revision"
                    disabled
                    title="오답 응답이 없어요."
                  >
                    수정 제안 보기
                  </button>
                )}
                <Link className={action} data-action="upload" to={uploadPath}>
                  수정 문서 등록
                </Link>
              </div>
              <div className="report-header-action-group report-header-action-results">
                <button type="button" className={action} data-action="compare" onClick={onCompare}>
                  실험 결과 비교
                </button>
                <button
                  type="button"
                  className={action}
                  data-action="pdf"
                  disabled={downloadDisabled}
                  aria-busy={downloading}
                  onClick={onDownload}
                >
                  <span className="inline-flex items-center gap-[calc(6*var(--r))]">
                    <span className="report-header-action-icon" aria-hidden="true">
                      <img src={pdfIcon} alt="" />
                    </span>
                    {downloading ? 'PDF 생성 중' : 'PDF 다운로드'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

const tabs = [
  ['', '요약'],
  ['questions', '문항별 상세'],
  ['segments', '고객 유형별'],
  ['personas', '전체 페르소나'],
];

export function ReportTabs({ current, to }) {
  return (
    <nav className="report-tabs" aria-label="리포트 탭">
      {tabs.map(([key, label]) => (
        <Link
          key={key}
          to={to(key)}
          className="report-tab"
          aria-current={current === key ? 'page' : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
