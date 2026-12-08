import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLogin } from './useLogin';
import { useExperimentReport } from './useExperimentReport';
import { useReportVersions } from './useReportVersions';
import { useRevisedDocument } from './useRevisedDocument';
import { useReviewFilenameConfirmation } from './useReviewFilenameConfirmation';
import { login } from '@/api/auth';
import { analysisReportApi } from '@/api/analysisReport';
import { listCompletedExperiments } from '@/api/experimentComparison';
import { getRevisedDocumentContext, startRevisedExperiment } from '@/api/revisedDocument';
import { reviewHomeApi } from '@/api/reviewHome';

const effects = vi.hoisted(() => []);
vi.mock('react', async (original) => ({
  ...(await original()),
  useLayoutEffect: (effect) => effects.push(effect),
}));
vi.mock('@tanstack/react-query', async (original) => ({
  ...(await original()),
  useQuery: vi.fn(),
  useMutation: vi.fn(),
  useQueryClient: () => ({}),
}));
vi.mock('./useCurrentMember', () => ({ clearCurrentMember: vi.fn() }));
vi.mock('@/api/auth', () => ({ login: vi.fn(), issueCsrfToken: vi.fn() }));
vi.mock('@/api/analysisReport', async (original) => ({
  ...(await original()),
  analysisReportApi: { getExperimentReport: vi.fn() },
}));
vi.mock('@/api/experimentComparison', () => ({ listCompletedExperiments: vi.fn() }));
vi.mock('@/api/revisedDocument', () => ({
  getRevisedDocumentContext: vi.fn(),
  startRevisedExperiment: vi.fn(),
}));
vi.mock('@/api/reviewHome', () => ({ reviewHomeApi: { list: vi.fn() } }));

const scope = { reviewId: '31', experimentId: '8', mock: false };
const signal = new AbortController().signal;

function read(callback) {
  let value;
  function Probe() {
    value = callback();
    return null;
  }
  renderToStaticMarkup(<Probe />);
  return value;
}

beforeEach(() => {
  effects.length = 0;
  vi.resetAllMocks();
  useQuery.mockReturnValue({});
  useMutation.mockImplementation((options) => ({ mutateAsync: options.mutationFn }));
});

describe('로그인 요청', () => {
  const credentials = { employeeNumber: '32006900', password: 'Aa12345!' };

  it('CSRF 거절 시 인증을 차단하고 연결을 다시 준비한 뒤 mutation을 초기화한다', async () => {
    const refetch = vi.fn().mockResolvedValue({ isSuccess: true });
    const reset = vi.fn();
    const mutateAsync = vi.fn();
    useQuery.mockReturnValue({ isSuccess: true, refetch });
    useMutation.mockReturnValue({
      error: { code: 'INVALID_CSRF_TOKEN', message: '연결 갱신 필요' },
      reset,
      mutateAsync,
    });
    const hook = read(() => useLogin(vi.fn(), false));
    expect(hook.csrfError).toBe('연결 갱신 필요');
    await hook.submitLogin(credentials);
    expect(mutateAsync).not.toHaveBeenCalled();
    await hook.retryCsrf();
    expect(refetch).toHaveBeenCalledWith({ cancelRefetch: false });
    expect(reset).toHaveBeenCalledOnce();
  });

  it('준비된 연결로만 인증하고 성공 핸들러를 호출한다', async () => {
    useQuery.mockReturnValue({ isSuccess: true });
    const onSuccess = vi.fn();
    useMutation.mockImplementation((options) => ({
      mutateAsync: async () => {
        await options.mutationFn();
        await options.onSuccess();
      },
    }));
    const hook = read(() => useLogin(onSuccess, false));
    await hook.submitLogin(credentials);
    expect(login).toHaveBeenCalledExactlyOnceWith(credentials);
    expect(onSuccess).toHaveBeenCalledOnce();
    hook.clearLoginError();
    expect(useQuery.mock.lastCall[0]).toMatchObject({ enabled: true, retry: false });
  });
});

it('동명 조회는 현재 파일명과 상품설명서 유형이 일치할 때만 사용자 확인을 기다린다', async () => {
  reviewHomeApi.list.mockResolvedValue([
    { filename: '상품설명서.pdf', documentType: 'TERMS' },
    { filename: '상품설명서.pdf', documentType: 'PRODUCT_GUIDE' },
  ]);
  const register = vi.fn();
  const hook = read(() =>
    useReviewFilenameConfirmation({
      locationKey: 'entry',
      documents: { summary: { name: '상품설명서.pdf' }, policy: { name: '약관.pdf' } },
      canRegister: true,
      checkPendingRegistration: vi.fn(),
      register,
    }),
  );
  effects[0]();
  const cleanup = effects[1]();
  await hook.start();
  expect(reviewHomeApi.list).toHaveBeenCalledOnce();
  expect(register).not.toHaveBeenCalled();
  await hook.confirm();
  await hook.confirm();
  expect(register).toHaveBeenCalledOnce();
  cleanup();
});

it('리포트와 완료 회차 목록을 검수 및 실험별로 읽고 다른 실험을 시작하지 않는다', async () => {
  const result = { summary: { accuracy: 81 } };
  const versions = [{ experimentId: 8, roundNumber: 1, status: 'COMPLETED' }];
  analysisReportApi.getExperimentReport.mockResolvedValue(result);
  listCompletedExperiments.mockResolvedValue(versions);
  read(() => useExperimentReport(scope));
  read(() => useReportVersions(scope));
  const [[report], [list]] = useQuery.mock.calls;
  expect(report.queryKey).toEqual(['experiment-report', '31', '8', 'server']);
  expect(report.enabled).toBe(true);
  await expect(report.queryFn({ signal })).resolves.toEqual(result);
  expect(analysisReportApi.getExperimentReport).toHaveBeenCalledWith(
    { reviewId: '31', experimentId: '8' },
    signal,
  );
  expect(list.queryKey).toEqual(['report-versions', '31', '8', 'server']);
  await expect(list.queryFn({ signal })).resolves.toEqual({ supported: true, versions });
  expect(listCompletedExperiments).toHaveBeenCalledWith({ reviewId: '31', signal });
  expect(useMutation).not.toHaveBeenCalled();
  read(() => useExperimentReport({ ...scope, experimentId: 'invalid' }));
  expect(useQuery.mock.lastCall[0].enabled).toBe(false);
});

it('수정본 등록은 기준 실험과 읽어 온 참가자 수를 유지하고 자동 재시도하지 않는다', async () => {
  const file = new File(['sample'], '수정본.pdf', { type: 'application/pdf' });
  const handoff = { experimentId: 9 };
  useQuery.mockReturnValue({ data: { participantCount: 12 } });
  startRevisedExperiment.mockResolvedValue(handoff);
  const { start } = read(() => useRevisedDocument(scope));
  await useQuery.mock.lastCall[0].queryFn({ signal });
  expect(getRevisedDocumentContext).toHaveBeenCalledWith({ ...scope, signal });
  await expect(start.mutateAsync(file)).resolves.toEqual(handoff);
  expect(startRevisedExperiment).toHaveBeenCalledWith({
    reviewId: '31',
    experimentId: '8',
    file,
    participantCount: 12,
    registered: undefined,
  });
  expect(useMutation.mock.lastCall[0].retry).toBe(false);
});

it('재실험 시작만 실패했으면 같은 파일로 다시 누를 때 등록 없이 시작만 다시 한다', async () => {
  const file = new File(['sample'], '수정본.pdf', { type: 'application/pdf' });
  const registered = { documentId: 40, version: 3 };
  useQuery.mockReturnValue({ data: { participantCount: 12 } });
  startRevisedExperiment
    .mockRejectedValueOnce({ status: 409, code: 'REVIEW_PROCESSING', registered })
    .mockResolvedValueOnce({ experimentId: 9 });
  const { start } = read(() => useRevisedDocument(scope));
  await expect(start.mutateAsync(file)).rejects.toMatchObject({ status: 409 });
  await expect(start.mutateAsync(file)).resolves.toEqual({ experimentId: 9 });
  expect(startRevisedExperiment.mock.lastCall[0].registered).toBe(registered);
  // 다른 파일을 고르면 다시 올린다
  startRevisedExperiment.mockResolvedValueOnce({ experimentId: 10 });
  await start.mutateAsync(new File(['other'], '다른수정본.pdf', { type: 'application/pdf' }));
  expect(startRevisedExperiment.mock.lastCall[0].registered).toBeUndefined();
});
