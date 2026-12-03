import { Link } from 'react-router';
import ReviewWorkflowSteps from '@/components/layout/ReviewWorkflowSteps';
import { kstDate } from '@/utils/serverTime';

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
        className="report-version-select"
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
}) {
  const version = report?.roundNumber;
  const date = report && kstDate(report.createdAt);
  const action = 'report-header-action sona-clay workflow-press';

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
        {report && (
          <ul className="report-experiment-info" aria-label="실험 정보">
            <li>가상 고객 {report.summary.personaCount}명</li>
            <li>{report.summary.questionCount}문항 · 3지선다</li>
            {date && <li>{date} 실험</li>}
          </ul>
        )}
      </div>
      {report && (
        <div className="report-header-tools">
          <div className="report-steps">
            <ReviewWorkflowSteps current={version > 1 ? '12' : '08'} />
          </div>
          <div className="report-header-actions">
            <button type="button" className={action} data-action="guide" onClick={onHowTo}>
              이 리포트 읽는 법
            </button>
            <button type="button" className={action} data-action="compare" onClick={onCompare}>
              실험 결과 비교
            </button>
            <Link className={action} data-action="upload" to={uploadPath}>
              수정 문서 등록
            </Link>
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
          </div>
        </div>
      )}
    </header>
  );
}

const tabs = [
  ['', '요약'],
  ['questions', '문항별'],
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
