import { describe, expect, it } from 'vitest';
import {
  canDeleteReview,
  hasReport,
  resumePath,
  restartPath,
  reviewStepPath,
  activeRerunHandoff,
  activeRerunPath,
  isRunningStep,
  rerunInProgress,
  reviewMeta,
  stepProgress,
} from './reviewHomeState';

describe('검수 홈 진행률과 리포트 대상', () => {
  it('지금 단계로 첫 리포트까지의 진행률을 계산한다', () => {
    expect(stepProgress('DOC_UPLOAD')).toBe(14);
    expect(stepProgress('PERSONA_SELECT')).toBe(71);
    expect(stepProgress('EXPERIMENT')).toBe(86);
    expect(stepProgress('REPORT')).toBe(100);
    expect(stepProgress('REUPLOAD')).toBe(100);
    expect(stepProgress('UNKNOWN')).toBeNull();
  });

  it('실험을 마친 검수만 리포트 목록에 올린다', () => {
    expect(hasReport({ status: 'COMPLETED', currentStep: 'REPORT' })).toBe(true);
    expect(hasReport({ status: 'IN_PROGRESS', currentStep: 'REUPLOAD' })).toBe(true);
    expect(hasReport({ status: 'IN_PROGRESS', currentStep: 'PERSONA_SELECT' })).toBe(false);
  });
});

const review = { reviewId: 19, status: 'IN_PROGRESS', currentStep: 'DOC_UPLOAD' };

describe('review home actions', () => {
  it('uses the selected review ID when resuming a supported step', () => {
    expect(resumePath(review)).toBe('/documents/19');
    expect(resumePath({ ...review, reviewId: 29, currentStep: 'QUESTION_SELECT' })).toBe(
      '/questions/29',
    );
    expect(resumePath({ ...review, reviewId: 37, currentStep: 'PERSONA_SELECT' })).toBe(
      '/personas/37',
    );
    expect(resumePath({ ...review, reviewId: 41, currentStep: 'ANSWER_APPROVE' })).toBe(
      '/approval/41',
    );
  });

  it('resumes a confirmed failure or running analysis in screen 04', () => {
    expect(resumePath({ ...review, analysisStatus: 'FAILED' })).toBe('/analysis/19');
    expect(resumePath({ ...review, currentStep: 'ANALYZING' })).toBe('/analysis/19');
    expect(resumePath({ ...review, analysisStatus: 'UNKNOWN' })).toBe('/documents/19');
    expect(
      resumePath({ ...review, currentStep: 'QUESTION_SELECT', analysisStatus: 'FAILED' }),
    ).toBe('/questions/19');
  });

  it('does not send completed or unsupported steps into an earlier screen', () => {
    expect(resumePath({ ...review, status: 'COMPLETED' })).toBeNull();
    // 실험 이후 단계는 그 검수의 최신 리포트로 이어진다
    expect(resumePath({ ...review, currentStep: 'REVISION' })).toBe('/reviews/19/report');
    expect(resumePath({ ...review, currentStep: 'REPORT' })).toBe('/reviews/19/report');
    expect(resumePath({ ...review, reviewId: 0 })).toBeNull();
  });

  it('sends every step to its own screen, including a running experiment', () => {
    const cases = [
      ['DOC_UPLOAD', '/documents/19'],
      ['ANALYZING', '/analysis/19'],
      ['QUESTION_SELECT', '/questions/19'],
      ['ANSWER_APPROVE', '/approval/19'],
      ['PERSONA_SELECT', '/personas/19'],
      ['EXPERIMENT', '/personas/19'],
      ['REPORT', '/reviews/19/report'],
      ['REVISION', '/reviews/19/report'],
      ['REUPLOAD', '/reviews/19/report'],
    ];
    for (const [currentStep, path] of cases) {
      expect(resumePath({ ...review, currentStep }), currentStep).toBe(path);
    }
    expect(resumePath({ ...review, currentStep: 'unknown' })).toBeNull();
  });

  it('restores the first experiment on the persona screen and a rerun on its own screen', () => {
    const initial = {
      experimentId: 41,
      experimentType: 'INITIAL',
      parentExperimentId: null,
      roundNumber: 1,
      status: 'RUNNING',
      documentId: 7,
      documentVersion: 1,
    };
    const experimenting = { ...review, currentStep: 'EXPERIMENT', activeExperiment: initial };
    expect(resumePath(experimenting)).toBe('/personas/19');
    expect(activeRerunHandoff(experimenting)).toBeNull();

    const rerun = {
      ...initial,
      experimentId: 42,
      experimentType: 'RERUN',
      parentExperimentId: 41,
      roundNumber: 2,
      documentId: 9,
      documentVersion: 2,
    };
    const rerunning = { ...experimenting, activeExperiment: rerun };
    expect(resumePath(rerunning)).toBe('/reviews/19/experiments/42/rerun/2');
    expect(activeRerunHandoff(rerunning)).toEqual({
      experimentType: 'RERUN',
      reviewId: '19',
      experimentId: '42',
      documentVersion: '2',
      documentId: 9,
      parentExperimentId: 41,
    });
    // 재실험 정보가 모자라면 07 화면으로 보낸다 (그 화면이 다시 확인한다)
    for (const broken of [
      { ...rerun, parentExperimentId: null },
      { ...rerun, documentVersion: 1 },
      { ...rerun, experimentId: '42' },
    ]) {
      expect(resumePath({ ...experimenting, activeExperiment: broken })).toBe('/personas/19');
    }
    expect(activeRerunPath({ ...rerunning, reviewId: 0 })).toBeNull();
  });

  it('marks only server-side running steps as in progress', () => {
    expect(isRunningStep('ANALYZING')).toBe(true);
    expect(isRunningStep('EXPERIMENT')).toBe(true);
    for (const step of ['DOC_UPLOAD', 'PERSONA_SELECT', 'REPORT', undefined]) {
      expect(isRunningStep(step)).toBe(false);
    }
  });

  it('allows completed report stages and blocks processing or stale stages', () => {
    expect(canDeleteReview(review)).toBe(true);
    expect(canDeleteReview({ ...review, status: 'COMPLETED' })).toBe(false);
    const completed = { ...review, status: 'COMPLETED', currentStep: 'REPORT' };
    expect(canDeleteReview(completed, 'COMPLETED')).toBe(true);
    expect(canDeleteReview(completed, 'IN_PROGRESS')).toBe(false);
    expect(canDeleteReview({ ...completed, activeExperiment: { experimentId: 1 } })).toBe(false);
    for (const currentStep of ['ANALYZING', 'EXPERIMENT', 'unknown']) {
      expect(canDeleteReview({ ...review, currentStep })).toBe(false);
    }
  });
});

describe('검수 목록 구분 정보', () => {
  it('검수 번호, 최신 버전, 마지막 진행 시간을 보여준다', () => {
    expect(reviewMeta({ reviewId: 15, latestVersion: 2, updatedAt: '2026-12-02T18:05:00' })).toBe(
      '검수 #15 · V2 · 12월 2일 18:05',
    );
    expect(reviewMeta({ reviewId: 12, latestVersion: 1, updatedAt: '2026-12-02T09:20:00' })).toBe(
      '검수 #12 · V1 · 12월 2일 09:20',
    );
    // 운영 서버(UTC)가 시간대를 붙여 보내면 한국 시간으로 바꾼다 (#113)
    expect(reviewMeta({ reviewId: 7, latestVersion: 1, updatedAt: '2026-12-02T18:05:00Z' })).toBe(
      '검수 #7 · V1 · 12월 3일 03:05',
    );
    expect(
      reviewMeta({ reviewId: 7, latestVersion: 1, updatedAt: '2026-12-03T03:05:00+09:00' }),
    ).toBe('검수 #7 · V1 · 12월 3일 03:05');
  });

  it('V 번호는 문서 버전이 아니라 리포트와 같은 실험 회차를 쓴다', () => {
    // 검수 115: 수정본 문서는 V7 까지 쌓였지만 끝난 실험은 5회차
    expect(reviewMeta({ reviewId: 115, latestVersion: 7, latestRound: 5, updatedAt: null })).toBe(
      '검수 #115 · V5',
    );
    // 실험 전이면 문서 버전
    expect(
      reviewMeta({ reviewId: 116, latestVersion: 1, latestRound: null, updatedAt: null }),
    ).toBe('검수 #116 · V1');
  });

  it('버전·시간이 없으면 검수 번호만 보여준다', () => {
    expect(reviewMeta({ reviewId: 3, latestVersion: null, updatedAt: null })).toBe('검수 #3');
  });
});

describe('restartPath (이슈 #210)', () => {
  const review = { reviewId: 7, status: 'IN_PROGRESS' };

  it('stays on 07 when the failed first experiment sent the review back to persona selection', () => {
    expect(restartPath({ ...review, currentStep: 'PERSONA_SELECT' })).toBeNull();
  });

  it('follows the review to another screen when it has moved on', () => {
    expect(restartPath({ ...review, currentStep: 'REUPLOAD' })).toBe('/reviews/7/report');
    expect(
      restartPath({
        ...review,
        currentStep: 'EXPERIMENT',
        activeExperiment: {
          experimentType: 'RERUN',
          experimentId: 12,
          parentExperimentId: 9,
          documentVersion: 2,
        },
      }),
    ).toBe('/reviews/7/experiments/12/rerun/2');
  });

  it('keeps 07 for a first experiment that is already running again', () => {
    expect(
      restartPath({
        ...review,
        currentStep: 'EXPERIMENT',
        activeExperiment: { experimentType: 'INITIAL', experimentId: 13 },
      }),
    ).toBeNull();
  });
});

describe('reviewStepPath (이슈 #210: 07·11 진입 시 지금 단계 화면)', () => {
  it('sends a completed review to its latest report', () => {
    expect(reviewStepPath({ reviewId: 7, status: 'COMPLETED', currentStep: 'REPORT' })).toBe(
      '/reviews/7/report',
    );
  });

  it.each(['REPORT', 'REVISION', 'REUPLOAD'])('sends %s to the report', (currentStep) => {
    expect(reviewStepPath({ reviewId: 7, status: 'IN_PROGRESS', currentStep })).toBe(
      '/reviews/7/report',
    );
  });

  it.each([
    ['QUESTION_SELECT', '/questions/7'],
    ['ANSWER_APPROVE', '/approval/7'],
    ['ANALYZING', '/analysis/7'],
  ])('sends an earlier step %s to its screen', (currentStep, path) => {
    expect(reviewStepPath({ reviewId: 7, status: 'IN_PROGRESS', currentStep })).toBe(path);
  });

  it('returns null when the step cannot be judged', () => {
    expect(reviewStepPath(null)).toBeNull();
    expect(
      reviewStepPath({ reviewId: 7, status: 'IN_PROGRESS', currentStep: 'UNKNOWN' }),
    ).toBeNull();
  });
});

describe('rerunInProgress (이슈 #283)', () => {
  it('첫 실험이 끝난 뒤 재실험 중인 검수만 고른다', () => {
    expect(rerunInProgress({ status: 'COMPLETED', currentStep: 'EXPERIMENT' })).toBe(true);
    expect(rerunInProgress({ status: 'COMPLETED', currentStep: 'REPORT' })).toBe(false);
    expect(rerunInProgress({ status: 'COMPLETED', currentStep: 'REUPLOAD' })).toBe(false);
    // 첫 실험 중인 검수는 진행 중 목록에서 이어하기로 간다
    expect(rerunInProgress({ status: 'IN_PROGRESS', currentStep: 'EXPERIMENT' })).toBe(false);
    expect(rerunInProgress(undefined)).toBe(false);
  });
});
