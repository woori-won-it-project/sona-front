import { describe, expect, it, vi } from 'vitest';
import {
  approvalAnswerOptions,
  correctOptionKey,
  isReferenceAnswer,
} from '../pages/questionApprovalState';
import { toApprovalDetail } from './questionApproval';

const serverDetail = {
  questionId: 7,
  status: 'SELECTED',
  questionText: '최초계약일부터 180일 이내 로봇수술을 받으면 몇 %를 지급하나요?',
  referenceAnswer: null,
  options: [
    { optionKey: 'A', optionText: '10%', correct: false, critical: false },
    { optionKey: 'B', optionText: '25%', correct: true, critical: false },
    { optionKey: 'C', optionText: '50%', correct: false, critical: true },
  ],
};

describe('06 숫자형 문항 승인 (서버 보기 3개)', () => {
  it('서버 문항은 보기 3개를 답으로 보여 주고, 정답 표시된 보기를 기본 답으로 쓴다', () => {
    expect(approvalAnswerOptions(serverDetail)).toEqual([
      { value: 'A', label: 'A. 10%' },
      { value: 'B', label: 'B. 25%' },
      { value: 'C', label: 'C. 50%' },
    ]);
    expect(correctOptionKey(serverDetail)).toBe('B');
    expect(toApprovalDetail(serverDetail)).toMatchObject({ referenceAnswer: 'B' });
  });

  it('보기가 없는 목업 문항은 예/아니요 그대로', () => {
    const mock = { questionId: 1, referenceAnswer: 'YES' };
    expect(approvalAnswerOptions(mock).map(({ value }) => value)).toEqual(['YES', 'NO']);
    expect(toApprovalDetail(mock)).toBe(mock);
  });

  it('보기 키와 예/아니요 모두 답으로 인정한다', () => {
    for (const answer of ['A', 'B', 'C', 'YES', 'NO']) expect(isReferenceAnswer(answer)).toBe(true);
    for (const answer of ['D', '', null, undefined]) expect(isReferenceAnswer(answer)).toBe(false);
  });

  it('07 실험 시작 모달은 숫자형 문항의 승인된 보기 키를 기준답안으로 읽는다', async () => {
    const { readApprovedQuestions } = await import('./personaExperiment');
    const approved = { ...serverDetail, status: 'APPROVED' };
    const api = { getQuestion: async () => toApprovalDetail(approved) };
    await expect(
      readApprovedQuestions(api, {
        reviewId: '5',
        questions: [{ questionId: 7, status: 'APPROVED', questionText: approved.questionText }],
      }),
    ).resolves.toEqual([
      {
        questionId: 7,
        status: 'APPROVED',
        questionText: approved.questionText,
        referenceAnswer: 'B',
      },
    ]);
  });

  it('승인은 correctOptionKey 로 보내고, 응답의 보기 키를 답으로 돌려준다', async () => {
    vi.resetModules();
    const post = vi.fn().mockResolvedValue({
      data: { data: { questionId: 7, correctOptionKey: 'C', status: 'APPROVED' } },
    });
    vi.doMock('./client', () => ({ default: { post, get: vi.fn() } }));
    const { questionApprovalApi } = await import('./questionApproval');
    const result = await questionApprovalApi.approve({ questionId: 7, referenceAnswer: 'C' });
    expect(post).toHaveBeenCalledWith('/questions/7/approve', { correctOptionKey: 'C' });
    expect(result).toMatchObject({ questionId: 7, status: 'APPROVED', referenceAnswer: 'C' });
    vi.doUnmock('./client');
  });
});
