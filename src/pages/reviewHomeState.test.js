import { describe, expect, it } from 'vitest';
import {
  canDeleteReview,
  hasReport,
  resumePath,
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
    expect(resumePath({ ...review, currentStep: 'EXPERIMENT' })).toBeNull();
    expect(resumePath({ ...review, reviewId: 0 })).toBeNull();
  });

  it('blocks deletion of completed, processing, and unknown reviews', () => {
    expect(canDeleteReview(review)).toBe(true);
    expect(canDeleteReview({ ...review, status: 'COMPLETED' })).toBe(false);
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

  it('버전·시간이 없으면 검수 번호만 보여준다', () => {
    expect(reviewMeta({ reviewId: 3, latestVersion: null, updatedAt: null })).toBe('검수 #3');
  });
});
