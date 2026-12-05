import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import ReviewPreviousStep from '@/components/layout/ReviewPreviousStep';
import ReviewSteps from '@/components/layout/ReviewSteps';
import {
  PersonaConfirmation,
  PersonaOptionsPanel,
  personaCard,
} from '@/components/personas/PersonaConfiguration';
import { ReviewProgressBar, ReviewProgressCopy } from '@/components/progress/ReviewProgress';
import {
  approveNumericQuestion,
  getNumericReview,
  isNumericRunActive,
  numericQuestionsFor,
  numericSearch,
  retryNumericRun,
  settleNumericRun,
  startNumericRun,
  selectNumericAnswer,
} from '@/api/mocks/numericReview';
import { getMockQuestionReview } from '@/api/mocks/questionSelection';
import { mockPersonaCatalog } from '@/api/mocks/personaCatalog';
import ApprovalLogout from '@/components/layout/ApprovalLogout';
import {
  ApprovalDetail,
  ApprovalQuestionList,
  MissingApprovalDialog,
  approvalAction,
  approvalFooter,
  approvalGrid,
  approvalPanel,
} from './QuestionApprovalPage';
import { missingApprovalQuestions, nextApprovalAction } from './questionApprovalState';
import { getPersonaPanel, togglePersonaId } from './personaConfigurationState';
import { workflowMotionAllowed } from './workflowMotion';

const numericAction =
  'workflow-control workflow-press inline-flex items-center justify-center rounded-lg sona-primary px-4 py-2 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)';
const secondary =
  'workflow-control workflow-press inline-flex items-center rounded-lg border border-(--color-border) bg-(--color-surface) px-4 py-2 text-(color:--color-link) hover:bg-(--color-selected)';
const panel = personaCard + ' min-w-0 bg-(--color-surface) p-[calc(18*var(--review-pixel))]';
const questionStep = '05 검증 질문 선택';
const approvalStep = '06 검증 문항 승인';
const personaStep = '07 페르소나 실험';
const optionErrors = {
  options: '선택지는 정확히 3개여야 해요.',
  optionIds: '같은 선택지가 중복되었어요.',
  number: '각 선택지에 숫자와 단위를 입력해 주세요.',
  units: '세 선택지의 단위를 같게 맞춰 주세요.',
  questionUnit: '문항에 지정된 단위로 입력해 주세요.',
  range: '이 문항 유형에서 허용되는 수치 범위와 정수 여부를 확인해 주세요.',
  duplicateChoice: '표기가 달라도 같은 숫자는 한 번만 사용할 수 있어요.',
  reference: '기준 정답이 유효한 선택지와 일치해야 해요.',
  correctCount: '정답은 반드시 하나만 지정해 주세요.',
  grades: '세 선택지의 채점 유형을 확인해 주세요.',
  direction: '검토 필요. 소비자 혜택 방향을 확인한 뒤 승인할 수 있어요.',
  evidence: '약관 근거와 기준답안을 먼저 확인해 주세요.',
};
const executionLabels = {
  MISSING_RESPONSE: '응답 누락',
  INVALID_OPTION: '존재하지 않는 선택지',
  PARSE_ERROR: '응답 해석 실패',
  DUPLICATE_RESPONSE: '중복 응답',
  API_ERROR: '요청 실패',
  TIMEOUT: '시간 초과',
  UNAPPROVED_QUESTION: '승인 또는 채점 기준 없음',
  UNEXPECTED_RESPONSE: '예상하지 않은 응답',
};
const mockFaults = {
  missing: 'MISSING_RESPONSE',
  duplicate: 'DUPLICATE_RESPONSE',
  timeout: 'TIMEOUT',
  invalid: 'INVALID_OPTION',
  parse: 'PARSE_ERROR',
  request: 'API_ERROR',
};
const personas = getPersonaPanel(mockPersonaCatalog);

function Approval({ review, reviewId, paths, refresh, navigate, hideCases }) {
  const questions = numericQuestionsFor(review);
  const labels = getMockQuestionReview(reviewId, 'numeric')?.questions ?? [];
  const [selected, setSelected] = useState(null);
  const [missing, setMissing] = useState(false);
  const [changedApprovals, setChangedApprovals] = useState(() => new Set());
  const current = questions.find(({ questionId }) => questionId === selected) ?? questions[0];
  const metadata = labels.find((row) => row.questionId === current?.questionId);
  const active = isNumericRunActive(review);
  const allApproved = questions.length > 0 && questions.every((item) => item.approved);
  const showCompletion = allApproved && selected === null;
  if (!current) return <Empty to={paths.questions}>먼저 검증 질문을 선택하고 확정해 주세요.</Empty>;

  const list = questions.map((item) => ({
    questionId: item.questionId,
    title: item.title ?? '직접 작성 질문',
    status: item.approved ? 'APPROVED' : 'SELECTED',
  }));
  const item = {
    questionText: current.questionText ?? metadata?.questionText,
    sourceType: current.sourceType ?? metadata?.sourceType,
    aiReferenceAnswer: current.recommendedOptionId,
    referenceAnswerReason: current.evidence,
    evidences: [
      {
        filename: current.source,
        clauseNumber: current.clause,
        clauseTitle: current.clauseTitle,
        sourcePage: current.page,
      },
      ...(current.caseTitle && !hideCases
        ? [{ caseTitle: current.caseTitle, evidenceText: current.misconception }]
        : []),
    ],
  };
  const missingQuestions = missingApprovalQuestions(list);

  function moveNext() {
    const id = nextApprovalAction(list, current.questionId);
    if (id != null) setSelected(id);
    else if (allApproved) setSelected(null);
    else setMissing(true);
  }

  return (
    <>
      <div className={approvalGrid}>
        <ApprovalQuestionList
          questions={list}
          currentId={showCompletion ? null : current.questionId}
          onSelect={setSelected}
        />
        <section
          key={showCompletion ? 'completed' : current.questionId}
          tabIndex={0}
          className={
            'approval-content-scroll' +
            (showCompletion || !current.options ? ' ' + approvalPanel + ' p-6' : '')
          }
          aria-label="숫자 선택지 및 기준 정답"
        >
          {showCompletion ? (
            <div className="workflow-swap px-[calc(4*var(--review-pixel))] py-[calc(10*var(--review-pixel))]">
              <p className="text-sm font-medium text-(color:--color-correct-text)">승인 완료</p>
              <h2 className="mt-[calc(34*var(--review-pixel))] text-[length:calc(28*var(--review-pixel)*var(--sona-font-scale))] font-semibold">
                선택한 문항을 모두 승인했어요.
              </h2>
              <p className="mt-[calc(36*var(--review-pixel))] text-(color:--color-sub-text)">
                승인한 기준답안으로 페르소나의 응답을 채점해요.
              </p>
              <p className="mt-3 text-(color:--color-sub-text)">
                문항을 다시 선택하면 승인한 기준답안과 약관 근거를 확인할 수 있어요.
              </p>
            </div>
          ) : current.options ? (
            <ApprovalDetail
              key={current.questionId}
              item={item}
              options={current.options.map(({ id, label }, index) => ({
                value: id,
                label: ['A', 'B', 'C'][index] + '. ' + label,
              }))}
              answer={current.correctOptionId}
              disabled={active}
              onAnswer={(id) => {
                if (current.approved && id !== current.correctOptionId) {
                  setChangedApprovals((previous) => new Set(previous).add(current.questionId));
                }
                selectNumericAnswer(reviewId, current.questionId, id);
                refresh();
              }}
            >
              {review.runs[1] && !active && (
                <p className="mt-2 text-sm text-(color:--color-sub-text)">
                  이미 시작한 실험과 해당 재실험은 당시 승인본을 사용해요.
                </p>
              )}
              {current.approvalIssue && (
                <p
                  className="mt-2 rounded-lg bg-[#fff7ed] px-3 py-2 text-sm text-[#9a3412]"
                  role="alert"
                >
                  {optionErrors[current.approvalIssue] ?? '선택지 구성을 확인해 주세요.'}
                </p>
              )}
            </ApprovalDetail>
          ) : (
            <>
              {item.questionText && (
                <h2 className="text-[length:calc(19*var(--review-pixel)*var(--sona-font-scale))] font-medium wrap-anywhere">
                  {item.questionText}
                </h2>
              )}
              <p role="status" className="mt-3">
                기준 정답과 약관 근거 확인이 필요해요. 근거와 선택지 채점 기준이 확인된 문항으로
                실험할 수 있어요.
              </p>
            </>
          )}
        </section>
      </div>
      <footer className={approvalFooter}>
        <p className="flex min-h-[calc(38*var(--review-pixel))] min-w-0 basis-full items-center justify-center text-center text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] text-(color:--color-link) sm:flex-1">
          {showCompletion
            ? '모든 문항의 기준답안이 승인되었습니다.'
            : current.approved
              ? '이 문항의 기준답안이 승인되었습니다.'
              : changedApprovals.has(current.questionId)
                ? '기준답안이 변경되었습니다. 변경된 답안을 다시 승인해 주세요.'
                : current.correctOptionId !== current.recommendedOptionId
                  ? '응답과 근거를 확인하셨나요? 선택한 답변을 검토한 뒤 승인해 주세요.'
                  : 'AI가 추천한 답안과 근거를 검토한 후 적절한 답안을 선택하여 승인해 주세요.'}
        </p>
        {allApproved ? (
          <button
            type="button"
            data-tone="primary"
            className={approvalAction + ' min-w-[calc(194*var(--review-pixel))]'}
            onClick={() => navigate(paths.personas, { viewTransition: workflowMotionAllowed() })}
          >
            페르소나 선택으로
          </button>
        ) : (
          <>
            <button
              type="button"
              data-tone="primary"
              className={approvalAction + ' min-w-[calc(152*var(--review-pixel))]'}
              disabled={current.approved || active || Boolean(current.approvalIssue)}
              onClick={() => {
                const saved = approveNumericQuestion(reviewId, current.questionId);
                const savedQuestions = numericQuestionsFor(saved);
                if (
                  !savedQuestions.find((question) => question.questionId === current.questionId)
                    ?.approved
                ) {
                  refresh();
                  return;
                }
                const nextId = nextApprovalAction(list, current.questionId);
                if (nextId != null) setSelected(nextId);
                else if (savedQuestions.every((question) => question.approved)) setSelected(null);
                setChangedApprovals((previous) => {
                  const next = new Set(previous);
                  next.delete(current.questionId);
                  return next;
                });
                refresh();
              }}
            >
              답안 승인
            </button>
            <button
              type="button"
              data-tone="mist"
              className={approvalAction + ' min-w-[calc(152*var(--review-pixel))]'}
              onClick={moveNext}
            >
              다음
            </button>
          </>
        )}
      </footer>
      {missing && missingQuestions.length > 0 && (
        <MissingApprovalDialog
          missing={missingQuestions}
          questions={list}
          onClose={() => setMissing(false)}
          onSelect={setSelected}
        />
      )}
    </>
  );
}

function Empty({ children, to }) {
  return (
    <section className={panel}>
      <p role="status">{children}</p>
      {to && (
        <Link className={secondary + ' mt-3'} to={to}>
          이전 단계로
        </Link>
      )}
    </section>
  );
}

function PersonaSelection({ review, reviewId, paths, params, refresh }) {
  const [selected, setSelected] = useState(() => new Set());
  const [confirm, setConfirm] = useState(false);
  const questions = numericQuestionsFor(review);
  if (review.runs[1])
    return (
      <Run reviewId={reviewId} version={1} run={review.runs[1]} paths={paths} refresh={refresh} />
    );
  if (!questions.length || questions.some((q) => !q.approved))
    return <Empty to={paths.approval}>숫자형 검증 문항을 모두 승인해 주세요.</Empty>;
  const begin = () => {
    const fault = params.get('fault');
    const failure = Object.hasOwn(mockFaults, fault) ? mockFaults[fault] : undefined;
    if (startNumericRun(reviewId, 1, selected, Date.now(), failure)) refresh();
  };
  return (
    <>
      <div className="min-h-0">
        <PersonaOptionsPanel
          personas={personas}
          selected={selected}
          onToggle={(id) => setSelected((previous) => togglePersonaId(previous, id))}
          onSelectAll={(ids) => setSelected((previous) => new Set([...previous, ...ids]))}
          onClear={() => setSelected(new Set())}
          onConfirm={() => setConfirm(true)}
        />
      </div>
      <PersonaConfirmation
        open={confirm}
        count={selected.size}
        questionCount={questions.length}
        ready={selected.size > 0}
        onDismiss={() => setConfirm(false)}
        onStart={begin}
      >
        <ol className="mb-4 max-h-32 [scrollbar-gutter:stable] list-decimal space-y-1 overflow-y-auto pr-(--sona-scroll-gap-compact) pl-5">
          {questions.map((q) => (
            <li key={q.questionId}>{q.questionText}</li>
          ))}
        </ol>
      </PersonaConfirmation>
    </>
  );
}

function Run({ reviewId, version, run, paths, refresh }) {
  const navigate = useNavigate();
  const runAction =
    version === 1 ? 'workflow-control workflow-press sona-clay persona-button' : numericAction;
  useEffect(() => {
    if (run?.status !== 'RUNNING') return undefined;
    const timer = window.setTimeout(
      () => {
        settleNumericRun(reviewId, version);
        refresh();
      },
      Math.max(0, run.duration - (Date.now() - run.startedAt)),
    );
    return () => window.clearTimeout(timer);
  }, [reviewId, version, run, refresh]);

  if (!run) return <Empty to={paths.personas}>먼저 실험 조건을 확인하고 시작해 주세요.</Empty>;
  const done = run.status === 'COMPLETED';
  const failed = run.status === 'FAILED';
  const errors = run.result
    ? [...run.result.records.filter((row) => row.status !== 'SCORED'), ...run.result.systems]
    : [];
  const title = done
    ? version === 2
      ? '페르소나 재실험이 완료됐어요.'
      : '페르소나 실험이 완료됐어요.'
    : failed
      ? '실험 결과를 확인해 주세요.'
      : '페르소나가 질문에 응답하고 있어요.';
  const copy = done
    ? '승인된 선택지 ID로 채점을 완료했어요.'
    : failed
      ? '일부 응답을 정상적으로 채점할 수 없었어요.'
      : '숫자 선택지 응답 생성 → 선택지 기반 자동 채점 → 결과 정리';
  return (
    <section
      className={
        panel +
        (version === 1 ? ' persona-status-card' : '') +
        ' min-h-[calc(276*var(--review-pixel))] px-[calc(26*var(--review-pixel))] py-[calc(26*var(--review-pixel))]'
      }
      data-state={done ? 'completed' : failed ? 'failed' : undefined}
      aria-label="실험 상태"
    >
      <p
        role="status"
        className={
          'text-sm font-medium ' +
          (done
            ? 'text-(color:--color-correct-text)'
            : failed
              ? 'text-[#b91c1c]'
              : 'text-(color:--color-processing-text)')
        }
      >
        • V{version} {done ? '실험 완료' : failed ? '실험 결과 확인 필요' : '실험 진행 중'}
      </p>
      <ReviewProgressCopy
        activeTitle={title}
        titles={[title]}
        activeDescription={copy}
        descriptions={[copy]}
      />
      <p className="mt-2 text-sm text-(color:--color-sub-text)">
        페르소나 {run.personaIds.length}명 · 문항 {run.questions.length}개 · 예상 응답{' '}
        {run.personaIds.length * run.questions.length}건
      </p>
      {failed ? (
        <div className="mt-3" role="alert">
          <p>
            정상 채점 {run.result.scored}건 · 미완료 {run.result.incomplete}건
          </p>
          <ul className="mb-3">
            {errors.map((row, index) => (
              <li key={index}>
                {row.questionId ? 'Q' + row.questionId + ' · ' : ''}
                {executionLabels[row.status] ?? row.status}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className={runAction}
            data-tone="primary"
            onClick={() => {
              retryNumericRun(reviewId, version);
              refresh();
            }}
          >
            다시 시도
          </button>
        </div>
      ) : (
        <ReviewProgressBar label="실험 진행률" value={done ? 100 : undefined} smooth />
      )}
      {done && (
        <button
          type="button"
          className={runAction + ' mt-4'}
          data-tone="primary"
          onClick={() =>
            navigate(paths.report(version), { viewTransition: workflowMotionAllowed() })
          }
        >
          분석 리포트 보기
        </button>
      )}
    </section>
  );
}

export default function NumericMockWorkflow({ section }) {
  const location = useLocation();
  const { reviewId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [review, setReview] = useState(() => getNumericReview(reviewId));
  const refresh = () => setReview(getNumericReview(reviewId));
  const root = '/reviews/' + reviewId + '/experiments';
  const paths = {
    questions: '/questions/' + reviewId + numericSearch,
    approval: '/approval/' + reviewId + numericSearch,
    personas: '/personas/' + reviewId + numericSearch,
    report: (v, tail = '') => root + '/' + v + '/report' + tail + numericSearch,
  };
  const headings = {
    approval: [
      '검증 문항 승인',
      'AI가 제안한 기준답안과 약관 근거를 확인한 뒤 문항별로 승인하세요.',
    ],
    personas: [
      review.runs[1] ? '페르소나 실험 진행' : '실험 페르소나 선택',
      review.runs[1]
        ? '선택한 페르소나별 응답을 생성하고 담당자 기준답안과 비교해요.'
        : '보험상품 이해도 검증에 참여할 페르소나를 선택해 주세요.',
    ],
  };
  const [heading, description] = headings[section];
  const selecting = section === 'personas' && !review.runs[1];
  const previous =
    section === 'approval'
      ? [paths.questions, '검증 질문 선택']
      : selecting
        ? [paths.approval, '검증 문항 승인']
        : null;
  const steps =
    section === 'approval'
      ? [questionStep, approvalStep, '07 페르소나 선택']
      : [approvalStep, personaStep, '08 분석 리포트'];
  let content;
  if (section === 'approval')
    content = (
      <Approval
        {...{ review, reviewId, paths, refresh, navigate }}
        hideCases={params.get('caseEvidence') === 'none'}
      />
    );
  if (section === 'personas')
    content = <PersonaSelection {...{ review, reviewId, paths, params, refresh }} />;
  return (
    <ReviewWorkspaceLayout
      homePath="/reviews?mock=1"
      headerAction={
        section === 'personas' && review.runs[1]?.status === 'COMPLETED' ? false : undefined
      }
      headerStart={
        previous && (
          <ReviewPreviousStep
            to={previous[0]}
            destination={previous[1]}
            state={
              location.state?.resumedReviewId === String(reviewId) ? location.state : undefined
            }
          />
        )
      }
      sidebarStyle={section === 'approval' ? 'clay' : undefined}
      sidebarFooter={section === 'approval' ? <ApprovalLogout mock /> : undefined}
      alignWorkflowHeading
      contentClassName={
        section === 'approval'
          ? 'question-approval workflow-enter'
          : 'persona-workspace workflow-enter'
      }
    >
      <header
        className={
          section === 'approval'
            ? 'approval-heading review-design-heading'
            : 'persona-page-heading review-design-heading'
        }
      >
        <div>
          <h1 className="text-[length:calc(32*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(45*var(--review-pixel))] font-semibold">
            {heading}
          </h1>
          {description && (
            <p className="text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(23*var(--review-pixel))] text-(color:--color-sub-text)">
              {description}
            </p>
          )}
        </div>
        <div className="review-design-steps">
          <ReviewSteps
            steps={steps}
            current={section === 'approval' ? approvalStep : personaStep}
            clay
          />
        </div>
      </header>
      <div
        className={'flex min-w-0 flex-col ' + (section === 'approval' ? 'approval-workarea' : '')}
      >
        {content}
      </div>
    </ReviewWorkspaceLayout>
  );
}
