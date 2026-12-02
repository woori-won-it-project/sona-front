import { useEffect, useRef, useState } from 'react';
import { requiresNumericAnswer } from '@/utils/numericQuestion';
import { Navigate, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import ReviewSteps from '@/components/layout/ReviewSteps';
import ReviewPreviousStep from '@/components/layout/ReviewPreviousStep';
import ReviewSidebarLogout from '@/components/layout/ReviewSidebarLogout';
import documentIcon from '@/assets/question-approval/clay-answer-evidence.png';
import scalesIcon from '@/assets/question-approval/clay-dispute-evidence.png';
import {
  ApprovalAnswerOptions,
  ApprovalQuestionCard,
  ApprovalSource,
} from '@/components/question-approval/ApprovalCards';
import './numericApproval.css';
import { useQuestionApproval } from '@/hooks/useQuestionApproval';
import { questionApprovalMockContext } from '@/api/mocks/questionApproval';
import { questionTypes } from './questionSelectionState';
import {
  answerOptions,
  canCompleteApproval,
  isReferenceAnswer,
  missingApprovalQuestions,
  nextApprovalAction,
} from './questionApprovalState';
import { closeWorkflowDialog } from './workflowMotion';
import { resumePath } from './reviewHomeState';

const steps = ['05 검증 질문 선택', '06 검증 문항 승인', '07 페르소나 선택'];
const lookupError = '검증 문항을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
const discardMessage = '저장하지 않은 답안 변경이 있어요. 변경 내용을 버리고 이동할까요?';
const action = 'approval-action sona-clay workflow-control workflow-press';
const titleOf = (question) => question.title || question.questionText;
const retryClass = 'mt-2 text-(color:--color-link) underline disabled:opacity-50';

export function ApprovalQuestionList({ questions, currentId, disabled, onSelect }) {
  return (
    <aside className="approval-paper approval-list min-w-0" aria-labelledby="selected-questions">
      <h2
        id="selected-questions"
        className="text-[length:calc(18*var(--review-pixel))] leading-[calc(27*var(--review-pixel))] font-semibold"
      >
        선택한 문항
      </h2>
      <ul className="mt-[calc(15*var(--review-pixel))] space-y-[calc(10*var(--review-pixel))] overflow-y-auto">
        {questions.map((question, index) => {
          const approved = question.status === 'APPROVED';
          const current = currentId === question.questionId;
          return (
            <li key={question.questionId}>
              <button
                type="button"
                aria-current={current ? 'true' : undefined}
                disabled={disabled}
                onClick={() => onSelect(question.questionId)}
                className="approval-list-item workflow-control flex w-full flex-col items-start gap-[calc(7*var(--review-pixel))] text-left focus-visible:-outline-offset-2"
              >
                <span
                  className="w-full text-[length:calc(17*var(--review-pixel))] leading-[calc(20*var(--review-pixel))] font-semibold wrap-anywhere"
                  title={titleOf(question)}
                >
                  <span className="sr-only">문항 {index + 1} · </span>
                  {titleOf(question)}
                </span>
                <span
                  className="approval-status sona-clay"
                  data-tone={approved ? 'success' : undefined}
                >
                  <span key={String(approved)} className="workflow-feedback">
                    {approved ? '승인 완료' : '검토 필요'}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

function AnswerEvidence({ item }) {
  const evidences = item.evidences ?? [];
  const documents = evidences.filter(
    (entry) =>
      entry.documentId != null || entry.clauseId != null || entry.filename || entry.clauseNumber,
  );
  const cases = evidences.filter(
    (entry) => entry.disputeCaseId != null || entry.caseChunkId != null || entry.caseTitle,
  );
  const sources = documents.map((entry, index) => ({
    id: entry.evidenceId ?? index,
    fields: [
      ['파일명', entry.filename],
      ['조항 번호', entry.clauseNumber],
      ['조항명', entry.clauseTitle],
      ['페이지', entry.sourcePage == null ? null : 'PDF p.' + entry.sourcePage],
    ].filter(([, value]) => value),
  }));

  return (
    <div className="approval-paper approval-evidence">
      <div className="approval-evidence-copy">
        {(item.referenceAnswerReason || documents.length > 0 || cases.length === 0) && (
          <section aria-labelledby="answer-evidence">
            <h3 id="answer-evidence">
              <img src={documentIcon} alt="" width={32} height={32} />
              답안 근거
            </h3>
            {item.referenceAnswerReason && (
              <p className="approval-answer-copy">{item.referenceAnswerReason}</p>
            )}
            {documents.map((entry, index) =>
              entry.evidenceText ? (
                <p key={entry.evidenceId ?? index}>{entry.evidenceText}</p>
              ) : null,
            )}
            {!item.referenceAnswerReason && !documents.length && <p>표시할 답안 근거가 없어요.</p>}
          </section>
        )}
        {cases.length > 0 && (
          <section className="approval-case" aria-labelledby="case-evidence">
            <h3 id="case-evidence">
              <img src={scalesIcon} alt="" width={32} height={32} />
              분쟁사례 추천 근거
            </h3>
            {cases.map((entry, index) => (
              <div key={entry.evidenceId ?? index}>
                {entry.caseTitle && <p className="font-semibold">{entry.caseTitle}</p>}
                {entry.evidenceText && <p>{entry.evidenceText}</p>}
                {entry.sourceUrl && <p>{entry.sourceUrl}</p>}
              </div>
            ))}
          </section>
        )}
      </div>
      <ApprovalSource sources={sources} />
    </div>
  );
}

function QuestionDetail({ item, answer, disabled, onAnswer }) {
  return (
    <div className="approval-details workflow-swap flex-1">
      <ApprovalQuestionCard source={questionTypes[item.sourceType]} title={item.questionText}>
        <ApprovalAnswerOptions
          options={answerOptions}
          answer={answer}
          recommended={item.aiReferenceAnswer}
          disabled={disabled}
          name="referenceAnswer"
          onAnswer={onAnswer}
        />
      </ApprovalQuestionCard>
      <AnswerEvidence item={item} />
    </div>
  );
}

export function MissingApprovalDialog({ missing, questions, onClose, onSelect }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="missing-title"
      onCancel={(event) => {
        event.preventDefault();
        void closeWorkflowDialog(dialog.current, onClose);
      }}
      className="approval-dialog approval-paper workflow-dialog fixed inset-0 m-auto max-h-[90dvh] w-[calc(480*var(--review-pixel))] max-w-[95vw] overflow-y-auto p-[calc(24*var(--review-pixel))] leading-normal backdrop:bg-slate-900/25"
    >
      <h2 id="missing-title" className="text-[length:calc(24*var(--review-pixel))] font-semibold">
        아직 승인하지 않은 문항이 있어요
      </h2>
      <p className="mt-[calc(8*var(--review-pixel))] text-[length:calc(16*var(--review-pixel))] text-[#64748b]">
        아래 문항을 선택해 답안을 확인하고 승인해 주세요.
      </p>
      <ul className="mt-[calc(20*var(--review-pixel))] space-y-[calc(8*var(--review-pixel))]">
        {missing.map((question) => (
          <li key={question.questionId}>
            <button
              type="button"
              onClick={() => {
                void closeWorkflowDialog(dialog.current, onClose);
                onSelect(question.questionId, { keepDialog: true });
              }}
              className="sona-clay flex min-h-[calc(48*var(--review-pixel))] w-full items-center justify-between gap-[calc(12*var(--review-pixel))] rounded-[calc(12*var(--review-pixel))] px-[calc(14*var(--review-pixel))] text-left"
            >
              <span className="min-w-0 text-[length:calc(16*var(--review-pixel))] font-medium wrap-anywhere">
                문항 {questions.findIndex((item) => item.questionId === question.questionId) + 1} ·{' '}
                {titleOf(question)}
              </span>
              <span className="shrink-0 text-[length:calc(14*var(--review-pixel))]">검토하기</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-[calc(20*var(--review-pixel))] flex justify-end">
        <button
          type="button"
          autoFocus
          onClick={() => void closeWorkflowDialog(dialog.current, onClose)}
          className="sona-clay min-h-[calc(38*var(--review-pixel))] min-w-[calc(85*var(--review-pixel))] rounded-[calc(12*var(--review-pixel))] px-[calc(14*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] font-medium"
          data-tone="mist"
        >
          닫기
        </button>
      </div>
    </dialog>
  );
}

function QuestionApproval({ reviewId, mockContext, homeScenario, personaScenario }) {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState(null);
  const [answers, setAnswers] = useState({});
  const [missing, setMissing] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [showApprovedDetail, setShowApprovedDetail] = useState(false);
  const { review, list, detail, questions, selected, available, busy, perform } =
    useQuestionApproval({ reviewId, mockContext, selectedId });
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const mock = Boolean(mockContext);
  const homeParams = new URLSearchParams(mock ? { mock: '1' } : {});
  if (homeScenario) homeParams.set('scenario', homeScenario);
  const homePath = '/reviews' + (mock ? '?' + homeParams : '');
  const questionParams = new URLSearchParams(mock ? { mock: '1' } : {});
  if (mockContext?.questionScenario) questionParams.set('scenario', mockContext.questionScenario);
  if (homeScenario) questionParams.set('homeScenario', homeScenario);
  const questionPath = '/questions/' + reviewId + (mock ? '?' + questionParams : '');
  const personaParams = new URLSearchParams(
    mock ? { mock: '1', approvalSource: mockContext.source } : {},
  );
  if (mockContext?.scenario) personaParams.set('approvalScenario', mockContext.scenario);
  if (mockContext?.questionScenario)
    personaParams.set('questionScenario', mockContext.questionScenario);
  if (personaScenario) personaParams.set('scenario', personaScenario);
  if (homeScenario) personaParams.set('homeScenario', homeScenario);
  const personaPath = '/personas/' + reviewId + (mock ? '?' + personaParams : '');

  const readOnly = review.data?.currentStep === 'PERSONA_SELECT';
  const questionId = selected?.questionId;
  const item = detail.data;
  const reviewQuestions = questions.map((question) =>
    Object.hasOwn(answers, question.questionId) && question.status === 'APPROVED'
      ? { ...question, status: 'SELECTED' }
      : question,
  );
  const unsupported =
    !mock && reviewQuestions.some(({ questionText }) => requiresNumericAnswer(questionText));
  const unsupportedItem = !mock && requiresNumericAnswer(item?.questionText);
  const allApproved = !unsupported && canCompleteApproval(reviewQuestions);
  const completedPanel = allApproved && !showApprovedDetail;
  const savedApproval = selected?.status === 'APPROVED' && item?.status === 'APPROVED';
  const hasDraft = Object.hasOwn(answers, questionId);
  const answer = answers[questionId] ?? item?.referenceAnswer;
  const canApprove =
    !unsupportedItem &&
    !readOnly &&
    item != null &&
    !detail.isFetching &&
    !detail.isError &&
    (savedApproval ? hasDraft : item.status === 'SELECTED' && selected?.status === 'SELECTED') &&
    isReferenceAnswer(answer);
  const unavailable = busy || review.isFetching || list.isFetching;
  const dirty = Object.keys(answers).length > 0;
  const approvedExit = useRef(false);
  const blocker = useBlocker(() => dirty && !busy && !approvedExit.current);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm(discardMessage)) blocker.proceed();
    else blocker.reset();
  }, [blocker]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function select(id, { keepDialog = false } = {}) {
    setSelectedId(id);
    setShowApprovedDetail(true);
    setFeedback('');
    if (!keepDialog) setMissing(null);
  }

  function next() {
    const id = nextApprovalAction(reviewQuestions, questionId);
    if (id != null) select(id);
    else if (allApproved) setShowApprovedDetail(false);
    else setMissing(missingApprovalQuestions(reviewQuestions));
  }

  function changeAnswer(value) {
    setFeedback('');
    setAnswers((current) => {
      const updated = { ...current };
      if (value === item.referenceAnswer) delete updated[questionId];
      else updated[questionId] = value;
      return updated;
    });
  }

  async function run(action) {
    if (action === 'complete' && !allApproved) return;
    if (action === 'approve' && !canApprove) return;
    if (action === 'back' && dirty) {
      if (!window.confirm(discardMessage)) return;
      approvedExit.current = true;
    }
    setFeedback('');
    if (action === 'complete' && readOnly) {
      navigate(personaPath);
      return;
    }
    try {
      const result = await perform({ action, targetId: questionId, referenceAnswer: answer });
      if (!result || !mounted.current) return;
      if (action === 'back') navigate(questionPath);
      if (action === 'complete') navigate(personaPath);
      if (action === 'approve') {
        setAnswers((current) => {
          const copy = { ...current };
          delete copy[questionId];
          return copy;
        });
        setShowApprovedDetail(
          reviewQuestions.some(
            (question) => question.questionId !== questionId && question.status !== 'APPROVED',
          ),
        );
      }
    } catch (error) {
      approvedExit.current = false;
      if (!mounted.current) return;
      if (error.code === 'QUESTION_NOT_APPROVED') {
        const refreshed = await list.refetch();
        if (!mounted.current) return;
        const ids = Array.isArray(error.details?.questionIds) ? error.details.questionIds : [];
        const unapproved = missingApprovalQuestions(refreshed.data ?? questions, ids);
        if (unapproved.length) setMissing(unapproved);
        else setFeedback('미승인 문항을 확인하지 못했어요. 목록을 다시 확인해 주세요.');
        return;
      }
      const messages = {
        approve: '문항을 승인하지 못했어요. 잠시 후 다시 시도해 주세요.',
        back: '이전 단계로 이동하지 못했어요. 다시 시도해 주세요.',
        complete: '전체 승인을 확인하지 못했어요. 다시 시도해 주세요.',
      };
      setFeedback(
        action === 'approve' && savedApproval && error.code === 'INVALID_QUESTION_STATUS'
          ? '서버에서 승인된 문항의 재승인을 허용하지 않아요.'
          : messages[action],
      );
    }
  }

  if (review.isSuccess && review.isFetchedAfterMount && !review.isFetching && !available && !busy) {
    const path = resumePath(review.data);
    if (path)
      return (
        <Navigate
          replace
          to={path === '/questions/' + reviewId ? questionPath : path + (mock ? '?mock=1' : '')}
        />
      );
  }

  return (
    <ReviewWorkspaceLayout
      homePath={busy ? undefined : homePath}
      sidebarStyle="clay"
      sidebarFooter={
        <ReviewSidebarLogout
          mock={mock}
          disabled={busy}
          onBeforeLogout={() => {
            if (dirty && !window.confirm(discardMessage)) return false;
            approvedExit.current = true;
            return true;
          }}
          onLogoutError={() => {
            approvedExit.current = false;
          }}
        />
      }
      contentClassName="approval-page workflow-enter"
      headerStart={
        <ReviewPreviousStep
          destination="검증 질문 선택"
          disabled={unavailable || !available || readOnly}
          onClick={() => void run('back')}
        />
      }
    >
      <div className="review-design-heading">
        <div>
          <h1 className="review-design-title">검증 문항 승인</h1>
          <p className="review-design-description">
            {unsupported
              ? '서버는 아직 숫자형 문항 승인을 지원하지 않아요. 이전 단계에서 해당 문항을 선택 해제해 주세요.'
              : 'AI가 제안한 기준답안과 약관 근거를 확인한 뒤 문항별로 승인하세요.'}
          </p>
        </div>
        <div className="review-design-steps">
          <ReviewSteps steps={steps} current="06 검증 문항 승인" clay />
        </div>
      </div>

      <div className="mt-[calc(20*var(--review-pixel))] grid min-h-0 gap-[calc(20*var(--review-pixel))] lg:min-h-[calc(432*var(--review-pixel))] lg:grid-cols-[minmax(0,304fr)_minmax(0,656fr)]">
        <ApprovalQuestionList
          questions={reviewQuestions}
          currentId={completedPanel ? null : questionId}
          disabled={busy}
          onSelect={select}
        />
        <section
          aria-label="문항 상세"
          aria-busy={review.isPending || list.isFetching || detail.isFetching || busy}
          className="approval-details"
        >
          {review.isError || list.isError ? (
            <div className="approval-paper flex-1 p-5" role="alert">
              <p>{lookupError}</p>
              <button
                type="button"
                className={retryClass}
                onClick={() => void (review.isError ? review.refetch() : list.refetch())}
              >
                다시 시도
              </button>
            </div>
          ) : review.isPending ||
            (!available && review.isFetching) ||
            (available && list.isPending) ? (
            <p className="approval-paper flex-1 p-5 text-(color:--color-sub-text)" role="status">
              선택한 문항을 불러오는 중이에요.
            </p>
          ) : !available ? (
            <p className="approval-paper flex-1 p-5 text-(color:--color-sub-text)">
              현재 단계에서 문항 승인을 진행할 수 없어요.
            </p>
          ) : questions.length === 0 ? (
            <p className="approval-paper flex-1 p-5 text-(color:--color-sub-text)">
              승인할 문항이 없어요. 이전 단계에서 검증 질문을 선택해 주세요.
            </p>
          ) : completedPanel ? (
            <div className="approval-paper workflow-swap flex-1 px-[calc(28*var(--review-pixel))] py-[calc(36*var(--review-pixel))] leading-normal">
              <p className="text-[length:calc(15*var(--review-pixel))] text-[#16a34a]">승인 완료</p>
              <h2 className="mt-[calc(34*var(--review-pixel))] text-[length:calc(28*var(--review-pixel))] font-semibold">
                선택한 문항을 모두 승인했어요.
              </h2>
              <p className="mt-[calc(44*var(--review-pixel))] text-[length:calc(16*var(--review-pixel))] text-[#64748b]">
                승인한 기준답안으로 페르소나의 응답을 채점해요.
              </p>
              <p className="mt-[calc(23*var(--review-pixel))] text-[length:calc(16*var(--review-pixel))] text-[#64748b]">
                다음 단계에서 실험에 참여할 페르소나를 선택하세요.
              </p>
            </div>
          ) : detail.isError ? (
            <div className="approval-paper flex-1 p-5" role="alert">
              <p>{lookupError}</p>
              <button type="button" className={retryClass} onClick={() => void detail.refetch()}>
                다시 시도
              </button>
            </div>
          ) : item ? (
            <QuestionDetail
              key={item.questionId}
              item={item}
              answer={answer}
              disabled={unavailable || readOnly || detail.isFetching}
              onAnswer={changeAnswer}
            />
          ) : (
            <p className="approval-paper flex-1 p-5 text-(color:--color-sub-text)" role="status">
              문항 상세를 불러오는 중이에요.
            </p>
          )}
        </section>
      </div>

      <footer className="approval-paper approval-actions mt-[calc(26*var(--review-pixel))] flex min-h-[calc(94*var(--review-pixel))] flex-wrap items-start justify-end gap-[calc(8*var(--review-pixel))]">
        <div
          className={`flex min-h-[calc(44*var(--review-pixel))] min-w-0 basis-full flex-col justify-center text-center leading-[normal] text-[#64748b] sm:flex-1 ${allApproved ? 'text-[length:calc(15*var(--review-pixel))]' : 'text-[length:calc(14*var(--review-pixel))]'}`}
        >
          <p
            key={JSON.stringify([completedPanel, savedApproval, hasDraft])}
            className="workflow-feedback"
          >
            {completedPanel
              ? '모든 문항의 기준답안이 승인되었습니다.'
              : savedApproval
                ? hasDraft
                  ? '기준답안이 변경되었습니다. 변경된 답안을 다시 승인해 주세요.'
                  : '이 문항의 기준답안이 승인되었습니다.'
                : hasDraft
                  ? '응답과 근거를 확인하셨나요? 선택한 답변을 검토한 뒤 승인해 주세요.'
                  : 'AI가 생성한 답안을 확인하고, 필요하면 변경한 뒤 승인해 주세요.'}
          </p>
          {feedback && (
            <p role="alert" className="mt-1 text-[#dc2626]">
              {feedback}
            </p>
          )}
        </div>
        {allApproved ? (
          <button
            type="button"
            className={action + ' w-[calc(194*var(--review-pixel))]'}
            data-tone="primary"
            disabled={unavailable || !available || list.isError || review.isError}
            onClick={() => void run('complete')}
          >
            {busy ? '확인 중…' : '페르소나 선택으로'}
          </button>
        ) : (
          <>
            <button
              type="button"
              className={action}
              data-tone="primary"
              disabled={unavailable || !canApprove || list.isError || review.isError}
              onClick={() => void run('approve')}
            >
              {busy ? '처리 중…' : '답안 승인'}
            </button>
            <button
              type="button"
              className={action}
              data-tone="mist"
              disabled={unavailable || !questions.length || list.isError || review.isError}
              onClick={next}
            >
              다음 →
            </button>
          </>
        )}
      </footer>
      {missing?.length > 0 && (
        <MissingApprovalDialog
          missing={missing}
          questions={reviewQuestions}
          onClose={() => setMissing(null)}
          onSelect={select}
        />
      )}
    </ReviewWorkspaceLayout>
  );
}

export default function QuestionApprovalPage() {
  const { reviewId } = useParams();
  const [search] = useSearchParams();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  if (!/^[1-9]\d*$/.test(reviewId ?? '') || !Number.isSafeInteger(Number(reviewId)))
    return <Navigate replace to="/reviews" />;
  const mockContext = mock ? questionApprovalMockContext(search, reviewId) : null;
  return (
    <QuestionApproval
      key={JSON.stringify([reviewId, mockContext])}
      reviewId={reviewId}
      mockContext={mockContext}
      homeScenario={mock ? search.get('homeScenario') : null}
      personaScenario={mock ? search.get('personaScenario') : null}
    />
  );
}
