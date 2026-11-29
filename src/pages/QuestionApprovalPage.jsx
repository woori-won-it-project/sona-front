import { useEffect, useRef, useState } from 'react';
import { Navigate, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import ReviewSteps from '@/components/layout/ReviewSteps';
import wave from '@/assets/analysis-progress/wave.svg';
import backIcon from '@/assets/question-approval/back.svg';
import radioIcon from '@/assets/question-approval/radio.svg';
import selectedRadioIcon from '@/assets/question-approval/radio-selected.svg';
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
import { resumePath } from './reviewHomeState';

const steps = ['05 검증 질문 선택', '06 검증 문항 승인', '07 페르소나 선택'];
const lookupError = '검증 문항을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
const discardMessage = '저장하지 않은 답안 변경이 있어요. 변경 내용을 버리고 이동할까요?';
const panel =
  'min-w-0 rounded-[calc(14*var(--review-pixel))] border border-[#e2e8f0] bg-white shadow-[0_2px_8px_rgba(23,43,77,0.08)]';
const primary =
  'inline-flex h-[calc(44*var(--review-pixel))] min-w-[calc(148*var(--review-pixel))] items-center justify-center rounded-[calc(10*var(--review-pixel))] bg-[#0067ac] px-4 text-[length:calc(15*var(--review-pixel))] font-semibold text-white shadow-sm hover:bg-[#005b99] disabled:opacity-50';
const titleOf = (question) => question.title || question.questionText;
const retryClass = 'mt-2 text-[#0067ac] underline disabled:opacity-50';

function QuestionList({ questions, currentId, disabled, onSelect }) {
  return (
    <aside
      className={panel + ' flex min-h-0 flex-col p-[calc(15*var(--review-pixel))]'}
      aria-labelledby="selected-questions"
    >
      <h2
        id="selected-questions"
        className="pb-[calc(16*var(--review-pixel))] text-[length:calc(18*var(--review-pixel))] font-semibold"
      >
        선택한 문항
      </h2>
      <ul className="min-h-0 space-y-[calc(8*var(--review-pixel))] overflow-y-auto p-px">
        {questions.map((question) => {
          const approved = question.status === 'APPROVED';
          const current = currentId === question.questionId;
          return (
            <li key={question.questionId}>
              <button
                type="button"
                aria-current={current ? 'true' : undefined}
                disabled={disabled}
                onClick={() => onSelect(question.questionId)}
                className={
                  'flex h-[calc(76*var(--review-pixel))] w-full flex-col justify-center gap-[calc(6*var(--review-pixel))] rounded-[calc(12*var(--review-pixel))] border border-[#e2e8f0] px-[calc(12*var(--review-pixel))] text-left shadow-sm ' +
                  (current ? 'border-[#90c2ef] bg-[#e8f3fa]' : 'bg-white')
                }
              >
                <span
                  className="w-full truncate text-[length:calc(15*var(--review-pixel))]"
                  title={titleOf(question)}
                >
                  {titleOf(question)}
                </span>
                <span
                  className={
                    'self-start rounded-md border border-[#e2e8f0] px-[calc(16*var(--review-pixel))] py-[calc(3*var(--review-pixel))] text-[length:calc(12*var(--review-pixel))] ' +
                    (approved ? 'bg-[#f7f9fc] text-[#15803d]' : 'bg-white text-[#a25411]')
                  }
                >
                  {approved ? '승인 완료' : '검토 필요'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

function AnswerEvidence({ item, answer }) {
  const evidences = item.evidences ?? [];
  const documents = evidences.filter(
    (entry) =>
      entry.documentId != null || entry.clauseId != null || entry.filename || entry.clauseNumber,
  );
  const cases = evidences.filter(
    (entry) => entry.disputeCaseId != null || entry.caseChunkId != null || entry.caseTitle,
  );
  const originalReason = item.status === 'APPROVED' || answer !== item.aiReferenceAnswer;
  return (
    <section
      className="mt-[calc(35*var(--review-pixel))] wrap-anywhere"
      aria-labelledby="answer-evidence"
    >
      <h3 id="answer-evidence" className="text-[length:calc(16*var(--review-pixel))] font-medium">
        답안 근거
      </h3>
      {item.referenceAnswerReason && (
        <p className="mt-[calc(10*var(--review-pixel))]">
          {originalReason && <span className="mb-1 block text-[#64748b]">AI 생성 답안의 근거</span>}
          {item.referenceAnswerReason}
        </p>
      )}
      {documents.map((entry, index) => {
        const source = [
          entry.filename,
          entry.clauseNumber,
          entry.clauseTitle,
          entry.sourcePage == null ? null : 'PDF p.' + entry.sourcePage,
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <div key={entry.evidenceId ?? index} className="mt-2">
            {source && <p className="text-[#0067ac]">출처 · {source}</p>}
            {entry.evidenceText && <p className="mt-1 text-[#64748b]">{entry.evidenceText}</p>}
          </div>
        );
      })}
      {cases.length > 0 && (
        <div className="mt-3">
          <h4 className="font-medium">분쟁사례 추천 근거</h4>
          {cases.map((entry, index) => (
            <p key={entry.evidenceId ?? index} className="mt-1 text-[#64748b]">
              {[entry.caseTitle, entry.evidenceText, entry.sourceUrl].filter(Boolean).join(' · ')}
            </p>
          ))}
        </div>
      )}
      {!item.referenceAnswerReason && !documents.length && !cases.length && (
        <p className="mt-2 text-[#64748b]">표시할 답안 근거가 없어요.</p>
      )}
    </section>
  );
}

function QuestionDetail({ item, answer, editing, canEdit, disabled, onEdit, onCancel, onAnswer }) {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto p-[calc(18*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))]">
      <p className="mb-[calc(12*var(--review-pixel))] border-l-[3px] border-[#64748b] pl-2 text-[length:calc(13*var(--review-pixel))]">
        {questionTypes[item.sourceType]}
      </p>
      <h2 className="text-[length:calc(19*var(--review-pixel))] font-medium wrap-anywhere">
        {item.questionText}
      </h2>
      <div className="mt-[calc(14*var(--review-pixel))] min-h-[calc(36*var(--review-pixel))]">
        {editing ? (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-[#d9f5de] px-3 py-1 text-[#15803d]">
            <span>수정 중 · 기준답안을 다시 선택하세요</span>
            <button
              type="button"
              onClick={onCancel}
              disabled={disabled}
              className="rounded-lg border border-[#e2e8f0] bg-white px-3 py-1 text-[#64748b]"
            >
              수정 취소
            </button>
          </div>
        ) : (
          canEdit && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onEdit}
                disabled={disabled}
                className="rounded-lg bg-[#e8f3fa] px-3 py-1 text-[#0067ac]"
              >
                답안 수정
              </button>
            </div>
          )
        )}
      </div>
      <fieldset
        className="grid min-w-0 grid-cols-2 gap-[calc(14*var(--review-pixel))]"
        disabled={disabled || (!editing && item.status === 'APPROVED')}
      >
        <legend className="sr-only">기준답안</legend>
        {answerOptions.map(({ value, label }) => (
          <label
            key={value}
            className={
              'flex min-h-[calc(54*var(--review-pixel))] cursor-pointer items-center gap-[calc(10*var(--review-pixel))] rounded-[calc(12*var(--review-pixel))] border border-[#e2e8f0] px-[calc(17*var(--review-pixel))] shadow-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#0067ac] ' +
              (answer === value ? 'bg-[#e8f3fa]' : 'bg-white')
            }
          >
            <input
              type="radio"
              name="referenceAnswer"
              value={value}
              checked={answer === value}
              onChange={() => onAnswer(value)}
              className="sr-only"
            />
            <span
              className="relative grid size-[calc(20*var(--review-pixel))] shrink-0 place-items-center"
              aria-hidden="true"
            >
              <img src={radioIcon} alt="" className="absolute inset-0" />
              {answer === value && (
                <img
                  src={selectedRadioIcon}
                  alt=""
                  className="relative size-[calc(8*var(--review-pixel))]"
                />
              )}
            </span>
            {label}
            {item.aiReferenceAnswer === value && (
              <span className="ml-auto text-[length:calc(11*var(--review-pixel))] font-medium text-[#0067ac]">
                AI 생성 응답
              </span>
            )}
          </label>
        ))}
      </fieldset>
      <AnswerEvidence item={item} answer={answer} />
    </div>
  );
}

function MissingApprovalDialog({ missing, questions, onClose, onSelect }) {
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
        onClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(480*var(--review-pixel))] max-w-[95vw] overflow-y-auto rounded-[calc(14*var(--review-pixel))] border border-[#e2e8f0] bg-white p-[calc(24*var(--review-pixel))] text-[#172b4d] shadow-lg backdrop:bg-slate-900/25"
    >
      <h2
        id="missing-title"
        className="text-[length:calc(24*var(--review-pixel))] font-semibold text-[#004c80]"
      >
        아직 승인하지 않은 문항이 있어요.
      </h2>
      <p className="mt-1 text-[#64748b]">아래 문항을 선택해 답안을 확인하고 승인해 주세요.</p>
      <ul className="mt-4 space-y-2">
        {missing.map((question) => (
          <li key={question.questionId}>
            <button
              type="button"
              onClick={() => onSelect(question.questionId)}
              className="flex w-full items-center justify-between gap-3 rounded-lg border border-[#e2e8f0] px-4 py-3 text-left text-[#0067ac]"
            >
              <span className="min-w-0 truncate">
                문항 {questions.findIndex((item) => item.questionId === question.questionId) + 1} ·{' '}
                {titleOf(question)}
              </span>
              <span className="shrink-0 text-sm">검토하기</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex justify-end">
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="rounded-lg border border-[#e2e8f0] px-4 py-2"
        >
          닫기
        </button>
      </div>
    </dialog>
  );
}

function QuestionApproval({ reviewId, mockContext, homeScenario }) {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState(null);
  const [answers, setAnswers] = useState({});
  const [edit, setEdit] = useState(null);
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
  if (homeScenario) personaParams.set('homeScenario', homeScenario);
  const personaPath = '/personas/' + reviewId + (mock ? '?' + personaParams : '');

  const readOnly = review.data?.currentStep === 'PERSONA_SELECT';
  const questionId = selected?.questionId;
  const item = detail.data;
  const allApproved = canCompleteApproval(questions);
  const completedPanel = allApproved && !showApprovedDetail && !edit;
  const editing = Boolean(edit);
  const answer = editing ? edit.answer : (answers[questionId] ?? item?.referenceAnswer);
  const unavailable = busy || review.isFetching || list.isFetching;
  const canEdit =
    !readOnly &&
    item &&
    (mock || selected?.status === 'SELECTED') &&
    (mock || item.status === 'SELECTED');
  const dirty = editing || Object.keys(answers).length > 0;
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

  function select(id) {
    if (editing && !window.confirm(discardMessage)) return;
    setSelectedId(id);
    setShowApprovedDetail(true);
    setFeedback('');
    setEdit(null);
    setMissing(null);
  }

  function next() {
    const id = nextApprovalAction(questions, questionId);
    if (id != null) select(id);
    else if (canCompleteApproval(questions)) setShowApprovedDetail(false);
    else setMissing(missingApprovalQuestions(questions));
  }

  async function run(action) {
    if (action === 'back' && dirty) {
      if (!window.confirm(discardMessage)) return;
      approvedExit.current = true;
    }
    setFeedback('');
    if (action === 'save' && !mock) {
      setAnswers((current) => ({ ...current, [questionId]: answer }));
      setEdit(null);
      return;
    }
    if (action === 'complete' && readOnly) {
      navigate(personaPath);
      return;
    }
    try {
      const result = await perform({ action, targetId: questionId, referenceAnswer: answer });
      if (!result || !mounted.current) return;
      if (action === 'back') navigate(questionPath);
      if (action === 'complete') navigate(personaPath);
      if (action === 'save' || action === 'approve') {
        setAnswers((current) => {
          const copy = { ...current };
          delete copy[questionId];
          return copy;
        });
        setEdit(null);
        setShowApprovedDetail(false);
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
        save: '수정 내용을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.',
        back: '이전 단계로 이동하지 못했어요. 다시 시도해 주세요.',
        complete: '전체 승인을 확인하지 못했어요. 다시 시도해 주세요.',
      };
      setFeedback(messages[action]);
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

  const headerStart = (
    <button
      type="button"
      disabled={unavailable || !available || readOnly}
      onClick={() => void run('back')}
      className="mr-auto flex h-[calc(44*var(--review-pixel))] items-center gap-1 text-[length:calc(14*var(--review-pixel))] font-medium text-[#52647a] disabled:opacity-45"
    >
      <img src={backIcon} alt="" className="size-[calc(16*var(--review-pixel))]" />
      이전 단계 : 검증 질문 선택
    </button>
  );

  return (
    <ReviewWorkspaceLayout
      homePath={busy ? undefined : homePath}
      waveSrc={wave}
      headerStart={headerStart}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-[length:calc(32*var(--review-pixel))] leading-[calc(38*var(--review-pixel))] font-semibold">
            {editing ? '기준답안 수정' : '검증 문항 승인'}
          </h1>
          <p className="mt-[calc(10*var(--review-pixel))] text-[length:calc(16*var(--review-pixel))] leading-[calc(20*var(--review-pixel))] text-[#64748b]">
            {editing
              ? '기준답안을 예·아니오로 변경한 뒤 저장해 주세요.'
              : 'AI가 제안한 기준답안과 약관 근거를 확인한 뒤 문항별로 승인하세요.'}
          </p>
        </div>
        <div className="mt-2">
          <ReviewSteps steps={steps} current="06 검증 문항 승인" />
        </div>
      </div>

      <div className="mt-[calc(32*var(--review-pixel))] grid min-h-0 gap-[calc(20*var(--review-pixel))] lg:h-[calc(432*var(--review-pixel))] lg:grid-cols-[31%_minmax(0,1fr)]">
        <QuestionList
          questions={questions}
          currentId={completedPanel ? null : questionId}
          disabled={busy}
          onSelect={select}
        />
        <section
          aria-label="문항 상세"
          aria-busy={review.isPending || list.isFetching || detail.isFetching || busy}
          className={
            panel +
            ' min-h-[240px] overflow-hidden lg:min-h-0 ' +
            (editing ? 'border-[#90c2ef]' : '')
          }
        >
          {review.isError || list.isError ? (
            <div className="p-5" role="alert">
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
            <p className="p-5 text-[#64748b]" role="status">
              선택한 문항을 불러오는 중이에요.
            </p>
          ) : !available ? (
            <p className="p-5 text-[#64748b]">현재 단계에서 문항 승인을 진행할 수 없어요.</p>
          ) : questions.length === 0 ? (
            <p className="p-5 text-[#64748b]">
              승인할 문항이 없어요. 이전 단계에서 검증 질문을 선택해 주세요.
            </p>
          ) : completedPanel ? (
            <div className="p-[calc(28*var(--review-pixel))]">
              <p className="text-[length:calc(15*var(--review-pixel))] text-[#15803d]">승인 완료</p>
              <h2 className="mt-[calc(28*var(--review-pixel))] text-[length:calc(28*var(--review-pixel))] font-semibold">
                선택한 문항을 모두 승인했어요.
              </h2>
              <p className="mt-[calc(38*var(--review-pixel))] text-[#64748b]">
                승인한 기준답안으로 페르소나의 응답을 채점해요.
              </p>
              <p className="mt-3 text-[#64748b]">
                다음 단계에서 실험에 참여할 페르소나를 선택하세요.
              </p>
            </div>
          ) : detail.isError ? (
            <div className="p-5" role="alert">
              <p>{lookupError}</p>
              <button type="button" className={retryClass} onClick={() => void detail.refetch()}>
                다시 시도
              </button>
            </div>
          ) : item ? (
            <QuestionDetail
              item={item}
              answer={answer}
              editing={editing}
              canEdit={canEdit}
              disabled={unavailable || readOnly}
              onEdit={() => {
                setFeedback('');
                setEdit({ answer });
              }}
              onCancel={() => {
                setFeedback('');
                setEdit(null);
              }}
              onAnswer={(value) =>
                editing
                  ? setEdit({ answer: value })
                  : setAnswers((current) => ({ ...current, [questionId]: value }))
              }
            />
          ) : (
            <p className="p-5 text-[#64748b]" role="status">
              문항 상세를 불러오는 중이에요.
            </p>
          )}
        </section>
      </div>

      <footer
        className={
          panel +
          ' mt-[calc(26*var(--review-pixel))] flex min-h-[calc(94*var(--review-pixel))] flex-wrap items-center justify-end gap-[calc(12*var(--review-pixel))] px-[calc(24*var(--review-pixel))] py-[calc(18*var(--review-pixel))]'
        }
      >
        <div className="min-w-0 flex-1 text-center text-[length:calc(14*var(--review-pixel))] text-[#64748b]">
          <p>
            {editing
              ? mock
                ? '수정한 답안을 저장한 뒤 해당 문항을 다시 확인해 주세요.'
                : '변경한 답안은 문항을 승인할 때 서버에 저장돼요.'
              : allApproved
                ? '모든 문항의 기준답안이 승인되었습니다.'
                : Object.hasOwn(answers, questionId)
                  ? '응답과 근거를 확인하셨나요? 선택한 답변을 검토한 뒤 승인해 주세요.'
                  : 'AI가 생성한 답안을 확인하고, 필요하면 변경한 뒤 승인해 주세요.'}
          </p>
          {feedback && (
            <p role="alert" className="mt-1 text-[#dc2626]">
              {feedback}
            </p>
          )}
        </div>
        {editing ? (
          <button
            type="button"
            className={primary}
            disabled={unavailable || !isReferenceAnswer(answer)}
            onClick={() => void run('save')}
          >
            {busy ? '저장 중…' : mock ? '수정 내용 저장' : '임시 변경 적용'}
          </button>
        ) : allApproved ? (
          <button
            type="button"
            className={primary + ' min-w-[calc(194*var(--review-pixel))]'}
            disabled={unavailable || !available || list.isError || review.isError}
            onClick={() => void run('complete')}
          >
            {busy ? '확인 중…' : '페르소나 선택으로'}
          </button>
        ) : (
          <>
            <button
              type="button"
              className={primary}
              disabled={
                unavailable ||
                readOnly ||
                !item ||
                detail.isFetching ||
                detail.isError ||
                item.status !== 'SELECTED' ||
                selected?.status !== 'SELECTED' ||
                !isReferenceAnswer(answer) ||
                list.isError ||
                review.isError
              }
              onClick={() => void run('approve')}
            >
              {busy ? '처리 중…' : '답안 승인'}
            </button>
            <button
              type="button"
              className={primary}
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
          questions={questions}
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
    />
  );
}
