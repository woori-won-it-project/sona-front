import { useEffect, useMemo, useState } from 'react';
import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { analysisProgressApi } from '@/api/analysisProgress';
import { createMockAnalysisApi, getMockAnalysis } from '@/api/mocks/analysisProgress';
import {
  analysisPollInterval,
  analysisWriteMarkers,
  canOpenQuestions,
  hasConfirmedAnalysisFailure,
  isAnalysisFailedAfterAccept,
  isDefiniteAnalysisFailure,
} from '@/pages/analysisProgressState';
import { useResumeRefetch } from './useResumeRefetch';

const activeWrites = new Set();

export function isAnalysisWriteActive(reviewId, mock) {
  return activeWrites.has(
    JSON.stringify(['analysis-write', mock ? 'mock' : 'server', String(reviewId)]),
  );
}

/** 검수 상세(분석 상태) 캐시 키. 05 화면 가드(RequireAnalyzedReview)가 읽어 둔 상세를 다른 곳에서 꺼낼 때도 쓴다 */
export function analysisReviewKey(reviewId, mock, scenario = null) {
  return ['analysis-review', mock ? 'mock' : 'server', reviewId, scenario];
}

export function useAnalysisReview(reviewId, mock, scenario = null, enabled = true, poll = false) {
  const api = useMemo(
    () => (mock ? createMockAnalysisApi(scenario) : analysisProgressApi),
    [mock, scenario],
  );
  const scope = mock ? 'mock' : 'server';
  const queryKey = analysisReviewKey(reviewId, mock, scenario);
  const detail = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const review = await api.getReview({ reviewId, signal });
      if (review?.reviewId !== Number(reviewId) || typeof review.currentStep !== 'string') {
        throw new Error('요청한 검수의 상태를 확인하지 못했어요.');
      }
      return review;
    },
    enabled: enabled && Number.isSafeInteger(Number(reviewId)) && /^[1-9]\d*$/.test(reviewId ?? ''),
    retry: false,
    // 서버는 분석을 202 로 접수하고 뒤에서 돈다 (sona-server #108). 분석 중이면 3초마다 다시 읽는다
    refetchInterval: poll ? ({ state }) => analysisPollInterval(state.data, mock) : false,
  });
  // 잠금·절전에서 돌아오면 3초를 기다리지 않고 바로 다시 읽는다 (폴링하는 04 화면에서만)
  useResumeRefetch(poll && Boolean(analysisPollInterval(detail.data, mock)), detail.refetch);
  return { api, detail, scope };
}

export function useAnalysisProgress(reviewId, mock, scenario) {
  const { api, detail, scope } = useAnalysisReview(reviewId, mock, scenario, true, true);
  const queryClient = useQueryClient();
  const writeKey = ['analysis-write', scope, reviewId];
  const lockKey = JSON.stringify(writeKey);
  const markers = analysisWriteMarkers(reviewId, mock);
  const pendingWrites = useMutationState({
    filters: { mutationKey: writeKey, status: 'pending', exact: true },
    select: () => true,
  });
  const write = useMutation({
    mutationKey: writeKey,
    networkMode: 'always',
    retry: false,
    async mutationFn() {
      let submitted = false;
      try {
        const latest = await api.getReview({ reviewId });
        if (latest?.reviewId !== Number(reviewId)) return { kind: 'lookup-error' };
        if (latest.currentStep !== 'DOC_UPLOAD' || latest.status !== 'IN_PROGRESS') {
          return { kind: 'state', review: latest };
        }
        submitted = true;
        markers.failed.clear();
        markers.accepted.clear();
        markers.pending.mark();
        const result = await api.start({ reviewId });
        markers.pending.clear();
        // 접수됨: 이 뒤에 DOC_UPLOAD 로 돌아오면 분석 실패로 본다
        markers.accepted.mark();
        return { kind: 'state', review: result };
      } catch (error) {
        if (!submitted) return { kind: 'lookup-error', code: error?.code };
        if (isDefiniteAnalysisFailure(error)) {
          markers.pending.clear();
          markers.failed.mark();
          return { kind: 'failed', code: error.code };
        }
        return { kind: 'unconfirmed', code: error?.code };
      } finally {
        // Retain the lock until the fresh detail has been requested after the write.
        await queryClient.invalidateQueries({ queryKey: ['analysis-review', scope, reviewId] });
        void queryClient.invalidateQueries({ queryKey: ['review-home'] });
        activeWrites.delete(lockKey);
      }
    },
  });

  const pending = write.isPending || pendingWrites.length > 0;
  function start() {
    if (pending || activeWrites.has(lockKey)) return;
    activeWrites.add(lockKey);
    write.mutate();
  }

  // The clock only advances the existing animated mock scenarios.
  const [clock, setClock] = useState(() => Date.now());
  const mockReview = mock ? getMockAnalysis(reviewId, scenario, clock) : null;
  const mockRunning = mock && (pending || mockReview?.currentStep === 'ANALYZING');
  useEffect(() => {
    if (!mockRunning || /^(stage|phase)-[1-5]$/.test(scenario ?? '')) return;
    const timer = setInterval(() => setClock(Date.now()), 125);
    return () => clearInterval(timer);
  }, [mockRunning, scenario]);

  const observed = detail.data?.reviewId === Number(reviewId) ? detail.data : null;
  const confirmed = write.data?.kind === 'state' ? write.data.review : null;
  const review =
    mockReview ??
    (canOpenQuestions(observed) || !canOpenQuestions(confirmed) ? observed : confirmed);
  const analysisFinished = canOpenQuestions(review);
  useEffect(() => {
    if (!analysisFinished || pending) return;
    const markers = analysisWriteMarkers(reviewId, mock);
    markers.pending.clear();
    markers.failed.clear();
    markers.accepted.clear();
  }, [analysisFinished, mock, pending, reviewId]);
  const completion = useQuery({
    queryKey: ['analysis-questions', scope, reviewId, scenario],
    enabled: !pending && review?.currentStep === 'QUESTION_SELECT',
    queryFn: async ({ signal }) => {
      const questions = await api.listQuestions({ reviewId, signal });
      if (!Array.isArray(questions)) throw new Error('응답 형식을 확인해 주세요.');
      return questions;
    },
    retry: false,
  });
  const failed =
    review?.currentStep === 'DOC_UPLOAD' &&
    (hasConfirmedAnalysisFailure(review) ||
      review.failedStage != null ||
      markers.failed.isPending() ||
      isAnalysisFailedAfterAccept(review, {
        accepted: markers.accepted.isPending(),
        writing: pending,
      }));
  const recoverable = review?.currentStep === 'DOC_UPLOAD' && markers.pending.isPending();
  return { detail, write, completion, review, pending, start, failed, recoverable };
}
