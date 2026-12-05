import FigmaImage from '@/components/FigmaImage';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  Navigate,
  useBlocker,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import ReviewSteps from '@/components/layout/ReviewSteps';
import ReviewPreviousStep from '@/components/layout/ReviewPreviousStep';
import radioIcon from '@/assets/question-approval/radio.svg';
import selectedRadioIcon from '@/assets/question-approval/radio-selected.svg';
import evidenceIcon from '@/assets/figma-icons/approval-document.png';
import sourceIcon from '@/assets/figma-icons/approval-document-small.png';
import disputeIcon from '@/assets/figma-icons/approval-scales.png';
import ApprovalLogout from '@/components/layout/ApprovalLogout';
import './questionApproval.css';
import { useQuestionApproval } from '@/hooks/useQuestionApproval';
import { questionApprovalMockContext } from '@/api/mocks/questionApproval';
import { questionTypes } from './questionSelectionState';
import {
  answerOptions,
  approvalAnswerOptions,
  canCompleteApproval,
  isReferenceAnswer,
  missingApprovalQuestions,
  nextApprovalAction,
} from './questionApprovalState';
import { closeWorkflowDialog } from './workflowMotion';
import { resumePath } from './reviewHomeState';
import { issueStepBack } from './questionStepBack';

const steps = ['05 검증 질문 선택', '06 검증 문항 승인', '07 페르소나 선택'];
const lookupError = '검증 문항을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
const discardMessage = '저장하지 않은 답안 변경이 있어요. 변경 내용을 버리고 이동할까요?';
export const approvalPanel = 'approval-panel';
export const approvalGrid = 'approval-grid';
export const approvalAction =
  'workflow-control workflow-press sona-clay inline-flex min-h-[calc(38*var(--review-pixel))] shrink-0 items-center justify-center rounded-[calc(10*var(--review-pixel))] px-[calc(10*var(--review-pixel))] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] font-medium';
export const approvalFooter =
  'approval-panel approval-footer flex min-h-[calc(94*var(--review-pixel))] flex-wrap items-start justify-end gap-[calc(8*var(--review-pixel))] px-[calc(24*var(--review-pixel))] pt-[calc(23*var(--review-pixel))] pb-[calc(18*var(--review-pixel))]';
const titleOf = (question) => question.title || question.questionText;
const retryClass = 'mt-2 text-(color:--color-link) underline disabled:opacity-50';
const isDisputeEvidence = (entry) =>
  entry.disputeCaseId != null || entry.caseChunkId != null || Boolean(entry.caseTitle);

export function ApprovalQuestionList({ questions, currentId, disabled, onSelect }) {
  const listRef = useRef(null);
  const currentItemRef = useRef(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    const item = currentItemRef.current;
    if (!list || !item) return;

    const listBounds = list.getBoundingClientRect();
    const itemBounds = item.getBoundingClientRect();
    const top = listBounds.top + list.clientTop;
    const bottom = top + list.clientHeight;
    // 목록 안에서만 이동해 오른쪽 상세와 페이지 전체의 위치는 유지한다.
    if (itemBounds.top < top || itemBounds.height > list.clientHeight) {
      list.scrollTop += itemBounds.top - top;
    } else if (itemBounds.bottom > bottom) {
      list.scrollTop += itemBounds.bottom - bottom;
    }
  }, [currentId, questions]);

  return (
    <aside
      className={
        approvalPanel +
        ' approval-list flex min-h-0 flex-col px-[calc(15*var(--review-pixel))] pt-[calc(21*var(--review-pixel))] pb-[calc(15*var(--review-pixel))]'
      }
      aria-labelledby="selected-questions"
    >
      <h2
        id="selected-questions"
        className="shrink-0 text-[length:calc(19*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(23*var(--review-pixel))] font-semibold"
      >
        선택한 문항
      </h2>
      <ul
        ref={listRef}
        className="approval-list-scroll mt-[calc(19*var(--review-pixel))] space-y-[calc(13*var(--review-pixel))] pb-2"
      >
        {questions.map((question) => {
          const approved = question.status === 'APPROVED';
          const current = currentId === question.questionId;
          return (
            <li key={question.questionId} ref={current ? currentItemRef : undefined}>
              <button
                type="button"
                aria-current={current ? 'true' : undefined}
                disabled={disabled}
                onClick={() => onSelect(question.questionId)}
                className="approval-list-item workflow-control flex min-h-[calc(80*var(--review-pixel))] w-full flex-col gap-[calc(6*var(--review-pixel))] px-[calc(12*var(--review-pixel))] py-[calc(10*var(--review-pixel))] text-left focus-visible:-outline-offset-2"
              >
                <span className="approval-body-text w-full">{titleOf(question)}</span>
                <span
                  className="approval-status sona-clay grid min-h-[calc(24*var(--review-pixel))] w-[calc(68*var(--review-pixel))] place-items-center self-start rounded-[calc(8*var(--review-pixel))] px-[calc(6*var(--review-pixel))] text-[length:calc(12*var(--review-pixel)*var(--sona-font-scale))] leading-none font-semibold whitespace-nowrap"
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

function EvidenceHeading({ icon, id, children, as: Heading = 'h3' }) {
  return (
    <Heading
      id={id}
      className="approval-section-title flex items-center gap-[calc(8*var(--review-pixel))]"
    >
      <FigmaImage alt="" src={icon} className="size-[1.5em] shrink-0 object-contain" />
      {children}
    </Heading>
  );
}

function documentSourceLabel(filename, documentType) {
  if (documentType === 'TERMS') return '약관 출처';
  if (filename?.includes('상품요약서')) return '상품요약서 출처';
  if (documentType === 'PRODUCT_GUIDE' || filename?.includes('상품설명서'))
    return '상품설명서 출처';
  if (filename?.includes('약관')) return '약관 출처';
  return '문서 출처';
}

function PolicySource({ source }) {
  const titleId = useId();
  const { filename, sourcePage, clauseNumber, clauseTitle, documentType } = source;
  return (
    <section aria-labelledby={titleId} className="approval-source">
      <EvidenceHeading as="h4" icon={sourceIcon} id={titleId}>
        {documentSourceLabel(filename, documentType)}
      </EvidenceHeading>
      <div className="approval-source-fields">
        <dl className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          {filename && (
            <div className="min-w-0">
              <dt className="sr-only">파일명</dt>
              <dd className="approval-source-value">{filename}</dd>
            </div>
          )}
          {sourcePage != null && (
            <div className="approval-page-badge">
              <dt className="sr-only">페이지</dt>
              <dd className="approval-meta-text">PDF p.{sourcePage}</dd>
            </div>
          )}
        </dl>
        {(clauseNumber || clauseTitle) && (
          <dl className="grid gap-1">
            {[
              ['조항 번호', clauseNumber],
              ['조항명', clauseTitle],
            ].map(([label, value]) =>
              value ? (
                <div key={label} className="flex items-baseline gap-2">
                  <dt className="approval-meta-text shrink-0">{label}</dt>
                  <dd className="approval-source-value min-w-0">{value}</dd>
                </div>
              ) : null,
            )}
          </dl>
        )}
      </div>
    </section>
  );
}

function DisputeCase({ entry }) {
  const textId = useId();
  const text = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowHeight, setOverflowHeight] = useState(0);

  useEffect(() => {
    const paragraph = text.current;
    if (!paragraph) return;
    const observer = new ResizeObserver(() => {
      const height = paragraph.getBoundingClientRect().height;
      const lineHeight = Number.parseFloat(getComputedStyle(paragraph).lineHeight);
      setOverflowHeight(height > lineHeight * 4 + 1 ? height : 0);
    });
    observer.observe(paragraph);
    return () => observer.disconnect();
  }, [entry.evidenceText]);

  return (
    <div className="approval-dispute-entry">
      {entry.caseTitle && <h4 className="approval-case-title">{entry.caseTitle}</h4>}
      {entry.evidenceText && (
        <div
          id={textId}
          className="approval-case-content"
          data-expanded={expanded}
          style={{ '--approval-case-height': overflowHeight + 'px' }}
        >
          <p ref={text}>{entry.evidenceText}</p>
        </div>
      )}
      {overflowHeight > 0 && (
        <button
          type="button"
          aria-controls={textId}
          aria-expanded={expanded}
          className="approval-dispute-toggle self-start"
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? '접기' : '전체 내용 보기'}
        </button>
      )}
      {entry.sourceUrl && <p className="approval-meta-text">{entry.sourceUrl}</p>}
    </div>
  );
}

// Emphasize explicit limits and thresholds within otherwise regular-weight evidence.
const evidenceCondition =
  /((?:보험연도별 |보험연도마다 )?(?:연간 )?(?:최대 )?\d[\d,]*(?:\.\d+)?\s*(?:개월|일|년|회|퍼센트|%|만\s?원|원)(?:에 한하여|만| 이상| 이하| 이내| 미만| 초과)?|지급기간 내 암 주요치료)/g;

function EvidenceCopy({ text }) {
  const parts = text.split(evidenceCondition);
  return (
    <p>
      {parts.some((part, index) => index % 2 === 0 && part.trim().length > 1)
        ? parts.map((part, index) => (index % 2 === 0 ? part : <strong key={index}>{part}</strong>))
        : text}
    </p>
  );
}

function AnswerEvidence({ item, reviewDocuments }) {
  const answerTitleId = useId();
  const disputeTitleId = useId();
  const entries = item.evidences ?? [];
  const documents = entries.filter(
    (entry) =>
      (entry.evidenceText && !isDisputeEvidence(entry)) ||
      entry.documentId != null ||
      entry.clauseId != null ||
      entry.filename ||
      entry.clauseNumber ||
      entry.clauseTitle ||
      entry.sourcePage != null,
  );
  const cases = entries.filter(isDisputeEvidence);
  const sources = documents
    .map((entry) => {
      const document = reviewDocuments?.find(
        (document) => entry.documentId != null && document.documentId === entry.documentId,
      );
      return {
        ...entry,
        filename: entry.filename || document?.filename,
        documentType: document?.documentType,
      };
    })
    .filter(({ filename, sourcePage, clauseNumber, clauseTitle }) =>
      Boolean(filename || sourcePage != null || clauseNumber || clauseTitle),
    );

  return (
    <>
      <section aria-labelledby={answerTitleId} className="approval-panel approval-evidence-card">
        <EvidenceHeading icon={evidenceIcon} id={answerTitleId}>
          답안 근거
        </EvidenceHeading>
        <div className="approval-body-text space-y-2 whitespace-pre-line">
          {item.referenceAnswerReason && <EvidenceCopy text={item.referenceAnswerReason} />}
          {documents.map(
            (entry, index) =>
              entry.evidenceText &&
              entry.evidenceText !== item.referenceAnswerReason && (
                <EvidenceCopy key={entry.evidenceId ?? index} text={entry.evidenceText} />
              ),
          )}
          {!item.referenceAnswerReason && !documents.some((entry) => entry.evidenceText) && (
            <p>표시할 답안 근거가 없어요.</p>
          )}
        </div>
        {sources.map((source, index) => (
          <PolicySource key={source.evidenceId ?? index} source={source} />
        ))}
      </section>
      {cases.length > 0 && (
        <section
          aria-labelledby={disputeTitleId}
          className="approval-panel approval-evidence-card approval-body-text"
        >
          <EvidenceHeading icon={disputeIcon} id={disputeTitleId}>
            분쟁사례 추천 근거
          </EvidenceHeading>
          {cases.map((entry, index) => (
            <DisputeCase key={entry.evidenceId ?? index} entry={entry} />
          ))}
        </section>
      )}
    </>
  );
}

export function ApprovalDetail({
  item,
  reviewDocuments,
  answer,
  disabled,
  onAnswer,
  options = answerOptions,
  children,
}) {
  const answerTray = useRef(null);
  const hasLongOption = options.some(
    ({ label }) => label.length > 120 || label.split('\n').length > 4,
  );

  useLayoutEffect(() => {
    const tray = answerTray.current;
    const cards = [...tray.querySelectorAll('[data-numbered]')].map((card) => ({
      card,
      heading: card.querySelector('.approval-option-heading'),
      measure: card.querySelector('.approval-option-measure'),
    }));

    if (cards.length === 0 || cards.length !== options.length) return;

    function updateLayout() {
      // Measure the answer by itself. CSS wraps the recommendation independently.
      const fits = cards.every(({ card, heading, measure }) => {
        const { paddingLeft, paddingRight, borderLeftWidth, borderRightWidth, columnGap } =
          getComputedStyle(card);
        const innerWidth =
          card.getBoundingClientRect().width -
          parseFloat(paddingLeft) -
          parseFloat(paddingRight) -
          parseFloat(borderLeftWidth) -
          parseFloat(borderRightWidth);
        const inlineWidth =
          heading.getBoundingClientRect().width +
          parseFloat(columnGap) +
          measure.getBoundingClientRect().width;

        return !/[\r\n]/.test(measure.textContent) && inlineWidth <= innerWidth;
      });

      tray.toggleAttribute('data-inline-options', fits);
    }

    const observer = new ResizeObserver(updateLayout);
    for (const { card, heading, measure } of cards) {
      observer.observe(card);
      observer.observe(heading);
      observer.observe(measure);
    }
    updateLayout();
    return () => {
      observer.disconnect();
      tray.removeAttribute('data-inline-options');
    };
  }, [options]);

  return (
    <div className="workflow-swap @container/approval-detail grid min-w-0 gap-[calc(12*var(--review-pixel))]">
      <div
        className={
          approvalPanel +
          ' px-[calc(10*var(--review-pixel))] pt-[calc(13*var(--review-pixel))] pb-[calc(10*var(--review-pixel))]'
        }
      >
        <p className="mx-[calc(10*var(--review-pixel))] flex items-center gap-[calc(6*var(--review-pixel))] text-[length:calc(12*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(22*var(--review-pixel))] text-(color:--color-sub-text)">
          <span
            aria-hidden="true"
            className="h-[calc(12*var(--review-pixel))] w-[calc(3*var(--review-pixel))] shrink-0 rounded-[calc(1*var(--review-pixel))] bg-(--color-primary)"
          />
          {questionTypes[item.sourceType]}
        </p>
        <h2 className="approval-question-text mx-[calc(10*var(--review-pixel))] mt-[calc(4*var(--review-pixel))] whitespace-pre-line">
          {item.questionText}
        </h2>
        <fieldset
          ref={answerTray}
          className="approval-answer-tray mt-[calc(12*var(--review-pixel))] grid gap-[calc(8*var(--review-pixel))] rounded-[calc(15*var(--review-pixel))] p-[calc(6*var(--review-pixel))]"
          data-long-option={hasLongOption || undefined}
          style={{ '--approval-options': options.length }}
          disabled={disabled}
        >
          <legend className="sr-only">기준답안</legend>
          {options.map(({ value, label }) => {
            const number = /^[ABC]\. /.test(label) ? label.slice(0, 2) : null;
            const optionText = number ? label.slice(3) : label;
            return (
              <label
                key={value}
                data-numbered={number ? true : undefined}
                className="approval-answer workflow-control relative grid min-w-0 items-start gap-x-[calc(8*var(--review-pixel))] gap-y-[calc(4*var(--review-pixel))] rounded-[calc(12*var(--review-pixel))] px-[calc(13*var(--review-pixel))] py-[calc(8*var(--review-pixel))] has-[:enabled]:cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-(--color-primary)"
              >
                <input
                  type="radio"
                  name="referenceAnswer"
                  value={value}
                  checked={answer === value}
                  onChange={() => onAnswer(value)}
                  className="sr-only"
                />
                <span className="approval-option-content contents">
                  <span className="approval-option-heading col-start-1 row-start-1 flex w-max items-center gap-[calc(8*var(--review-pixel))]">
                    <span
                      className="approval-option-radio relative grid size-[calc(16*var(--review-pixel))] shrink-0 place-items-center"
                      aria-hidden="true"
                    >
                      <FigmaImage
                        src={radioIcon}
                        alt=""
                        className="absolute inset-0 block size-full"
                      />
                      {answer === value && (
                        <FigmaImage
                          src={selectedRadioIcon}
                          alt=""
                          className="relative size-[calc(8*var(--review-pixel))]"
                        />
                      )}
                    </span>
                    {number && (
                      <span className="approval-option-number text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(20*var(--review-pixel))] font-semibold">
                        {number}
                      </span>
                    )}
                  </span>
                  <span className="approval-option-text col-start-2 row-start-1 text-left whitespace-pre-line">
                    {optionText}
                  </span>
                </span>
                {number && (
                  <span aria-hidden="true" className="invisible absolute inset-0 overflow-clip">
                    <span className="approval-option-measure absolute w-max whitespace-nowrap">
                      {optionText}
                    </span>
                  </span>
                )}
                {item.aiReferenceAnswer === value && (
                  <span className="approval-option-recommendation approval-meta-text col-span-full row-start-2 self-end justify-self-end rounded-[calc(6*var(--review-pixel))] bg-(--approval-ivory) px-[calc(8*var(--review-pixel))] py-[calc(2*var(--review-pixel))] text-center">
                    AI 생성 응답
                  </span>
                )}
              </label>
            );
          })}
        </fieldset>
      </div>
      <AnswerEvidence item={item} reviewDocuments={reviewDocuments} />
      {children}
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
      className="approval-panel workflow-dialog fixed inset-0 m-auto max-h-[90dvh] w-[calc(480*var(--review-pixel))] max-w-[95vw] overflow-y-auto rounded-[calc(14*var(--review-pixel))] px-[calc(24*var(--review-pixel))] pt-[calc(24*var(--review-pixel))] pb-[calc(20*var(--review-pixel))] leading-[normal] text-(color:--color-text) backdrop:bg-slate-900/25"
    >
      <h2
        id="missing-title"
        className="text-[length:calc(24*var(--review-pixel)*var(--sona-font-scale))] font-semibold text-(color:--color-hover)"
      >
        아직 승인하지 않은 문항이 있어요
      </h2>
      <p className="mt-[calc(8*var(--review-pixel))] text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] text-(color:--color-sub-text)">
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
              className="approval-panel flex min-h-[calc(48*var(--review-pixel))] w-full items-center justify-between gap-[calc(12*var(--review-pixel))] rounded-[calc(8*var(--review-pixel))] px-[calc(14*var(--review-pixel))] py-2 text-left text-(color:--color-link)"
            >
              <span className="min-w-0 text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(20*var(--review-pixel))] font-medium wrap-anywhere">
                문항 {questions.findIndex((item) => item.questionId === question.questionId) + 1} ·{' '}
                {titleOf(question)}
              </span>
              <span className="shrink-0 text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))]">
                검토하기
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-[calc(20*var(--review-pixel))] flex justify-end">
        <button
          type="button"
          autoFocus
          onClick={() => void closeWorkflowDialog(dialog.current, onClose)}
          className={approvalAction + ' min-w-[calc(84*var(--review-pixel))]'}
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
  const location = useLocation();
  const resumeState =
    location.state?.resumedReviewId === String(reviewId) ? location.state : undefined;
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

  const personaStep = review.data?.currentStep === 'PERSONA_SELECT';
  const questionId = selected?.questionId;
  const item = detail.data;
  const reviewQuestions = questions.map((question) =>
    Object.hasOwn(answers, question.questionId) && question.status === 'APPROVED'
      ? { ...question, status: 'SELECTED' }
      : question,
  );
  const allApproved = canCompleteApproval(reviewQuestions);
  const completedPanel = allApproved && !showApprovedDetail;
  const savedApproval = selected?.status === 'APPROVED' && item?.status === 'APPROVED';
  const hasDraft = Object.hasOwn(answers, questionId);
  const answer = answers[questionId] ?? item?.referenceAnswer;
  const canApprove =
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
    if (action === 'back') {
      // 05 화면이 단계를 되돌리게 표시를 넘긴다 (브라우저 뒤로 가기는 표시가 없어 지금 단계 화면으로 돌아온다)
      navigate(questionPath, { state: { ...resumeState, stepBack: issueStepBack() } });
      return;
    }
    if (action === 'complete' && personaStep) {
      navigate(personaPath, { state: resumeState });
      return;
    }
    try {
      const result = await perform({ action, targetId: questionId, referenceAnswer: answer });
      if (!result || !mounted.current) return;
      if (action === 'complete') navigate(personaPath, { state: resumeState });
      if (action === 'approve') {
        setAnswers((current) => {
          const copy = { ...current };
          delete copy[questionId];
          return copy;
        });
        const nextId = nextApprovalAction(reviewQuestions, questionId);
        if (nextId != null) select(nextId);
        else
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
        action === 'approve' && error.code === 'REVIEW_LOCKED'
          ? '실험이 시작된 검수는 기준답안을 변경할 수 없어요.'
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
        <ApprovalLogout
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
      contentClassName="question-approval workflow-enter"
      headerStart={
        <ReviewPreviousStep
          destination="검증 질문 선택"
          disabled={unavailable || !available}
          onClick={() => void run('back')}
        />
      }
    >
      <div className="approval-heading flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-[length:calc(32*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(45*var(--review-pixel))] font-semibold">
            검증 문항 승인
          </h1>
          <p className="mt-[calc(6*var(--review-pixel))] text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] leading-[calc(23*var(--review-pixel))] text-(color:--color-sub-text)">
            AI가 제안한 기준답안과 약관 근거를 확인한 뒤 문항별로 승인하세요.
          </p>
        </div>
        <div className="mt-[calc(8*var(--review-pixel))]">
          <ReviewSteps clay steps={steps} current="06 검증 문항 승인" />
        </div>
      </div>

      <div className={approvalGrid}>
        <ApprovalQuestionList
          questions={reviewQuestions}
          currentId={completedPanel ? null : questionId}
          disabled={busy}
          onSelect={select}
        />
        <section
          key={completedPanel ? 'completed' : questionId}
          tabIndex={0}
          aria-label="문항 상세"
          aria-busy={review.isPending || list.isFetching || detail.isFetching || busy}
          className={
            (item && !completedPanel && !detail.isError && !review.isError && !list.isError
              ? ''
              : approvalPanel) + ' approval-content-scroll'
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
            <p className="p-5 text-(color:--color-sub-text)" role="status">
              선택한 문항을 불러오는 중이에요.
            </p>
          ) : !available ? (
            <p className="p-5 text-(color:--color-sub-text)">
              현재 단계에서 문항 승인을 진행할 수 없어요.
            </p>
          ) : questions.length === 0 ? (
            <p className="p-5 text-(color:--color-sub-text)">
              승인할 문항이 없어요. 이전 단계에서 검증 질문을 선택해 주세요.
            </p>
          ) : completedPanel ? (
            <div className="workflow-swap px-[calc(26*var(--review-pixel))] py-[calc(34*var(--review-pixel))] leading-[normal]">
              <p className="text-[length:calc(15*var(--review-pixel)*var(--sona-font-scale))] text-(color:--color-correct-text)">
                승인 완료
              </p>
              <h2 className="mt-[calc(34*var(--review-pixel))] text-[length:calc(28*var(--review-pixel)*var(--sona-font-scale))] font-semibold">
                선택한 문항을 모두 승인했어요.
              </h2>
              <p className="mt-[calc(44*var(--review-pixel))] text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] text-(color:--color-sub-text)">
                승인한 기준답안으로 페르소나의 응답을 채점해요.
              </p>
              <p className="mt-[calc(23*var(--review-pixel))] text-[length:calc(16*var(--review-pixel)*var(--sona-font-scale))] text-(color:--color-sub-text)">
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
            <ApprovalDetail
              key={item.questionId}
              item={item}
              reviewDocuments={review.data?.documents}
              options={approvalAnswerOptions(item)}
              answer={answer}
              disabled={unavailable || detail.isFetching}
              onAnswer={changeAnswer}
            />
          ) : (
            <p className="p-5 text-(color:--color-sub-text)" role="status">
              문항 상세를 불러오는 중이에요.
            </p>
          )}
        </section>
      </div>

      <footer className={approvalFooter}>
        <div
          className={`flex min-h-[calc(44*var(--review-pixel))] min-w-0 basis-full flex-col justify-center text-center leading-[normal] text-(color:--color-sub-text) sm:flex-1 ${allApproved ? 'text-[length:calc(15*var(--review-pixel)*var(--sona-font-scale))]' : 'text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))]'}`}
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
            data-tone="primary"
            className={approvalAction + ' w-[calc(194*var(--review-pixel))]'}
            disabled={unavailable || !available || list.isError || review.isError}
            onClick={() => void run('complete')}
          >
            {busy ? '확인 중…' : '페르소나 선택으로'}
          </button>
        ) : (
          <>
            <button
              type="button"
              data-tone="primary"
              className={approvalAction + ' w-[calc(152*var(--review-pixel))]'}
              disabled={unavailable || !canApprove || list.isError || review.isError}
              onClick={() => void run('approve')}
            >
              {busy ? '처리 중…' : '답안 승인'}
            </button>
            <button
              type="button"
              data-tone="mist"
              className={approvalAction + ' w-[calc(152*var(--review-pixel))]'}
              disabled={unavailable || !questions.length || list.isError || review.isError}
              onClick={next}
            >
              다음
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
