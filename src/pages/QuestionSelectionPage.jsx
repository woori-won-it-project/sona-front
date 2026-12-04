import wave from '@/assets/question-selection/wave.svg';
import { useEffect, useState } from 'react';
import { useBlocker, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import ReviewSidebarLogout from '@/components/layout/ReviewSidebarLogout';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import ReviewSteps from '@/components/layout/ReviewSteps';
import ApprovalLogout from '@/components/layout/ApprovalLogout';
import QuestionEditor from '@/components/questions/QuestionEditor';
import QuestionList, { QuestionEvidence } from '@/components/questions/QuestionList';
import { useQuestionSelection } from '@/hooks/useQuestionSelection';
import { maxSelectedQuestions, selectionLimitMessage } from './questionSelectionState';
import './questionSelection.css';

const steps = ['04 분석 진행', '05 검증 질문 선택', '06 검증 문항 승인'];
const previewCount = 3;

function SelectedQuestions({ selected }) {
  const [expanded, setExpanded] = useState(false);
  const hasMore = selected.length > previewCount;
  const open = hasMore && expanded;
  return (
    <section
      aria-label="선택한 질문"
      className="min-w-0 flex-1 text-[length:calc(15*var(--q))] leading-[calc(20*var(--q))]"
    >
      <div className="flex flex-wrap items-center gap-x-[calc(10*var(--q))]">
        <p aria-live="polite" className="font-medium">
          선택한 질문{' '}
          <span key={selected.length} className="workflow-feedback inline-block tabular-nums">
            {selected.length}개
          </span>
        </p>
        {hasMore && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls="selected-questions"
            onClick={() => setExpanded(!expanded)}
            className="font-semibold text-(color:--color-link)"
          >
            {open ? '접기' : '+' + (selected.length - previewCount) + '개 더보기'}
          </button>
        )}
      </div>
      {selected.length > 0 && (
        <ul
          id="selected-questions"
          className="mt-[calc(5*var(--q))] flex max-h-[calc(45*var(--q))] flex-wrap gap-[calc(5*var(--q))] overflow-y-auto text-[length:calc(12*var(--q))] leading-[calc(14*var(--q))]"
        >
          {(open ? selected : selected.slice(0, previewCount)).map((question) => (
            <li
              key={question.id}
              title={question.text}
              className="workflow-feedback max-w-full truncate rounded-[calc(6*var(--q))] bg-(--color-selected) px-[calc(7*var(--q))] py-[calc(3*var(--q))] text-(color:--color-text)"
            >
              {question.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function QuestionSelection({
  reviewId,
  mock,
  scenario,
  homePath,
  reportPath,
  getApprovalPath,
  resumeState,
}) {
  const navigate = useNavigate();
  const [evidenceId, setEvidenceId] = useState(null);
  const [editor, setEditor] = useState(null);
  const [limitError, setLimitError] = useState('');
  const selection = useQuestionSelection({ reviewId, mock, scenario, evidenceId });
  const {
    list,
    questions,
    selected,
    confirmation,
    evidence,
    validating,
    pendingManual,
    manualFeedback,
    saving,
    verifying,
    busy,
    canConfirm,
  } = selection;
  // 다시 들어왔을 때 진행 중인 직접 작성 작업이 있으면 처리 중 팝업을 다시 연다 (작업마다 한 번).
  // 렌더 중에 상태를 맞춘다 (effect 로 하면 한 번 더 그린다)
  const [reopenedJob, setReopenedJob] = useState(null);
  const reopenJobId = pendingManual?.jobId ?? null;
  if (reopenJobId && !editor && reopenedJob !== reopenJobId) {
    setReopenedJob(reopenJobId);
    setEditor({
      question: questions.find(({ id }) => id === pendingManual.questionId) ?? null,
      restored: true,
    });
  }
  // 다시 연 팝업은 작업이 성공하면 닫고, 실패하면 사유와 작성 내용을 남겨 고쳐 쓸 수 있게 둔다
  if (editor?.restored && !pendingManual && !validating && !manualFeedback) setEditor(null);
  const saved = confirmation?.status === 'saved';
  const unconfirmed = confirmation?.status === 'unconfirmed';
  const savedWithoutDestination = saved && !getApprovalPath;
  const selectedIds = new Set(selected.map(({ id }) => id));

  function addQuestion() {
    if (selected.length >= maxSelectedQuestions) {
      setLimitError(selectionLimitMessage);
      return;
    }
    setLimitError('');
    setEditor({ question: null });
  }

  async function confirm() {
    const result = await selection.confirm();
    const destination = result && getApprovalPath?.({ reviewId: result.reviewId });
    if (destination) {
      if (resumeState) navigate(destination, { state: resumeState });
      else navigate(destination);
    }
  }

  const nextLabel = saving
    ? 'AI 기준답안 생성 중…'
    : verifying
      ? '검수 상태 확인 중…'
      : unconfirmed
        ? '검수 상태 확인'
        : savedWithoutDestination
          ? '저장 완료'
          : '검증 문항 승인으로';

  return (
    <ReviewWorkspaceLayout
      homePath={homePath}
      reportPath={reportPath}
      waveSrc={wave}
      scrollContent
      sidebarStyle="clay"
      sidebarFooter={<ApprovalLogout mock={mock} disabled={busy} />}
      contentClassName="question-selection workflow-enter"
    >
      <div className="[--q:var(--review-pixel)] lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between lg:pl-[calc(32*var(--q))]">
          <div className="min-w-0">
            <h1 className="text-[length:calc(38*var(--q))] leading-[calc(45*var(--q))] font-bold">
              검증 질문 선택
            </h1>
            <p className="mt-[calc(4*var(--q))] text-[length:calc(14*var(--q))] leading-[calc(18*var(--q))] text-(color:--color-sub-text)">
              {mock && scenario === 'numeric'
                ? '상품의 보장 기간, 횟수, 금액 등 숫자로 답하는 검증 질문을 선택해 주세요.'
                : '분석 결과를 바탕으로 실험에 사용할 검증 질문을 선택해 주세요.'}
            </p>
          </div>
          <div className="lg:w-[calc(444*var(--q))]">
            <ReviewSteps clay steps={steps} current="05 검증 질문 선택" />
          </div>
        </div>
        <div className="mt-[calc(20*var(--q))] grid gap-[calc(20*var(--q))] lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,564fr)_minmax(0,396fr)] lg:grid-rows-[minmax(0,1fr)]">
          <QuestionList
            list={list}
            ready={selection.ready}
            questions={questions}
            selectedIds={selectedIds}
            evidenceId={evidenceId}
            disabled={busy || selection.locked}
            onAdd={addQuestion}
            onSelectAll={() => setLimitError(selection.selectAll() ? '' : selectionLimitMessage)}
            onToggle={(id) => setLimitError(selection.toggle(id) ? '' : selectionLimitMessage)}
            onEvidence={(id) => setEvidenceId((current) => (current === id ? null : id))}
            onEdit={(question) => {
              setLimitError('');
              setEditor({ question });
            }}
            onRemove={(id) => {
              void selection.remove(id);
              setLimitError('');
            }}
          />
          <QuestionEvidence
            question={questions.find(({ id }) => id === evidenceId)}
            evidence={evidence}
          />
        </div>
        <footer
          aria-busy={saving || verifying}
          className="question-panel mt-[calc(26*var(--q))] grid min-h-[calc(94*var(--q))] shrink-0 items-center gap-[calc(12*var(--q))] py-[calc(12*var(--q))] pr-[calc(24*var(--q))] pl-[calc(20*var(--q))] sm:grid-cols-[minmax(0,1fr)_auto]"
        >
          <div className="min-w-0">
            <SelectedQuestions selected={selected} />
            {!editor && (pendingManual || manualFeedback) && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[length:calc(14*var(--q))]">
                <p role="status">
                  {validating
                    ? '질문 처리 상태를 확인하는 중이에요.'
                    : manualFeedback || '이전에 제출한 질문의 처리 상태를 확인해 주세요.'}
                </p>
                {pendingManual && !validating && (
                  <button
                    type="button"
                    onClick={() => void selection.resumeManualJob()}
                    className="font-semibold text-(color:--color-link)"
                  >
                    {pendingManual.jobId ? '처리 상태 확인' : '질문 목록 확인'}
                  </button>
                )}
              </div>
            )}
            {limitError && (
              <p role="alert" className="mt-1 text-[length:calc(14*var(--q))] text-red-700">
                {limitError}
              </p>
            )}
            {confirmation?.status === 'retry' && (
              <p role="alert" className="mt-1 text-[length:calc(14*var(--q))] text-red-700">
                검증 질문을 저장하지 못했어요. 다시 시도해 주세요.
              </p>
            )}
            {unconfirmed && (
              <p role="alert" className="mt-1 text-[length:calc(14*var(--q))] text-red-700">
                이전 확정의 처리 상태를 확인하지 못했어요. 검수 상태를 확인해 주세요.
              </p>
            )}
            {selection.removeFailed && (
              <p role="alert" className="mt-1 text-[length:calc(14*var(--q))] text-red-700">
                질문을 삭제하지 못했어요. 다시 시도해 주세요.
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={!canConfirm || savedWithoutDestination}
            onClick={confirm}
            data-tone="primary"
            data-question-action="next"
            className="workflow-control workflow-press sona-clay h-[calc(38*var(--q))] w-[calc(188*var(--q))] max-w-full justify-self-end rounded-[calc(12*var(--q))] text-[length:calc(14*var(--q))] font-semibold"
            aria-busy={saving || verifying}
          >
            <span key={nextLabel} className="workflow-feedback inline-block">
              {nextLabel}
            </span>
          </button>
        </footer>
        {editor && (
          <QuestionEditor
            mock={mock}
            question={editor.question}
            questions={questions}
            validating={validating}
            pendingManual={pendingManual}
            restoredText={editor.restored ? (pendingManual?.text ?? null) : undefined}
            restoredFeedback={editor.restored ? manualFeedback : ''}
            jobStatus={selection.manualStatus}
            onCheck={selection.checkManualJob}
            onClose={() => setEditor(null)}
            onSubmit={selection.submitCustom}
          />
        )}
      </div>
    </ReviewWorkspaceLayout>
  );
}

export default function QuestionSelectionPage(props) {
  const { reviewId } = useParams();
  const [search] = useSearchParams();
  const location = useLocation();
  const resumeState =
    location.state?.resumedReviewId === String(reviewId) ? location.state : undefined;
  const blocker = useBlocker(
    ({ historyAction }) => Boolean(resumeState) && historyAction === 'POP',
  );
  useEffect(() => {
    if (blocker.state === 'blocked') blocker.reset();
  }, [blocker]);
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const scenario = mock ? search.get('scenario') : null;
  const homeScenario = mock ? search.get('homeScenario') : null;
  return (
    <QuestionSelection
      key={JSON.stringify([reviewId, mock, scenario])}
      reviewId={reviewId}
      mock={mock}
      scenario={scenario}
      {...props}
      resumeState={resumeState}
      getApprovalPath={
        props.getApprovalPath ? (result) => props.getApprovalPath({ ...result, search }) : undefined
      }
      homePath={
        mock && props.homePath
          ? props.homePath +
            '?mock=1' +
            (homeScenario ? '&scenario=' + encodeURIComponent(homeScenario) : '')
          : props.homePath
      }
    />
  );
}
