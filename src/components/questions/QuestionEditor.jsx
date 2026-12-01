import { useEffect, useId, useRef, useState } from 'react';
import { closeWorkflowDialog } from '@/pages/workflowMotion';
import alertIcon from '@/assets/document-registration/alert.svg';
import { selectionLimitMessage } from '@/pages/questionSelectionState';
import {
  maxQuestionLength,
  validateQuestionForMode,
  validationErrors,
  validationWarningKey,
} from '@/utils/questionValidation';

export default function QuestionEditor({
  question,
  questions,
  validating,
  onClose,
  onSubmit,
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
  const validation = validateQuestionForMode(value, questions, question?.id, mock);
  const serverError = serverFailure?.message;
  const inputError = validation.status === 'BLOCK' ? validation.reason : null;
  const errorMessage =
    (showInputError || inputError === 'length') && inputError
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
    if (inputError) {
      field.current.focus();
      return;
    }
    setServerFailure(null);
    const confirmedWarning = warning ? validationWarningKey(warning) : undefined;
    if (validation.status === 'WARNING' && confirmedWarning !== validationWarningKey(validation)) {
      setWarning(validation);
      field.current.focus();
      return;
    }
    const result = await onSubmit(value.trim(), question?.id, {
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
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!validating) dismiss();
      }}
      className="workflow-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(560*var(--q))] max-w-[calc(100%-2rem)] overflow-auto rounded-[calc(16*var(--q))] border border-[#e2e8f0] bg-white p-[calc(23*var(--q))] text-[#172b4d] shadow-[0_2px_8px_#172b4d14] backdrop:bg-[#172b4d]/20"
    >
      <form onSubmit={submit} aria-busy={validating}>
        <h2
          id={titleId}
          className="text-[length:calc(22*var(--q))] leading-[calc(28*var(--q))] font-medium"
        >
          {question ? '질문 수정' : '질문 직접 작성'}
        </h2>
        <label
          htmlFor={fieldId}
          className="mt-[calc(21*var(--q))] block text-[length:calc(14*var(--q))] text-[#64748b]"
        >
          검증 질문
        </label>
        <textarea
          id={fieldId}
          ref={field}
          rows={3}
          value={value}
          disabled={validating}
          aria-invalid={Boolean(errorMessage)}
          aria-describedby={
            message
              ? fieldId + '-guide ' + fieldId + '-count ' + fieldId + '-error'
              : fieldId + '-guide ' + fieldId + '-count'
          }
          placeholder={
            mock ? '예: 암보험의 면책기간은 며칠인가요?' : '검증하고 싶은 질문을 입력하세요.'
          }
          onChange={(event) => {
            setValue(event.target.value);
            setServerFailure(null);
            setAdvisory('');
            setWarning(null);
            setShowInputError(false);
          }}
          onBlur={() => setShowInputError(true)}
          className="mt-[calc(8*var(--q))] block h-[calc(112*var(--q))] w-full resize-none rounded-[calc(14*var(--q))] border border-[#dce5ef] px-[calc(15*var(--q))] py-[calc(10*var(--q))] text-[length:calc(16*var(--q))] shadow-[0_2px_8px_#172b4d14] placeholder:text-[#64748b] focus-visible:outline-2 focus-visible:outline-[#0067ac] aria-invalid:border-red-600"
        />
        <div className="mt-1 flex min-h-[calc(21*var(--q))] justify-between gap-2 text-[length:calc(12*var(--q))]">
          <p
            id={fieldId + '-error'}
            role="alert"
            className={`flex min-w-0 items-start gap-1 ${errorMessage ? 'text-red-700' : 'text-amber-800'}`}
          >
            {message && (
              <>
                {errorMessage && (
                  <img src={alertIcon} alt="" className="size-[calc(14*var(--q))] shrink-0" />
                )}
                <span className="min-w-0 wrap-anywhere">
                  {message}
                  {match && (
                    <span className="mt-1 block text-[#52647a]">
                      {errorMessage ? '기존 등록 문항' : '가장 유사한 문항'} · Q{match.id}.{' '}
                      {match.text}
                    </span>
                  )}
                </span>
              </>
            )}
          </p>
          <span id={fieldId + '-count'} className="shrink-0 text-[#64748b]">
            {[...value.trim()].length}/{maxQuestionLength}
          </span>
        </div>
        <p id={fieldId + '-guide'} className="text-[length:calc(12*var(--q))] text-[#64748b]">
          {mock
            ? '보험금, 보장기간, 지급 횟수 등 소비자가 오해할 수 있는 구체적인 수치를 확인하는 질문을 작성해 주세요. 예: 암 주요치료비는 연간 최대 몇 회 지급되나요?'
            : '현재 서버에서는 예 또는 아니오로 답하는 질문을 승인할 수 있어요.'}
        </p>
        <div className="mt-[calc(6*var(--q))] flex justify-end gap-[calc(8*var(--q))] text-[length:calc(14*var(--q))] font-semibold">
          <button
            type="button"
            disabled={validating}
            onClick={dismiss}
            className="workflow-control workflow-press h-[calc(40*var(--q))] w-[calc(85*var(--q))] rounded-[calc(10*var(--q))] border border-[#dce5ef] text-[#64748b]"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={inputError === 'empty' || inputError === 'length' || validating}
            className="workflow-control workflow-press h-[calc(40*var(--q))] w-[calc(156*var(--q))] rounded-[calc(10*var(--q))] bg-[#0067ac] text-white shadow-[0_2px_4px_#172b4d17] disabled:text-[#dbe7f1]"
          >
            {validating
              ? '질문 확인 중…'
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
