import { useEffect, useId, useRef } from 'react';
import {
  Navigate,
  useBlocker,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router';
import alertIcon from '@/assets/document-registration/alert.svg';
import DocumentUploadCard from '@/components/documents/DocumentUploadCard';
import ReviewFilenameDialog from '@/components/documents/ReviewFilenameDialog';
import ReviewSidebarLogout from '@/components/layout/ReviewSidebarLogout';
import ReviewSteps from '@/components/layout/ReviewSteps';
import ReviewWorkspaceLayout from '@/components/layout/ReviewWorkspaceLayout';
import { useDocumentRegistration } from '@/hooks/useDocumentRegistration';
import { useReviewFilenameConfirmation } from '@/hooks/useReviewFilenameConfirmation';
import { createAnalysisIntent } from './analysisProgressState';
import { documentReviewPath, fileErrors, hasRequiredDocuments } from './documentRegistrationState';
import { resumePath } from './reviewHomeState';
import { workflowMotionAllowed } from './workflowMotion';
import './documentRegistration.css';

const steps = ['02 검수 홈', '03 문서 등록', '04 분석 진행'];

const fields = [
  {
    kind: 'summary',
    title: '상품요약서(설명서)',
    description: '상품요약서·설명서 PDF를 여기에 놓으세요.',
  },
  {
    kind: 'policy',
    title: '약관',
    description: '보험약관 PDF를 여기에 놓으세요.',
  },
];

const analysisHints = {
  empty: '상품설명서와 약관을 모두 첨부하면 분석을 시작할 수 있어요.',
  summary: '약관을 추가하면 분석을 시작할 수 있어요.',
  policy: '상품설명서를 추가하면 분석을 시작할 수 있어요.',
  ready: '분석 시작을 누르면 첨부 파일을 저장해요.',
  uploading: '파일을 업로드하고 있어요.',
};

function analysisHint(documents, uploading) {
  if (uploading) return analysisHints.uploading;
  if (documents.summary && documents.policy) return analysisHints.ready;
  if (documents.summary) return analysisHints.summary;
  if (documents.policy) return analysisHints.policy;
  return analysisHints.empty;
}

function useConfirmLeaving(isBusy, hasPendingWork, hasSavedChanges) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (hasPendingWork() || hasSavedChanges) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    const message = hasSavedChanges
      ? '저장하지 않은 문서 변경이 있어요. 변경 사항을 버리고 나가시겠어요?'
      : '파일 작업이 진행 중이에요. 이 화면에서 나가시겠어요?';
    if (window.confirm(message)) {
      blocker.proceed();
    } else {
      blocker.reset();
    }
  }, [blocker, hasSavedChanges]);

  useEffect(() => {
    if (!isBusy && !hasSavedChanges) return;
    function beforeUnload(event) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [isBusy, hasSavedChanges]);
}

function UploadProgressDialog() {
  const dialog = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => event.preventDefault()}
      className="workflow-dialog m-auto w-[420px] max-w-[calc(100%-2rem)] rounded-[20px] bg-(--color-surface) p-6 text-center text-(color:--color-text) shadow-[0_18px_48px_#172b4d26] backdrop:bg-(--color-text)/35 backdrop:backdrop-blur-[1px]"
    >
      <div className="flex min-h-[152px] flex-col items-center justify-center">
        <span
          aria-hidden="true"
          className="size-12 shrink-0 rounded-full border-4 border-(--color-progress-track) border-t-(--color-primary) motion-safe:animate-spin"
        />
        <h2
          id={titleId}
          className="mt-5 text-[length:calc(22px*var(--sona-font-scale))] leading-7 font-semibold break-keep"
        >
          첨부 파일을 업로드하고 있어요.
        </h2>
        <p
          id={descriptionId}
          className="mt-2 text-[length:calc(15px*var(--sona-font-scale))] leading-6 text-(color:--color-sub-text)"
        >
          잠시만 기다려 주세요.
        </p>
      </div>
    </dialog>
  );
}

function UploadAlert({ id, error, onRetry, disabled, title, shake = false }) {
  return (
    <div
      id={id}
      role="alert"
      className={`workflow-feedback sona-clay${shake ? ' upload-alert-shake' : ''} flex min-h-[calc(52*var(--review-pixel))] flex-wrap items-center gap-[calc(12*var(--review-pixel))] rounded-[calc(10*var(--review-pixel))] border border-(--color-incorrect) px-[calc(16*var(--review-pixel))] py-[calc(8*var(--review-pixel))] text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))]`}
      data-tone="danger"
    >
      <img
        src={alertIcon}
        alt=""
        width={20}
        height={20}
        className="h-auto w-[calc(20*var(--review-pixel))]"
      />
      {title && <span className="sr-only">{title}: </span>}
      <span className="min-w-0 flex-1">{error}</span>
      {onRetry && (
        <button
          type="button"
          disabled={disabled}
          onClick={onRetry}
          className="workflow-control workflow-press sona-action sona-clay"
        >
          다시 시도
        </button>
      )}
    </div>
  );
}

function DocumentRegistration({
  reviewId,
  mock,
  scenario,
  homeScenario,
  search,
  homePath,
  getAnalysisPath,
  fromQuestionSelection,
}) {
  const navigate = useNavigate();
  const { key: locationKey } = useLocation();
  const registration = useDocumentRegistration({ reviewId, mock, scenario, fromQuestionSelection });
  const { detail, documents, errors, failure, uploading, locked, canRegister, hasSavedChanges } =
    registration;
  // 같은 문구의 칸별 경고는 하나로 합친다 (두 칸 모두 잘못 올려도 경고는 하나)
  const fileAlerts = [];
  const alertIdOf = {};
  for (const { kind, title } of fields) {
    if (!errors[kind]) continue;
    const message = fileErrors[errors[kind]];
    let alert = fileAlerts.find((item) => item.message === message);
    if (!alert) {
      alert = { id: `${kind}-upload-error`, message, titles: [] };
      fileAlerts.push(alert);
    }
    alert.titles.push(title);
    alertIdOf[kind] = alert.id;
  }
  useConfirmLeaving(uploading, registration.hasPendingWork, hasSavedChanges);
  const restored = Boolean(reviewId);
  const hasSavedDocuments = restored && detail.isSuccess && hasRequiredDocuments(documents);
  const questionsPath =
    fromQuestionSelection &&
    !hasSavedChanges &&
    hasSavedDocuments &&
    !detail.isFetching &&
    (mock || detail.data.currentStep === 'QUESTION_SELECT')
      ? '/questions/' + encodeURIComponent(reviewId) + search
      : null;
  const analysisPath =
    restored &&
    !fromQuestionSelection &&
    hasSavedDocuments &&
    detail.data.currentStep === 'DOC_UPLOAD'
      ? getAnalysisPath?.({ reviewId: detail.data.reviewId, search })
      : null;
  const canProceed = restored ? Boolean(questionsPath || analysisPath) : canRegister;
  const filenameCheck = useReviewFilenameConfirmation({
    mock,
    homeScenario,
    locationKey,
    documents,
    canRegister,
    checkPendingRegistration: registration.checkPendingRegistration,
    reportRegistrationFailure: registration.reportRegistrationFailure,
    register: registerAndNavigate,
  });

  function beginAnalysis() {
    if (restored) {
      if (questionsPath) {
        navigate(questionsPath);
      } else if (analysisPath) {
        navigate(analysisPath);
      }
      return;
    }
    void filenameCheck.start();
  }

  async function registerAndNavigate() {
    const result = await registration.register();
    if (!result) return;
    const destination = getAnalysisPath?.({ reviewId: result.reviewId, search });
    navigate(destination || documentReviewPath(result.reviewId, search), {
      replace: true,
      state: destination ? { analysisIntent: createAnalysisIntent(result.reviewId) } : undefined,
      viewTransition: workflowMotionAllowed(),
    });
  }

  const hasErrors = fields.some(({ kind }) => errors[kind]);
  let statusText = '';
  if (hasSavedChanges) {
    statusText = hasRequiredDocuments(documents)
      ? '현재 서버에서는 등록된 문서를 변경하고 다시 분석할 수 없어요.'
      : analysisHint(documents);
  } else if (restored) {
    if (detail.data) statusText = '등록된 검수의 문서 정보를 표시하고 있어요.';
    else if (detail.isPending) statusText = '등록된 문서를 불러오고 있어요.';
  } else if (!failure?.uncertain) {
    statusText = analysisHint(documents, uploading);
  }

  // 뒤로 가기·직접 진입: 분석이 진행 중이거나 다음 단계로 넘어간 검수는 그 화면으로 바꿔 간다.
  // 05 화면에서 문서를 보러 온 경우(질문 선택 단계)만 이 화면에 머문다
  const step =
    !mock && restored && detail.isSuccess && !detail.isFetching ? detail.data?.currentStep : null;
  const movedPath =
    step && step !== 'DOC_UPLOAD' && !(fromQuestionSelection && step === 'QUESTION_SELECT')
      ? resumePath(detail.data)
      : null;
  if (movedPath && movedPath !== '/documents/' + reviewId && !uploading)
    return <Navigate replace to={movedPath} />;

  return (
    <ReviewWorkspaceLayout
      homePath={homePath}
      viewTransition={workflowMotionAllowed()}
      contentClassName="document-registration"
      alignWorkflowHeading
      sidebarStyle="clay"
      sidebarFooter={<ReviewSidebarLogout mock={mock} disabled={uploading || filenameCheck.busy} />}
    >
      <div className="review-design-heading">
        <div>
          <h1 className="review-design-title">문서 등록</h1>
          <p className="review-design-description">
            {mock && scenario === 'numeric'
              ? '가상 보험상품의 상품설명서와 약관을 등록해 주세요.'
              : '상품요약서(설명서)와 약관을 문서 종류에 맞게 첨부해 주세요.'}
          </p>
        </div>
        <div className="review-design-steps">
          <ReviewSteps clay steps={steps} current="03 문서 등록" />
        </div>
      </div>

      <div>
        {(hasErrors || failure || (restored && detail.isError)) && (
          <div className="mb-[calc(16*var(--review-pixel))] grid gap-[calc(8*var(--review-pixel))]">
            {fileAlerts.map((alert) => (
              <UploadAlert
                // 잘못 올릴 때마다 다시 그려서 새로 알린다. 두 번째부터는 흔들어 새로 감지했음을 보여 준다
                key={`${alert.id}-${registration.errorAttempt}`}
                id={alert.id}
                error={alert.message}
                title={alert.titles.join('·')}
                shake={registration.errorAttempt > 1}
              />
            ))}
            {failure && <UploadAlert error={failure.message} />}
            {restored && detail.isError && (
              <UploadAlert
                error={
                  detail.error?.status === 404
                    ? '검수 정보를 찾을 수 없어요.'
                    : '등록된 문서를 불러오지 못했어요.'
                }
                disabled={detail.isFetching}
                onRetry={detail.error?.status === 404 ? undefined : () => void detail.refetch()}
              />
            )}
          </div>
        )}

        <div className="grid gap-[calc(16*var(--review-pixel))] md:grid-cols-2">
          {fields.map(({ kind, ...field }) => (
            <DocumentUploadCard
              key={kind}
              kind={kind}
              {...field}
              document={documents[kind]}
              uploading={uploading}
              saved={registration.isSavedDocument(kind)}
              readOnly={restored && !fromQuestionSelection}
              disabled={locked}
              errorId={alertIdOf[kind]}
              onAttach={(files) => registration.attach(kind, files)}
              onRemove={() => registration.remove(kind)}
            />
          ))}
        </div>

        <footer className="mt-[calc(27*var(--review-pixel))] flex flex-wrap items-center justify-between gap-4 border-t border-(--color-border) pt-[calc(17*var(--review-pixel))]">
          <p
            className={`workflow-control text-[length:calc(14*var(--review-pixel)*var(--sona-font-scale))] ${canProceed ? 'text-(color:--color-link)' : 'text-(color:--color-sub-text)'}`}
            aria-live="polite"
          >
            <span key={statusText} className="workflow-feedback inline-block">
              {statusText}
            </span>
          </p>
          <button
            type="button"
            disabled={!canProceed || filenameCheck.busy}
            aria-busy={uploading || filenameCheck.busy}
            onClick={beginAnalysis}
            className="workflow-control workflow-press sona-action sona-clay document-primary-action"
            data-tone="primary"
          >
            {fromQuestionSelection
              ? hasSavedChanges
                ? '분석 시작하기'
                : '검증 질문 선택으로'
              : analysisPath
                ? '분석 진행으로'
                : restored && detail.data && hasRequiredDocuments(documents)
                  ? '등록 완료'
                  : '분석 시작'}
          </button>
        </footer>
      </div>
      {filenameCheck.confirming && (
        <ReviewFilenameDialog onCancel={filenameCheck.cancel} onConfirm={filenameCheck.confirm} />
      )}
      {uploading && <UploadProgressDialog />}
    </ReviewWorkspaceLayout>
  );
}

export default function DocumentRegistrationPage(props) {
  const { reviewId } = useParams();
  const { state } = useLocation();
  const [search] = useSearchParams();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  const scenario = mock ? search.get('scenario') : null;
  const homeScenario = mock ? search.get('homeScenario') : null;
  const query = search.toString();
  return (
    <DocumentRegistration
      key={`${reviewId}:${mock}:${scenario}`}
      reviewId={reviewId}
      mock={mock}
      scenario={scenario}
      homeScenario={homeScenario}
      search={query ? '?' + query : ''}
      {...props}
      fromQuestionSelection={Boolean(reviewId && state?.fromQuestionSelection === true)}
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
