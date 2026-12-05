import { useEffect, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import {
  RevisionBackLink,
  RevisionComparison,
  RevisionNotice,
  RevisionQuestionList,
  RevisionReconnecting,
} from '@/components/revisions/DocumentRevisionContent';
import '@/components/revisions/revision.css';
import { useDocumentRevision } from '@/hooks/useDocumentRevision';
import { useReconnecting } from '@/hooks/statusPolling';
import { reportRoute } from './analysisReportState';
import { reviewHomeRoute } from './reviewHomeState';

function DocumentRevision({
  reviewId,
  experimentId,
  questionId,
  search,
  mock,
  scenario,
  homePath,
  getReportPath,
}) {
  const revision = useDocumentRevision({
    reviewId,
    experimentId,
    mock,
    scenario,
    reportSource: ['08', '12'].includes(search.get('from')),
    personaSource: search.get('personaSource') === '1',
    personaScenario: search.get('personaScenario'),
  });
  const { context } = revision;
  // 만드는 중 목록 조회의 일시 오류: 2분까지 목록·비교 화면을 두고 다시 연결 안내만 보여 준다
  const { reconnecting } = useReconnecting(context);
  const contextLost = context.isError && !reconnecting;
  const heading = useRef(null);
  const basePath = `/reviews/${encodeURIComponent(reviewId)}/experiments/${encodeURIComponent(experimentId)}/revision`;
  const query = search.toString();
  const suffix = query ? `?${query}` : '';
  const source = search.get('from');
  const reportSource = source === '08' || source === '12' ? source : null;
  const reportPath = getReportPath?.({ reviewId, experimentId, reportSource });
  const questions = context.data?.questions;
  const listPath = `${basePath}${suffix}`;
  const showComparison =
    !contextLost &&
    context.data?.available &&
    questions?.some((question) => question.questionId === questionId);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [questionId]);

  return (
    <ReviewWorkspaceLayout
      homePath={homePath}
      headerAction={false}
      activeSection="report"
      workflowStep="09"
      contentClassName="revision-detail-content"
      scrollContent
    >
      <div className="revision-detail-column">
        <h1 ref={heading} tabIndex={-1} className="report-page-title focus:outline-none">
          {questionId ? 'AI 수정 제안' : '수정할 문항 선택'}
        </h1>
        <p className="report-page-description">
          {questionId
            ? '기존 설명문, 관련 약관, 검증 문항의 오답 분석을 바탕으로 작성한 제안입니다.'
            : '수정할 문항을 선택하면 해당 질문과 관련된 설명문·약관 근거를 확인할 수 있습니다.'}
        </p>
        <div
          key={questionId ?? 'list'}
          className={`mt-[calc(24*var(--review-pixel))] ${questionId ? (showComparison ? 'revision-detail-column' : 'revision-detail-scroll') : 'revision-detail-column'}`}
          tabIndex={questionId && !showComparison ? 0 : undefined}
        >
          {reconnecting && context.data && <RevisionReconnecting />}
          {contextLost || !context.data ? (
            <RevisionNotice query={context} reconnecting={reconnecting} />
          ) : !context.data.available ? (
            <p role="status" className="text-(color:--color-sub-text)">
              이 실험의 수정 제안을 확인할 수 없어요.
            </p>
          ) : questionId ? (
            showComparison ? (
              <RevisionComparison revision={revision} questionId={questionId} />
            ) : (
              <p role="status" className="text-(color:--color-sub-text)">
                이 실험에서 해당 문항을 찾을 수 없어요.
              </p>
            )
          ) : (
            <RevisionQuestionList
              revision={revision}
              questions={questions}
              getQuestionPath={(id) => `${basePath}/${encodeURIComponent(id)}${suffix}`}
            />
          )}
        </div>
        <RevisionBackLink
          to={questionId ? listPath : reportPath}
          tone="primary"
          className="py-[calc(32*var(--review-pixel))]"
        >
          {questionId ? '← 검증 문항 목록으로' : '← 분석 리포트로'}
        </RevisionBackLink>
      </div>
    </ReviewWorkspaceLayout>
  );
}

export default function DocumentRevisionPage(props) {
  const { reviewId, experimentId, questionId } = useParams();
  const [search] = useSearchParams();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const scenario = mock ? search.get('scenario') : null;
  const reportSource = ['08', '12'].includes(search.get('from'));
  return (
    <DocumentRevision
      key={JSON.stringify([
        reviewId,
        experimentId,
        mock,
        scenario,
        reportSource,
        search.get('personaSource'),
        search.get('personaScenario'),
      ])}
      {...{ reviewId, experimentId, questionId, search, mock, scenario }}
      homePath={reviewHomeRoute(mock, search)}
      getReportPath={(scope) => reportRoute({ ...scope, search })}
      {...props}
    />
  );
}
