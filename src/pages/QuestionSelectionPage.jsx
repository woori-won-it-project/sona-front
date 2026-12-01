import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import wave from '@/assets/question-selection/wave.svg';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import ReviewSteps from '@/components/layout/ReviewSteps';
import ReviewPreviousStep from '@/components/layout/ReviewPreviousStep';
import QuestionEditor from '@/components/questions/QuestionEditor';
import QuestionList, { QuestionEvidence } from '@/components/questions/QuestionList';
import { useQuestionSelection } from '@/hooks/useQuestionSelection';
import { requiresNumericAnswer } from '@/utils/numericQuestion';
import { documentReviewPath } from './documentRegistrationState';
import { maxSelectedQuestions, selectionLimitMessage } from './questionSelectionState';

const steps = ['04 분석 진행', '05 검증 질문 선택', '06 검증 문항 승인'];
const previewCount = 3;

function SelectedQuestions({ selected }) {
  const [expanded, setExpanded] = useState(false);
  const hasMore = selected.length > previewCount;
  const open = hasMore && expanded;
  return (
    <section aria-label="선택한 질문" className="min-w-0 flex-1 text-[length:calc(14*var(--q))]">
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
            className="font-semibold text-[#0067ac]"
          >
            {open ? '접기' : '+' + (selected.length - previewCount) + '개 더보기'}
          </button>
        )}
      </div>
      {selected.length > 0 && (
        <ul
          id="selected-questions"
          className="mt-[calc(5*var(--q))] flex max-h-[calc(80*var(--q))] flex-wrap gap-[calc(5*var(--q))] overflow-y-auto py-0.5 text-[length:calc(12*var(--q))]"
        >
          {(open ? selected : selected.slice(0, previewCount)).map((question) => (
            <li
              key={question.id}
              title={question.text}
              className="workflow-feedback max-w-full truncate rounded-[calc(6*var(--q))] bg-[#e8f3fa] px-[calc(7*var(--q))] py-[calc(3*var(--q))] text-[#172b4d]"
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
  previousPath,
  getApprovalPath,
}) {
  const navigate = useNavigate();
  const [evidenceId, setEvidenceId] = useState(null);
  const [editor, setEditor] = useState(null);
  const [limitError, setLimitError] = useState('');
  const selection = useQuestionSelection({ reviewId, mock, scenario, evidenceId });
  const { list, questions, selected, confirmation, evidence, validating, saving, verifying, busy } =
    selection;
  const saved = confirmation?.status === 'saved';
  const unconfirmed = confirmation?.status === 'unconfirmed';
  const savedWithoutDestination = saved && !getApprovalPath;
  const selectedIds = new Set(selected.map(({ id }) => id));
  const unsupportedSelection = !mock && selected.some(({ text }) => requiresNumericAnswer(text));
  const previous = (
    <ReviewPreviousStep
      destination="문서 등록"
      to={previousPath}
      state={{ fromQuestionSelection: true }}
      disabled={!previousPath || busy}
    />
  );

  function addQuestion() {
    if (selected.length >= maxSelectedQuestions) {
      setLimitError(selectionLimitMessage);
      return;
    }
    setLimitError('');
    setEditor({ question: null });
  }

  async function confirm() {
    if (unsupportedSelection && !unconfirmed && !saved) return;
    const result = await selection.confirm();
    const destination = result && getApprovalPath?.({ reviewId: result.reviewId });
    if (destination) navigate(destination);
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
      headerStart={previous}
      waveSrc={wave}
      contentClassName="workflow-enter"
    >
      <div className="[--q:var(--review-pixel)]">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-[length:calc(32*var(--q))] leading-[calc(45*var(--q))] font-semibold">
              검증 질문 선택
            </h1>
            <p className="mt-[calc(6*var(--q))] text-[length:calc(16*var(--q))] leading-[calc(23*var(--q))] text-[#64748b]">
              {mock && scenario === 'numeric'
                ? '보험상품에 대한 소비자의 오해 가능성을 확인할 질문을 선택해 주세요.'
                : '분석 결과를 바탕으로 실험에 사용할 검증 질문을 선택해 주세요.'}
            </p>
          </div>
          <div className="lg:mt-[calc(7*var(--q))]">
            <ReviewSteps steps={steps} current="05 검증 질문 선택" />
          </div>
        </div>
        <div className="mt-[calc(26*var(--q))] grid gap-[calc(20*var(--q))] lg:grid-cols-[minmax(0,564fr)_minmax(0,396fr)]">
          <QuestionList
            list={list}
            ready={selection.ready}
            questions={questions}
            selectedIds={selectedIds}
            evidenceId={evidenceId}
            disabled={busy || selection.locked}
            onAdd={addQuestion}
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
          className="mt-[calc(24*var(--q))] flex flex-wrap items-start justify-between gap-[calc(12*var(--q))]"
        >
          <div className="min-w-0 flex-1">
            <SelectedQuestions selected={selected} />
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
            disabled={
              busy ||
              savedWithoutDestination ||
              (!unconfirmed && !saved && (!selected.length || unsupportedSelection))
            }
            onClick={confirm}
            className="workflow-control workflow-press h-[calc(37*var(--q))] w-[calc(188*var(--q))] shrink-0 rounded-[calc(10*var(--q))] bg-[#0067ac] text-[length:calc(14*var(--q))] font-semibold text-white enabled:shadow-[0_2px_4px_#172b4d17] disabled:bg-[#e2e8f0] disabled:text-[#64748b] aria-busy:bg-[#0067ac] aria-busy:text-white"
            aria-busy={saving || verifying}
          >
            <span key={nextLabel} className="workflow-feedback inline-block">
              {nextLabel}
            </span>
          </button>
        </footer>
        {unsupportedSelection && !unconfirmed && !saved && (
          <p role="status" className="mt-2 text-sm text-[#64748b]">
            서버는 아직 숫자형 문항 승인을 지원하지 않아요. 숫자형 문항을 선택 해제하면 기존 문항의
            승인을 계속할 수 있어요.
          </p>
        )}
        {editor && (
          <QuestionEditor
            mock={mock}
            question={editor.question}
            questions={questions}
            validating={validating}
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
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const scenario = mock ? search.get('scenario') : null;
  const homeScenario = mock ? search.get('homeScenario') : null;
  const query = search.toString();
  const previousPath = reviewId && documentReviewPath(reviewId, query ? '?' + query : '');
  return (
    <QuestionSelection
      key={JSON.stringify([reviewId, mock, scenario])}
      reviewId={reviewId}
      mock={mock}
      scenario={scenario}
      {...props}
      previousPath={previousPath}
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
