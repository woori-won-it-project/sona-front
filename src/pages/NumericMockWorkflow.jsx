import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import documentIcon from '@/assets/review-home/document.svg';
import radioIcon from '@/assets/question-approval/radio.svg';
import selectedRadioIcon from '@/assets/question-approval/radio-selected.svg';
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
import { ApprovalQuestionList } from './QuestionApprovalPage';
import { getPersonaPanel, togglePersonaId } from './personaConfigurationState';
import { questionTypes } from './questionSelectionState';
import { workflowMotionAllowed } from './workflowMotion';

const numericAction =
  'workflow-control workflow-press inline-flex items-center justify-center rounded-lg bg-[#0067ac] px-4 py-2 font-semibold text-white enabled:hover:bg-[#005b99] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067ac]';
const secondary =
  'workflow-control workflow-press inline-flex items-center rounded-lg border border-[#dce5ef] bg-white px-4 py-2 text-[#0067ac] hover:bg-[#eaf5fc]';
const panel = personaCard + ' min-w-0 bg-white p-[calc(18*var(--review-pixel))]';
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

function Approval({ review, reviewId, paths, refresh, navigate }) {
  const questions = numericQuestionsFor(review);
  const labels = getMockQuestionReview(reviewId, 'numeric')?.questions ?? [];
  const [selected, setSelected] = useState(null);
  const current = questions.find(({ questionId }) => questionId === selected) ?? questions[0];
  const questionText =
    current?.questionText ??
    labels.find((row) => row.questionId === current?.questionId)?.questionText;
  const active = isNumericRunActive(review);
  const allApproved = questions.length > 0 && questions.every((item) => item.approved);
  const showCompletion = allApproved && selected === null;
  if (!current) return <Empty to={paths.questions}>먼저 검증 질문을 선택하고 확정해 주세요.</Empty>;
  return (
    <>
      <div className="grid min-h-0 gap-[calc(20*var(--review-pixel))] lg:h-[calc(432*var(--review-pixel))] lg:grid-cols-[minmax(0,304fr)_minmax(0,656fr)]">
        <ApprovalQuestionList
          questions={questions.map((item) => ({
            questionId: item.questionId,
            title: item.title ?? '직접 작성 질문',
            status: item.approved ? 'APPROVED' : 'SELECTED',
          }))}
          currentId={showCompletion ? null : current.questionId}
          onSelect={setSelected}
        />
        <section className={panel + ' overflow-y-auto'} aria-label="숫자 선택지 및 기준 정답">
          {showCompletion ? (
            <div className="workflow-swap p-[calc(10*var(--review-pixel))]">
              <p className="text-sm font-medium text-[#15803d]">승인 완료</p>
              <h2 className="mt-[calc(34*var(--review-pixel))] text-[length:calc(28*var(--review-pixel))] font-semibold">
                선택한 문항을 모두 승인했어요.
              </h2>
              <p className="mt-[calc(36*var(--review-pixel))] text-[#64748b]">
                승인한 기준답안으로 페르소나의 응답을 채점해요.
              </p>
              <p className="mt-3 text-[#64748b]">
                문항을 다시 선택하면 승인한 기준답안과 약관 근거를 확인할 수 있어요.
              </p>
            </div>
          ) : current.options ? (
            <>
              <p className="flex items-center gap-[calc(6*var(--review-pixel))] text-[length:calc(14*var(--review-pixel))] leading-[calc(23*var(--review-pixel))]">
                <span
                  aria-hidden="true"
                  className="h-[calc(12*var(--review-pixel))] w-[calc(3*var(--review-pixel))] rounded-[calc(1*var(--review-pixel))] bg-[#64748b]"
                />
                {questionTypes.MISUNDERSTANDING}
              </p>
              <h2 className="mt-[calc(12*var(--review-pixel))] text-[length:calc(19*var(--review-pixel))] leading-[calc(23*var(--review-pixel))] font-medium wrap-anywhere">
                {current.questionText}
              </h2>
              <fieldset
                className="mt-[calc(24*var(--review-pixel))] grid min-w-0 gap-[calc(14*var(--review-pixel))] min-[600px]:grid-cols-2"
                disabled={active}
              >
                <legend className="sr-only">기준 정답</legend>
                {current.options.map((option) => (
                  <label
                    key={option.id}
                    className={
                      'workflow-control flex min-h-[calc(54*var(--review-pixel))] items-center gap-[calc(10*var(--review-pixel))] rounded-[calc(12*var(--review-pixel))] border border-[#e2e8f0] pr-[calc(13*var(--review-pixel))] pl-[calc(17*var(--review-pixel))] shadow-[0_2px_4px_rgba(23,43,77,0.09)] has-[:enabled]:cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#0067ac] ' +
                      (option.id === current.correctOptionId
                        ? 'border-[#b8d5e8]! bg-[#eaf5fc]'
                        : 'bg-white')
                    }
                  >
                    <input
                      type="radio"
                      name="numeric-reference-answer"
                      className="sr-only"
                      aria-label={option.label}
                      aria-describedby={
                        option.id === current.recommendedOptionId
                          ? 'numeric-recommended-answer'
                          : undefined
                      }
                      checked={option.id === current.correctOptionId}
                      onChange={() => {
                        selectNumericAnswer(reviewId, current.questionId, option.id);
                        refresh();
                      }}
                    />
                    <span
                      className="relative grid size-[calc(20*var(--review-pixel))] shrink-0 place-items-center"
                      aria-hidden="true"
                    >
                      <img
                        src={radioIcon}
                        alt=""
                        width={20}
                        height={20}
                        className="absolute inset-0 block size-full"
                      />
                      <img
                        src={selectedRadioIcon}
                        alt=""
                        width={8}
                        height={8}
                        className="workflow-control relative size-[calc(8*var(--review-pixel))]"
                        style={{ opacity: option.id === current.correctOptionId ? 1 : 0 }}
                      />
                    </span>
                    <span
                      className={
                        'workflow-control text-[length:calc(15*var(--review-pixel))] leading-none ' +
                        (option.id === current.correctOptionId ? 'font-medium text-[#0067ac]' : '')
                      }
                    >
                      {option.label}
                    </span>
                    {option.id === current.recommendedOptionId && (
                      <span
                        id="numeric-recommended-answer"
                        className="ml-auto grid min-h-[calc(22*var(--review-pixel))] w-[calc(94*var(--review-pixel))] place-items-center rounded-[calc(7*var(--review-pixel))] bg-[#eaf5fc] text-center text-[length:calc(11*var(--review-pixel))] leading-tight font-medium text-[#0067ac]"
                      >
                        AI 생성 응답
                      </span>
                    )}
                  </label>
                ))}
              </fieldset>
              <div className="mt-[calc(18*var(--review-pixel))] rounded-[calc(12*var(--review-pixel))] bg-[#f7f9fc] p-[calc(16*var(--review-pixel))]">
                <h3 className="flex items-center gap-[calc(8*var(--review-pixel))] text-[length:calc(15*var(--review-pixel))] leading-[calc(20*var(--review-pixel))] font-semibold">
                  <img
                    src={documentIcon}
                    alt=""
                    width={24}
                    height={28}
                    className="h-auto w-[calc(16*var(--review-pixel))] shrink-0"
                  />
                  답안 근거
                </h3>
                <div className="mt-[calc(6*var(--review-pixel))] space-y-1 text-[length:calc(13*var(--review-pixel))] leading-[calc(21*var(--review-pixel))]">
                  <p>{current.evidence}</p>
                  <p className="text-[#52647a]">{current.misconception}</p>
                  <p className="text-[#52647a]">
                    {current.source} · {current.clause} · p.{current.page}
                  </p>
                </div>
              </div>
              {review.runs[1] && !active && (
                <p className="mt-2 text-sm text-[#52647a]">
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
            </>
          ) : (
            <>
              {questionText && (
                <h2 className="text-[length:calc(19*var(--review-pixel))] leading-[calc(23*var(--review-pixel))] font-medium wrap-anywhere">
                  {questionText}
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
      <footer
        className={
          panel +
          ' flex min-h-[calc(94*var(--review-pixel))] flex-wrap items-center justify-end gap-3'
        }
      >
        <p className="flex-1 text-center text-sm text-[#64748b]">
          {allApproved
            ? '모든 문항의 기준답안이 승인되었어요.'
            : '숫자 선택지에서 기준 정답을 고르고 약관 근거를 확인해 주세요.'}
        </p>
        {!showCompletion && (
          <button
            type="button"
            className={numericAction + ' min-w-[calc(152*var(--review-pixel))]'}
            disabled={current.approved || active || Boolean(current.approvalIssue)}
            onClick={() => {
              const saved = approveNumericQuestion(reviewId, current.questionId);
              if (numericQuestionsFor(saved).every((item) => item.approved)) setSelected(null);
              refresh();
            }}
          >
            {current.approved ? '문항 승인 완료' : '문항 승인'}
          </button>
        )}
        <button
          type="button"
          className={numericAction + ' min-w-[calc(148*var(--review-pixel))]'}
          disabled={!allApproved}
          onClick={() => navigate(paths.personas, { viewTransition: workflowMotionAllowed() })}
        >
          페르소나 선택으로
        </button>
      </footer>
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
      <div className="flex min-h-0 flex-col lg:h-[calc(589*var(--review-pixel))]">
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
        <ol className="mb-4 max-h-32 list-decimal space-y-1 overflow-y-auto pl-5">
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
        ' min-h-[calc(276*var(--review-pixel))] px-[calc(26*var(--review-pixel))] py-[calc(26*var(--review-pixel))]'
      }
      aria-label="실험 상태"
    >
      <p
        role="status"
        className={
          'text-sm font-medium ' +
          (done ? 'text-[#15803d]' : failed ? 'text-[#b91c1c]' : 'text-[#0067ac]')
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
      <p className="mt-2 text-sm text-[#64748b]">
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
            className={numericAction}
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
          className={numericAction + ' mt-4'}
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
      '보험상품에 대한 이해도를 검증할 가상 소비자를 선택해 주세요.',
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
      ? [questionStep, approvalStep, personaStep]
      : selecting
        ? [approvalStep, personaStep, '08 분석 리포트']
        : null;
  let content;
  if (section === 'approval')
    content = <Approval {...{ review, reviewId, paths, refresh, navigate }} />;
  if (section === 'personas')
    content = <PersonaSelection {...{ review, reviewId, paths, params, refresh }} />;
  return (
    <ReviewWorkspaceLayout
      homePath="/reviews?mock=1"
      reportPath={paths.report(1)}
      headerStart={previous && <ReviewPreviousStep to={previous[0]} destination={previous[1]} />}
      contentClassName="workflow-enter"
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-[length:calc(32*var(--review-pixel))] leading-[calc(45*var(--review-pixel))] font-semibold">
            {heading}
          </h1>
          {description && (
            <p className="mt-[calc(4*var(--review-pixel))] text-[length:calc(16*var(--review-pixel))] leading-[calc(23*var(--review-pixel))] text-[#64748b]">
              {description}
            </p>
          )}
        </div>
        {steps && (
          <div className="mt-[calc(8*var(--review-pixel))]">
            <ReviewSteps steps={steps} current={selecting ? personaStep : approvalStep} />
          </div>
        )}
      </header>
      <div
        className={
          'flex min-w-0 flex-col ' +
          (section === 'approval'
            ? 'mt-[calc(26*var(--review-pixel))] gap-[calc(26*var(--review-pixel))]'
            : selecting
              ? ''
              : 'mt-[calc(18*var(--review-pixel))] gap-[calc(16*var(--review-pixel))]')
        }
      >
        {content}
      </div>
    </ReviewWorkspaceLayout>
  );
}
