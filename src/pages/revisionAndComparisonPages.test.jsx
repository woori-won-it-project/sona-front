import { state, render, button } from '../../test/workflowPageHarness';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockExperimentComparison } from '@/api/mocks/experimentComparison';
import DocumentRevisionPage from './DocumentRevisionPage';
import ExperimentComparisonPage from './ExperimentComparisonPage';

describe('수정 제안 및 실험 버전 비교', () => {
  beforeEach(() => {
    state.params = { reviewId: '31', experimentId: '8' };
    state.search = 'from=12';
    state.hooks.revision = {
      context: {
        data: {
          available: true,
          questions: [
            {
              questionId: '16',
              number: 1,
              questionText: '보험금 지급 기준',
              level: 'RISK',
              accuracy: 35,
            },
            {
              questionId: '17',
              number: 2,
              questionText: '계약 대상 범위',
              sourceUnavailableReason: 'DOCUMENT_VERSION_UNAVAILABLE',
            },
            { questionId: '18', number: 3, questionText: '추가 계약 기준', generating: true },
          ],
        },
      },
      bulk: {},
      bulkTargets: [],
    };
  });

  it('문항 목록에서 근거 확인 불가·생성 중·미생성을 구분하고 실험 버전을 보존한다', () => {
    const html = render(<DocumentRevisionPage />);
    for (const text of [
      '35%',
      '문서 버전 미확인',
      '제안 만드는 중',
      '미생성',
      '/reviews/31/experiments/8/revision/16?from=12',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).toMatch(/aria-label="Q2 선택"[^>]*disabled=""/);
  });

  it('처리 여부를 확인할 수 없으면 원문을 보존하고 상태 조회만 제공한다', () => {
    state.params.questionId = '16';
    const check = vi.fn();
    state.hooks.revisionQuestion = {
      uncertain: true,
      check,
      detail: {
        isSuccess: true,
        data: {
          original: {
            text: '보장 기간은 30일입니다.',
            version: 1,
            filename: '설명서.pdf',
            page: 7,
            readCount: 2,
          },
          nextVersion: 2,
          personaCount: 3,
        },
      },
    };
    const html = render(<DocumentRevisionPage />);
    for (const text of [
      '설명서.pdf',
      'p.7',
      '기존 설명문(V1)',
      '수정 설명문(V2)',
      '생성 요청의 처리 여부를 확인하지 못했어요.',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain('AI 수정 문구 생성하기');
    button('생성 상태 확인').onClick();
    expect(check).toHaveBeenCalledOnce();
  });

  it('저장된 제안의 증감 텍스트와 적용 전 확인 사항을 함께 표시한다', () => {
    state.params.questionId = '16';
    state.hooks.revisionQuestion = {
      detail: {
        isSuccess: true,
        data: {
          original: { text: '계약일 기준으로 계산합니다.', filename: '설명서.pdf' },
          suggestion: {
            text: '진단일 기준으로 계산합니다.',
            reason: '기준일을 구분합니다.',
            checks: ['약관 기준일을 확인하세요.'],
          },
        },
      },
    };
    const html = render(<DocumentRevisionPage />);
    expect(html).toMatch(/<del[^>]*>계약<\/del>/);
    expect(html).toMatch(/<ins[^>]*>진단<\/ins>/);
    expect(html).toContain('기준일을 구분합니다.');
    expect(html).toContain('약관 기준일을 확인하세요.');
  });

  it('같은 실험끼리 비교할 때는 조회를 비활성화한다', () => {
    state.search = 'baselineExperimentId=8&targetExperimentId=8';
    state.hooks.comparison = {};
    expect(render(<ExperimentComparisonPage />)).toContain('서로 다른 완료 실험');
    expect(state.hooks.comparisonOptions.enabled).toBe(false);
  });

  it('비교할 문항이 없으면 비교 조건과 다음 할 일 링크를 보인다 (이슈 #285)', async () => {
    const scope = { reviewId: '1301', baselineExperimentId: '1', targetExperimentId: '2' };
    state.params.reviewId = scope.reviewId;
    state.search = 'baselineExperimentId=1&targetExperimentId=2&from=12';
    const data = await createMockExperimentComparison()(scope);
    state.hooks.comparison = { data: { ...data, rows: [] } };
    const html = render(<ExperimentComparisonPage />);
    expect(html).toContain('V1 실험에서 수정 제안을 받은 문항이 없어 비교할 항목이 없어요.');
    expect(html).toContain('AI 수정 제안을 연 문항만');
    expect(html).toContain('href="/reviews/1301/experiments/1/revision?from=08"');
    expect(html).toContain('제안 문구를 상품설명서에 반영해 수정본 PDF 만들기');
    expect(html).toContain('href="/reviews/1301/experiments/1/upload?from=12"');
    expect(html).not.toContain('수정본에서 바뀐 곳 확인');
  });

  it('같은 검수의 V1과 V2 비교에서 변경 문항과 돌아갈 기준 버전을 표시한다', async () => {
    const scope = { reviewId: '1301', baselineExperimentId: '1', targetExperimentId: '2' };
    state.params.reviewId = scope.reviewId;
    state.search = 'baselineExperimentId=1&targetExperimentId=2&from=12&returnToBaseline=1';
    state.hooks.comparison = { data: await createMockExperimentComparison()(scope) };
    const html = render(<ExperimentComparisonPage />);
    expect(html).toContain('수정 제안');
    expect(html).toContain('수정본에서 바뀐 곳 확인');
    expect(html).toContain('V1');
    expect(html).toContain('V2');
    expect(html).toContain('/reviews/1301/experiments/1/report');
    expect(state.hooks.comparisonOptions.scope).toEqual(scope);
  });
});
