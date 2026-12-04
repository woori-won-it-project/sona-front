import { useEffect, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import {
  RevisionBackLink,
  RevisionComparison,
  RevisionNotice,
  RevisionQuestionList,
} from '@/components/revisions/DocumentRevisionContent';
import '@/components/revisions/revision.css';
import { useDocumentRevision } from '@/hooks/useDocumentRevision';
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
    !context.isError &&
    context.data?.available &&
    questions?.some((question) => question.questionId === questionId);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [questionId]);

  return (
    <ReviewWorkspaceLayout
      homePath={homePath}
      reportPath={reportPath}
      activeSection="report"
      workflowStep="09"
      contentClassName={questionId ? 'revision-detail-content' : undefined}
      scrollContent
    >
      <div
        className={
          questionId
            ? 'revision-detail-column lg:-mt-[calc(3*var(--review-pixel))]'
            : 'lg:-mt-[calc(3*var(--review-pixel))]'
        }
      >
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-[length:calc(35*var(--review-pixel))] leading-[calc(41*var(--review-pixel))] font-semibold focus:outline-none"
        >
          {questionId ? 'AI 수정 제안' : '수정할 문항 선택'}
        </h1>
        <p
          className={`mt-[calc(11*var(--review-pixel))] text-[length:calc(16*var(--review-pixel))] text-(color:--color-sub-text) ${questionId ? 'leading-[calc(20*var(--review-pixel))]' : 'leading-[calc(24*var(--review-pixel))]'}`}
        >
          {questionId
            ? '기존 설명문, 관련 약관, 검증 문항의 오답 분석을 바탕으로 작성한 제안입니다.'
            : '수정할 문항을 선택하면 해당 질문과 관련된 설명문·약관 근거를 확인할 수 있습니다.'}
        </p>
        <div
          key={questionId ?? 'list'}
          className={`mt-[calc(24*var(--review-pixel))] ${questionId ? (showComparison ? 'revision-detail-column' : 'revision-detail-scroll') : ''}`}
          tabIndex={questionId && !showComparison ? 0 : undefined}
        >
          {context.isError || !context.data ? (
            <RevisionNotice query={context} />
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
        {questionId ? (
          <RevisionBackLink
            to={listPath}
            tone="primary"
            className="pt-[calc(12*var(--review-pixel))] pb-[calc(32*var(--review-pixel))]"
          >
            ← 검증 문항 목록으로
          </RevisionBackLink>
        ) : (
          <RevisionBackLink to={reportPath} tone="primary">
            ← 분석 리포트로
          </RevisionBackLink>
        )}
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
