import { state, render, button } from '../../test/workflowPageHarness';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import QuestionApprovalPage from './QuestionApprovalPage';

describe('검증 문항 승인 화면', () => {
  const selected = {
    questionId: 17,
    title: '보험금 지급 조건',
    questionText: '30일 이후에도 지급하나요?',
    status: 'SELECTED',
    referenceAnswer: 'A',
    referenceAnswerReason: '계약일 기준 30일',
    options: [
      { optionKey: 'A', optionText: '지급한다' },
      { optionKey: 'B', optionText: '지급하지 않는다' },
    ],
    evidences: [
      {
        evidenceId: 1,
        documentId: 10,
        clauseNumber: '제5조',
        sourcePage: 3,
        evidenceText: '계약 이후 보장 범위',
      },
      {
        evidenceId: 2,
        disputeCaseId: 10,
        caseTitle: '지급 지연 분쟁',
        evidenceText: '확정일 해석',
      },
    ],
  };

  beforeEach(() => {
    state.params = { reviewId: '31' };
    state.hooks.approval = {
      review: {
        data: {
          currentStep: 'ANSWER_APPROVE',
          documents: [{ documentId: 10, filename: '샘플약관.pdf', documentType: 'TERMS' }],
        },
      },
      list: {},
      detail: { data: selected },
      questions: [selected],
      selected,
      available: true,
      perform: vi.fn(),
    };
  });

  it('숫자형 선택지와 약관 및 분쟁 근거를 표시하고 해당 문항의 답안만 승인한다', () => {
    const html = render(<QuestionApprovalPage />);
    for (const text of [
      '보험금 지급 조건',
      '지급한다',
      '<strong>30일</strong>',
      '약관 출처',
      '샘플약관.pdf',
      '제5조',
      '지급 지연 분쟁',
    ]) {
      expect(html).toContain(text);
    }
    expect(button('답안 승인').disabled).toBeFalsy();
    button('답안 승인').onClick();
    expect(state.hooks.approval.perform).toHaveBeenCalledExactlyOnceWith({
      action: 'approve',
      targetId: 17,
      referenceAnswer: 'A',
    });
  });

  it('상세 조회 실패 시 해당 문항만 다시 읽고 승인을 막는다', () => {
    const refetch = vi.fn();
    state.hooks.approval.detail = { isError: true, refetch };
    expect(render(<QuestionApprovalPage />)).toContain('검증 문항을 불러오지 못했어요.');
    expect(button('답안 승인').disabled).toBe(true);
    button('다시 시도').onClick();
    expect(refetch).toHaveBeenCalledOnce();
  });

  it('서버가 이미 페르소나 단계면 전체 승인 쓰기를 중복 실행하지 않는다', () => {
    const approved = { ...selected, status: 'APPROVED' };
    Object.assign(state.hooks.approval, {
      questions: [approved],
      selected: approved,
      detail: { data: approved },
    });
    state.hooks.approval.review.data.currentStep = 'PERSONA_SELECT';
    state.location.state = { resumedReviewId: '31' };
    expect(render(<QuestionApprovalPage />)).toContain('선택한 문항을 모두 승인했어요.');
    button('페르소나 선택으로').onClick();
    expect(state.navigate).toHaveBeenCalledWith('/personas/31', {
      state: { resumedReviewId: '31' },
    });
    expect(state.hooks.approval.perform).not.toHaveBeenCalled();
  });
});
