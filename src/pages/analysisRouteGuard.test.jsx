import { fixture, render, control } from '../../test/workflowInteractionHarness';
import { describe, expect, it, vi } from 'vitest';
import { issueStepBack, isStepBackOpen } from './questionStepBack';
import RequireAnalyzedReview from '@/components/analysis/RequireAnalyzedReview';

describe('분석 상태 가드', () => {
  const page = <RequireAnalyzedReview>질문 선택 본문</RequireAnalyzedReview>;

  it('조회가 완료되기 전 본문을 잠그고 조회 실패는 새로 확인할 수 있다', () => {
    fixture.analysis = { isFetching: true };
    expect(render(page)).toContain('분석 상태를 확인하고 있어요.');
    expect(render(page)).not.toContain('질문 선택 본문');
    expect(fixture.analysisArgs).toEqual(['31', false, null, true]);
    fixture.analysis = { isError: true, refetch: vi.fn() };
    expect(render(page)).toContain('role="alert"');
    control('button', '상태 다시 확인').onClick();
    expect(fixture.analysis.refetch).toHaveBeenCalledOnce();
  });

  it.each([
    ['0', 0, 'QUESTION_SELECT', '/reviews'],
    ['31', 99, 'QUESTION_SELECT', '/reviews'],
    ['31', 31, 'DOC_UPLOAD', '/analysis/31'],
    ['31', 31, 'ANSWER_APPROVE', '/approval/31'],
    ['31', 31, 'QUESTION_SELECT', null],
  ])('검수 %s에 조회된 %s의 %s 상태에 맞게 화면을 연다', (id, reviewId, currentStep, to) => {
    fixture.id = id;
    fixture.analysis = {
      isFetchedAfterMount: true,
      data: { reviewId, currentStep, status: 'IN_PROGRESS' },
    };
    const html = render(page);
    if (to) {
      expect(html).toContain('data-path="' + to + '"');
      expect(html).not.toContain('질문 선택 본문');
    } else {
      expect(html).toBe('질문 선택 본문');
    }
  });
});

it('승인 화면에서 명시적으로 되돌아갈 때만 질문 선택 진입을 허용한다', () => {
  fixture.analysis = {
    isFetchedAfterMount: true,
    data: { reviewId: 31, currentStep: 'ANSWER_APPROVE', status: 'IN_PROGRESS' },
  };
  const stepBack = issueStepBack();
  fixture.locationState = { stepBack };
  const page = <RequireAnalyzedReview>질문 선택 본문</RequireAnalyzedReview>;
  expect(render(page)).toBe('질문 선택 본문');
  fixture.effects[0]();
  expect(isStepBackOpen(stepBack)).toBe(false);
  fixture.cells = [];
  expect(render(page)).toContain('data-path="/approval/31"');
});
