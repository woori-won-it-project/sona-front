import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { analysisProgressApi } from '@/api/analysisProgress';
import { useAnalysisProgress } from '@/hooks/useAnalysisProgress';
import AnalysisProgressPage from './AnalysisProgressPage';
import { analysisWriteMarkers } from './analysisProgressState';

vi.mock('@tanstack/react-query', async (original) => ({
  ...(await original()),
  useMutation: vi.fn(),
  useMutationState: vi.fn(),
  useQuery: vi.fn(),
  useQueryClient: vi.fn(),
}));
vi.mock('@/api/analysisProgress', () => ({
  analysisProgressApi: { getReview: vi.fn(), start: vi.fn(), listQuestions: vi.fn() },
}));

const reviewId = '31';
const uploaded = { reviewId: 31, status: 'IN_PROGRESS', currentStep: 'DOC_UPLOAD' };
const analyzing = { ...uploaded, currentStep: 'ANALYZING' };
const questionSelect = { ...uploaded, currentStep: 'QUESTION_SELECT' };
const failed = { ...uploaded, analysisStatus: 'FAILED' };

function showAnalysis({ detail = {}, completion = {}, write = {}, pendingWrites = [] } = {}) {
  useQuery.mockImplementation(({ queryKey: [type] }) => {
    if (type === 'analysis-review') return detail;
    if (type === 'analysis-questions') return completion;
    return {};
  });
  useMutation.mockImplementation(({ mutationKey }) =>
    mutationKey?.[0] === 'analysis-write' ? write : {},
  );
  useMutationState.mockReturnValue(pendingWrites);
}

function renderPage() {
  const router = createMemoryRouter(
    [{ path: '/analysis/:reviewId', element: <AnalysisProgressPage /> }],
    { initialEntries: ['/analysis/31'] },
  );
  return renderToStaticMarkup(<RouterProvider router={router} />);
}

function renderProgress() {
  let state;
  function Harness() {
    state = useAnalysisProgress(reviewId, false, null);
    return null;
  }
  renderToStaticMarkup(<Harness />);
  return state;
}

function queryOptions(key) {
  return useQuery.mock.calls.findLast(([{ queryKey }]) => queryKey[0] === key)?.[0];
}

describe('문서 분석 화면과 요청 복구', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useQueryClient.mockReturnValue({
      cancelQueries: vi.fn(),
      invalidateQueries: vi.fn(),
    });
  });

  afterEach(() => {
    Object.values(analysisWriteMarkers(reviewId, false)).forEach((marker) => marker.clear());
    vi.restoreAllMocks();
  });

  it('질문이 0건이어도 정상 조회가 끝나면 분석 완료를 표시한다', async () => {
    showAnalysis({ detail: { data: questionSelect }, completion: { isSuccess: true, data: [] } });
    const html = renderPage();
    const options = queryOptions('analysis-questions');
    analysisProgressApi.listQuestions.mockResolvedValue([]);

    expect(options.enabled).toBe(true);
    await expect(options.queryFn({})).resolves.toEqual([]);
    expect(html).toContain('분석 완료');
    expect(html).toContain('검증 질문이 준비됐어요.');
    expect(analysisProgressApi.start).not.toHaveBeenCalled();
  });

  it('질문 조회가 실패하면 분석 재시도 대신 결과 확인을 표시한다', async () => {
    showAnalysis({ detail: { data: questionSelect }, completion: { isError: true } });
    const html = renderPage();
    analysisProgressApi.listQuestions.mockResolvedValue(null);

    await expect(queryOptions('analysis-questions').queryFn({})).rejects.toThrow('응답 형식');
    expect(html).toContain('결과 다시 확인');
    expect(html).toContain('분석을 다시 실행하지 않고 검증 질문을 조회할 수 있어요.');
    expect(html).not.toContain('검증 질문이 준비됐어요.');
    expect(analysisProgressApi.start).not.toHaveBeenCalled();
  });

  it('요청 결과를 확인 중이면 분석 재시도 버튼을 표시하지 않는다', () => {
    analysisWriteMarkers(reviewId, false).pending.mark();
    showAnalysis({ detail: { data: failed } });

    const html = renderPage();

    expect(html).toContain('분석 요청 결과를 아직 확인하지 못했어요.');
    expect(html).toContain('분석 상태 확인</button>');
    expect(html).not.toContain('분석을 마치지 못했어요.');
    expect(analysisProgressApi.start).not.toHaveBeenCalled();
  });

  it('실패가 확정되면 같은 첨부로 재시도할 수 있다고 안내한다', () => {
    showAnalysis({ detail: { data: failed } });

    const html = renderPage();

    expect(html).toContain('분석을 마치지 못했어요.');
    expect(html).toContain('첨부한 문서로 다시 시도할 수 있어요.');
    expect(html).toContain('다시 시도</button>');
    expect(analysisProgressApi.start).not.toHaveBeenCalled();
  });

  it('다른 화면에서 진행 중인 같은 검수의 요청을 중복으로 시작하지 않는다', () => {
    const mutate = vi.fn();
    showAnalysis({
      detail: { data: questionSelect },
      pendingWrites: [true],
      write: { mutate },
    });

    const state = renderProgress();
    state.start();

    expect(state.pending).toBe(true);
    expect(queryOptions('analysis-questions').enabled).toBe(false);
    expect(mutate).not.toHaveBeenCalled();
  });

  it('전송 응답이 유실되면 캐시를 갱신하고 같은 검수에는 상태 확인만 수행한다', async () => {
    const mutate = vi.fn();
    analysisProgressApi.getReview.mockResolvedValue(uploaded);
    analysisProgressApi.start.mockRejectedValue({ code: 'ERR_NETWORK' });
    showAnalysis({ detail: { data: uploaded }, write: { mutate } });
    const state = renderProgress();
    const [{ mutationFn }] = useMutation.mock.lastCall;
    const queryClient = useQueryClient.mock.results.at(-1).value;

    state.start();
    state.start();
    const firstResult = await mutationFn();

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(firstResult).toEqual({ kind: 'unconfirmed', code: 'ERR_NETWORK' });
    expect(queryClient.cancelQueries).toHaveBeenCalledWith({
      queryKey: ['analysis-review', 'server', reviewId],
    });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['analysis-review', 'server', reviewId],
    });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['review-home'] });

    await expect(mutationFn()).resolves.toEqual({ kind: 'state', review: uploaded });
    expect(analysisProgressApi.getReview).toHaveBeenCalledTimes(2);
    expect(analysisProgressApi.start).toHaveBeenCalledExactlyOnceWith({ reviewId });
  });

  it('이전 요청의 실패가 확정된 뒤에는 분석을 한 번 다시 시작할 수 있다', async () => {
    const markers = analysisWriteMarkers(reviewId, false);
    markers.pending.mark();
    markers.awaitingFirstFailure.mark();
    analysisProgressApi.getReview.mockResolvedValue(failed);
    analysisProgressApi.start.mockResolvedValue(analyzing);
    const mutate = vi.fn();
    showAnalysis({ detail: { data: failed }, write: { mutate } });
    renderProgress();
    const [{ mutationFn }] = useMutation.mock.lastCall;

    await expect(mutationFn()).resolves.toEqual({ kind: 'state', review: failed });
    expect(analysisProgressApi.start).not.toHaveBeenCalled();
    expect(markers.pending.isPending()).toBe(false);

    const retry = renderProgress();
    expect(retry.failed).toBe(true);
    retry.start();
    const [retryOptions] = useMutation.mock.lastCall;
    await expect(retryOptions.mutationFn()).resolves.toEqual({ kind: 'state', review: analyzing });
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(analysisProgressApi.start).toHaveBeenCalledExactlyOnceWith({ reviewId });
  });

  it('분석 중인 검수의 조회가 일시 실패하면 다시 확인하고 권한 오류에서는 폴링을 멈춘다', () => {
    const errorUpdatedAt = Date.now();
    showAnalysis({ detail: { data: analyzing } });
    renderProgress();
    const { refetchInterval } = queryOptions('analysis-review');

    expect(refetchInterval({ state: { status: 'success', data: analyzing } })).toBe(3000);
    expect(
      refetchInterval({
        state: {
          status: 'error',
          data: analyzing,
          error: { status: 503 },
          errorUpdateCount: 1,
          errorUpdatedAt,
        },
      }),
    ).toBe(3000);
    expect(
      refetchInterval({
        state: {
          status: 'error',
          data: analyzing,
          error: { status: 403 },
          errorUpdateCount: 1,
          errorUpdatedAt,
        },
      }),
    ).toBe(false);
  });
});
