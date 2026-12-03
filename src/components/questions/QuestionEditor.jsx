import { useEffect, useId, useRef, useState } from 'react';
import { closeWorkflowDialog } from '@/pages/workflowMotion';
import alertIcon from '@/assets/document-registration/alert.svg';
import { selectionLimitMessage } from '@/pages/questionSelectionState';
import {
  maxQuestionLength,
  validateQuestion,
  validationErrors,
  validationWarningKey,
} from '@/utils/questionValidation';

const editorButton =
  'workflow-control workflow-press sona-clay h-[calc(34*var(--q))] rounded-[calc(8*var(--q))] px-[calc(12*var(--q))]';

export default function QuestionEditor({
  question,
  questions,
  validating,
  onClose,
  onSubmit,
  pendingManual,
  onCheck,
  mock,
}) {
  const [value, setValue] = useState(question?.text ?? '');
  const [showInputError, setShowInputError] = useState(false);
  const [serverFailure, setServerFailure] = useState(null);
  const [advisory, setAdvisory] = useState('');
  const [warning, setWarning] = useState(null);
  const dialog = useRef(null);
  const field = useRef(null);
  const titleId = useId();
  const fieldId = useId();
  const validation = validateQuestion(value, questions, question?.id);
  const serverError = serverFailure?.message;
  const inputError = validation.status === 'BLOCK' ? validation.reason : null;
  const errorMessage =
    !pendingManual && (showInputError || inputError === 'length') && inputError
      ? validationErrors[inputError]
      : serverError;
  const warningMessage = advisory || (warning && validationErrors[warning.reason]);
  const message = errorMessage || warningMessage;
  const match = errorMessage
    ? (validation.match ?? serverFailure?.match)
    : !advisory && warning?.match;

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    if ((serverError || advisory) && !validating) field.current.focus();
  }, [serverError, advisory, validating]);

  const dismiss = () => void closeWorkflowDialog(dialog.current, onClose);

  async function submit(event) {
    event.preventDefault();
    setShowInputError(true);
    if (validating) return;
    if (!pendingManual && inputError) {
      field.current.focus();
      return;
    }
    setServerFailure(null);
    const confirmedWarning = warning ? validationWarningKey(warning) : undefined;
    if (
      !pendingManual &&
      validation.status === 'WARNING' &&
      confirmedWarning !== validationWarningKey(validation)
    ) {
      setWarning(validation);
      field.current.focus();
      return;
    }
    const result = pendingManual
      ? await onCheck()
      : await onSubmit(value.trim(), question?.id, {
          confirmedWarning,
          acceptAdvisory: Boolean(advisory),
        });
    if (result.status === 'success') dismiss();
    if (result.status === 'warning') {
      setWarning(result);
      field.current.focus();
    }
    if (result.status === 'advisory') setAdvisory(validationErrors[result.reason]);
    if (result.status === 'invalid') {
      setAdvisory('');
      setServerFailure({
        message: result.message ?? validationErrors[result.reason],
        match: result.match,
      });
    }
    if (result.status === 'limit') setServerFailure({ message: selectionLimitMessage });
    if (result.status === 'check' || result.status === 'unconfirmed') {
      setServerFailure({ message: result.message });
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!validating) dismiss();
      }}
      className="question-editor workflow-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(520*var(--q))] max-w-[calc(100%-2rem)] overflow-auto p-[calc(22*var(--q))] text-(color:--color-text) backdrop:bg-(--color-text)/20"
    >
      <form onSubmit={submit} aria-busy={validating}>
        <h2
          id={titleId}
          className="text-[length:calc(18*var(--q))] leading-[calc(27*var(--q))] font-semibold text-(color:--question-ink)"
        >
          {question ? '질문 수정' : '질문 직접 작성'}
        </h2>
        <label
          htmlFor={fieldId}
          className="mt-[calc(14*var(--q))] block text-[length:calc(13*var(--q))] leading-[calc(18*var(--q))] font-medium text-(color:--color-sub-text)"
        >
          검증 질문
        </label>
        <textarea
          id={fieldId}
          ref={field}
          rows={3}
          value={value}
          disabled={validating || Boolean(pendingManual)}
          aria-invalid={Boolean(errorMessage)}
          aria-describedby={[
            !errorMessage && !validating && fieldId + '-guide',
            fieldId + '-count',
            message && fieldId + '-error',
          ]
            .filter(Boolean)
            .join(' ')}
          placeholder={
            mock
              ? '보험상품의 보장 기간, 횟수 또는 금액을 묻는 질문을 입력하세요.'
              : '검증하고 싶은 질문을 입력하세요.'
          }
          onChange={(event) => {
            setValue(event.target.value);
            setServerFailure(null);
            setAdvisory('');
            setWarning(null);
            setShowInputError(false);
          }}
          onBlur={() => setShowInputError(true)}
          className="mt-[calc(6*var(--q))] block h-[calc(96*var(--q))] w-full resize-none rounded-[calc(10*var(--q))] border border-(--color-border) px-[calc(12*var(--q))] py-[calc(9*var(--q))] text-[length:calc(15*var(--q))] leading-[calc(22*var(--q))] text-(color:--question-ink) placeholder:text-(color:--color-sub-text) focus-visible:outline-2 focus-visible:outline-(--color-primary) aria-invalid:border-red-600"
        />
        <div className="mt-[calc(6*var(--q))] flex min-h-[calc(17*var(--q))] justify-between gap-[calc(8*var(--q))] text-[length:calc(12*var(--q))] leading-[calc(17*var(--q))]">
          <p
            id={fieldId + '-error'}
            role="alert"
            className={`flex min-w-0 items-start gap-[calc(4*var(--q))] ${errorMessage ? 'text-red-700' : 'text-amber-800'}`}
          >
            {message && (
              <>
                {errorMessage && (
                  <img src={alertIcon} alt="" className="mt-px size-[calc(14*var(--q))] shrink-0" />
                )}
                <span className="min-w-0 wrap-anywhere">
                  {message}
                  {match && (
                    <span className="mt-[calc(3*var(--q))] block text-(color:--color-sub-text)">
                      {errorMessage ? '기존 등록 문항' : '가장 유사한 문항'} · Q{match.id}.{' '}
                      {match.text}
                    </span>
                  )}
                </span>
              </>
            )}
          </p>
          <span
            id={fieldId + '-count'}
            className="shrink-0 text-(color:--color-sub-text) tabular-nums"
          >
            {[...value.trim()].length}/{maxQuestionLength}
          </span>
        </div>
        {!errorMessage && !validating && (
          <p
            id={fieldId + '-guide'}
            className="text-[length:calc(12*var(--q))] leading-[calc(17*var(--q))] text-(color:--color-sub-text)"
          >
            {mock
              ? '개발용 목업 예시예요.'
              : '금액, 기간, 횟수 등 숫자 하나로 답할 수 있는 질문을 입력해 주세요.'}
          </p>
        )}
        <div className="mt-[calc(12*var(--q))] flex flex-wrap justify-end gap-[calc(8*var(--q))] text-[length:calc(13*var(--q))] leading-[calc(18*var(--q))] font-medium">
          <button
            type="button"
            disabled={validating}
            onClick={dismiss}
            data-tone="mist"
            data-question-action="editor-cancel"
            className={editorButton + ' min-w-[calc(80*var(--q))]'}
          >
            취소
          </button>
          <button
            type="submit"
            disabled={
              validating ||
              (!pendingManual &&
                (inputError === 'empty' ||
                  inputError === 'length' ||
                  Boolean(showInputError && inputError)))
            }
            data-question-action="editor-save"
            className={editorButton + ' min-w-[calc(124*var(--q))]'}
          >
            {validating
              ? pendingManual?.jobId
                ? '질문 처리 중…'
                : '질문 확인 중…'
              : pendingManual
                ? pendingManual.jobId
                  ? '처리 상태 확인'
                  : '질문 목록 확인'
                : warningMessage
                  ? '확인하고 저장'
                  : question
                    ? '수정 저장'
                    : '추가하고 선택'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
