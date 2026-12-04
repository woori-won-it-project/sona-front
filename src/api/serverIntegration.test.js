import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  analysisPollInterval,
  isAcceptedAnalysis,
  isAnalysisFailedAfterAccept,
} from '../pages/analysisProgressState';
import {
  isRevisionJobActive,
  revisionState,
  toRevisionDetail,
  toRevisionQuestion,
} from './documentRevision';

afterEach(() => {
  vi.doUnmock('./client');
  vi.resetModules();
});

describe('04 문서 분석 비동기 (sona-server #108)', () => {
  it('202 ANALYZING 을 접수로 받아들이고, 다른 검수·단계는 거절한다', () => {
    expect(isAcceptedAnalysis(202, { reviewId: 3, currentStep: 'ANALYZING' }, '3')).toBe(true);
    expect(isAcceptedAnalysis(200, { reviewId: 3, currentStep: 'QUESTION_SELECT' }, '3')).toBe(
      true,
    );
    expect(isAcceptedAnalysis(202, { reviewId: 4, currentStep: 'ANALYZING' }, '3')).toBe(false);
    expect(isAcceptedAnalysis(202, { reviewId: 3, currentStep: 'DOC_UPLOAD' }, '3')).toBe(false);
  });

  it('실서버에서 분석 중일 때만 3초마다 다시 읽는다', () => {
    expect(analysisPollInterval({ currentStep: 'ANALYZING' }, false)).toBe(3000);
    expect(analysisPollInterval({ currentStep: 'ANALYZING' }, true)).toBe(false);
    expect(analysisPollInterval({ currentStep: 'QUESTION_SELECT' }, false)).toBe(false);
    expect(analysisPollInterval(undefined, false)).toBe(false);
  });

  it('접수 뒤 DOC_UPLOAD 로 돌아오면 실패, 요청 중이거나 접수 전이면 아니다', () => {
    const back = { currentStep: 'DOC_UPLOAD' };
    expect(isAnalysisFailedAfterAccept(back, { accepted: true, writing: false })).toBe(true);
    expect(isAnalysisFailedAfterAccept(back, { accepted: true, writing: true })).toBe(false);
    expect(isAnalysisFailedAfterAccept(back, { accepted: false, writing: false })).toBe(false);
    expect(
      isAnalysisFailedAfterAccept({ currentStep: 'ANALYZING' }, { accepted: true, writing: false }),
    ).toBe(false);
  });

  it('start 는 202 응답을 돌려주고 200 완료 형식이 아니어도 실패로 보지 않는다', async () => {
    const post = vi.fn().mockResolvedValue({
      status: 202,
      data: { data: { reviewId: 3, currentStep: 'ANALYZING' } },
    });
    vi.doMock('./client', () => ({ default: { post, get: vi.fn() } }));
    const { analysisProgressApi } = await import('./analysisProgress');
    await expect(analysisProgressApi.start({ reviewId: '3' })).resolves.toEqual({
      reviewId: 3,
      currentStep: 'ANALYZING',
    });
    expect(post).toHaveBeenCalledWith('/reviews/3/analysis');
  });
});

const detail = (generation, suggestion = null) => ({
  experimentId: 9,
  questionId: 7,
  number: 1,
  questionText: '문항',
  level: 'HIGH',
  accuracy: 40,
  personaCount: 4,
  source: { text: '원문', documentId: 2, version: 1 },
  suggestion,
  generation,
});
const previous = { suggestionId: 5, text: '이전 제안', reason: '이유', changes: [] };

describe('09 수정 제안 비동기 (sona-server #114)', () => {
  it('작업 상태를 화면 상태로 바꾼다', () => {
    for (const status of ['PENDING', 'QUEUED', 'RUNNING']) {
      expect(isRevisionJobActive(status)).toBe(true);
      expect(revisionState({ status }, previous)).toBe('processing');
    }
    expect(revisionState({ status: 'FAILED' }, previous)).toBe('failed');
    expect(revisionState({ status: 'SUCCEEDED' }, previous)).toBe('saved');
    expect(revisionState(null, null)).toBe('idle');
  });

  it('실패하면 failureCode 를 주고 이전 제안은 그대로 둔다', () => {
    const model = toRevisionDetail(
      detail({ jobId: 'j1', status: 'FAILED', failureCode: 'RECOVERY_EXHAUSTED' }, previous),
    );
    expect(model).toMatchObject({
      state: 'failed',
      failureCode: 'RECOVERY_EXHAUSTED',
      jobId: 'j1',
      suggestion: { suggestionId: '5', text: '이전 제안' },
    });
  });

  it('성공하면 새 제안, 실패 코드는 없다', () => {
    const model = toRevisionDetail(detail({ jobId: 'j2', status: 'SUCCEEDED' }, previous));
    expect(model).toMatchObject({ state: 'saved', failureCode: null });
  });

  it('목록 generationStatus 로 만드는 중을 표시한다', () => {
    const row = { questionId: 7, number: 1, questionText: '문항', sourceAvailable: true };
    expect(toRevisionQuestion({ ...row, generationStatus: 'RUNNING' }).generating).toBe(true);
    expect(toRevisionQuestion({ ...row, generationStatus: 'FAILED' }).generating).toBe(false);
    expect(toRevisionQuestion(row).generating).toBe(false);
  });

  it('일괄 접수의 실패 재시도 토큰을 보내고 문항별 접수·제외 결과를 보존한다', async () => {
    const retryId = 'ebf0d689-33a9-4081-b533-a2de05c6165c';
    const items = [{ questionId: 7 }, { questionId: 8, failedJobId: retryId }];
    const accepted = { questionId: 7, outcome: 'ACCEPTED', jobId: 'j7', status: 'PENDING' };
    const skipped = { questionId: 8, outcome: 'ALREADY_SUGGESTED' };
    const post = vi.fn().mockResolvedValue({
      status: 202,
      data: { data: { items: [accepted, skipped] } },
    });
    vi.doMock('./client', () => ({ default: { post } }));
    const { documentRevisionApi } = await import('./documentRevision');

    await expect(documentRevisionApi.generateBulk({ experimentId: '9', items })).resolves.toEqual([
      { ...accepted, questionId: '7' },
      { ...skipped, questionId: '8' },
    ]);
    expect(post).toHaveBeenCalledExactlyOnceWith('/experiments/9/revisions/bulk', { items });
  });

  it('일괄 응답에 요청한 문항 대신 중복 문항이 있으면 접수 여부 미확인으로 처리한다', async () => {
    const post = vi.fn().mockResolvedValue({
      status: 202,
      data: {
        data: {
          items: [
            { questionId: 7, outcome: 'NO_SOURCE' },
            { questionId: 7, outcome: 'NO_SOURCE' },
          ],
        },
      },
    });
    vi.doMock('./client', () => ({ default: { post } }));
    const { documentRevisionApi } = await import('./documentRevision');

    await expect(
      documentRevisionApi.generateBulk({
        experimentId: '9',
        items: [{ questionId: 7 }, { questionId: 8 }],
      }),
    ).rejects.toEqual({ code: 'REVISION_RESPONSE_UNCONFIRMED' });
  });

  it('generate 는 202 접수 뒤 상세를 다시 읽어 만드는 중 상태를 돌려준다', async () => {
    const post = vi.fn().mockResolvedValue({
      status: 202,
      data: { data: { jobId: 'j3', questionId: 7, status: 'PENDING' } },
    });
    const get = vi.fn().mockResolvedValue({
      data: { data: detail({ jobId: 'j3', status: 'PENDING' }) },
    });
    vi.doMock('./client', () => ({ default: { post, get } }));
    const { documentRevisionApi } = await import('./documentRevision');
    const model = await documentRevisionApi.generate({ experimentId: '9', questionId: '7' });
    expect(post).toHaveBeenCalledWith('/experiments/9/questions/7/revision');
    expect(model).toMatchObject({ state: 'processing', jobId: 'j3' });
  });

  it('202 가 아니거나 다른 문항 작업이면 확인 실패', async () => {
    const post = vi.fn().mockResolvedValue({
      status: 200,
      data: { data: { jobId: 'j4', questionId: 8, status: 'PENDING' } },
    });
    vi.doMock('./client', () => ({ default: { post, get: vi.fn() } }));
    const { documentRevisionApi } = await import('./documentRevision');
    await expect(
      documentRevisionApi.generate({ experimentId: '9', questionId: '7' }),
    ).rejects.toEqual({ code: 'REVISION_RESPONSE_UNCONFIRMED' });
  });
});

describe('06 승인은 보기 키만 서버로 보낸다', () => {
  it('예/아니요는 서버에 보내지 않는다', async () => {
    const post = vi.fn();
    vi.doMock('./client', () => ({ default: { post, get: vi.fn() } }));
    const { questionApprovalApi } = await import('./questionApproval');
    await expect(
      questionApprovalApi.approve({ questionId: 7, referenceAnswer: 'YES' }),
    ).rejects.toEqual({ code: 'INVALID_INPUT' });
    expect(post).not.toHaveBeenCalled();
  });
});
