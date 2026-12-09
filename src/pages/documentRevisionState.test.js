import { describe, expect, it, vi } from 'vitest';
import { toRevisionDetail, toRevisionQuestion } from '../api/documentRevision';
import {
  canSelectRevisionQuestion,
  changeLabel,
  diagnosis,
  diffText,
  evidenceLine,
  revisionProgressLabel,
} from './documentRevisionState';

const join = (segments) => segments.map((s) => s.text).join('');

describe('수정 제안 진단', () => {
  it('가장 많이 고른 오답, 가장 큰 틀린 원인, 고친 방식을 차례로 보여 준다', () => {
    const rows = diagnosis({
      personaCount: 81,
      misread: { option: '20%', count: 34 },
      correctAnswer: '10%',
      causes: { notSeen: 5, notRemembered: 20, rememberedButWrong: 9, unknown: 0 },
      readCount: 69,
      aside: true,
      changeType: 'UNHIDE',
      reason: '1년 미만 예외를 앞으로 꺼냈습니다.',
    });

    expect(rows.map((r) => r.label)).toEqual(['무엇을 오해했나', '왜 놓쳤나', '어떻게 고쳤나']);
    expect(rows[0].text).toBe('81명 중 34명이 "20%" 보기를 골랐어요. 정답은 "10%"예요.');
    expect(rows[1].text).toBe(
      '틀린 사람 중 20명은 문장을 봤지만 답할 때 기억하지 못했어요. 원문 이 부분을 81명 중 69명만 읽었어요 (괄호 속 문장).',
    );
    expect(rows[2]).toEqual({
      label: '어떻게 고쳤나',
      tag: '괄호 꺼내기',
      text: '1년 미만 예외를 앞으로 꺼냈습니다.',
    });
  });

  it('예전 제안처럼 오답·원인 기록이 없으면 고친 방식만 보여 준다', () => {
    const rows = diagnosis({ personaCount: 81, reason: '쉽게 고쳤습니다.' });

    expect(rows).toEqual([{ label: '어떻게 고쳤나', tag: null, text: '쉽게 고쳤습니다.' }]);
  });

  it('서버 상세의 causes · misread 를 화면 모델로 넘긴다', () => {
    const detail = toRevisionDetail({
      questionId: 1,
      number: 1,
      questionText: 'q',
      personaCount: 81,
      causes: { notSeen: 1, notRemembered: 0, rememberedButWrong: 0, unknown: 0 },
      misread: { option: '20%', count: 3 },
      source: null,
      suggestion: null,
      generation: null,
    });

    expect(detail.causes.notSeen).toBe(1);
    expect(detail.misread).toEqual({ option: '20%', count: 3 });
  });
});

describe('09 수정 문구 일괄 선택', () => {
  it('미생성 문항과 재시도 가능한 실패 문항만 선택할 수 있다', () => {
    const questions = [
      { questionId: '1' },
      { questionId: '2', suggested: true },
      { questionId: '3', generating: true },
      { questionId: '4', generationStatus: 'SUCCEEDED' },
      { questionId: '5', generationStatus: 'FAILED' },
      { questionId: '6', generationStatus: 'FAILED', suggested: true },
      { questionId: '7', sourceUnavailableReason: 'EXCERPT_UNAVAILABLE' },
    ];

    expect(questions.filter(canSelectRevisionQuestion).map(({ questionId }) => questionId)).toEqual(
      ['1', '5'],
    );
  });

  it('접수 건수와 무관하게 전체 목록의 생성 중·완료 상태를 집계한다', () => {
    const pending = {};
    const generating = { generating: true };
    const completed = { suggested: true, generationStatus: 'SUCCEEDED' };
    const failed = { suggested: true, generationStatus: 'FAILED' };

    expect(revisionProgressLabel(Array(7).fill(pending))).toBe('수정 문구 생성 완료 0 / 7개');
    expect(revisionProgressLabel([generating, generating, pending, failed])).toBe(
      '수정 문구 생성 중 2개',
    );
    expect(revisionProgressLabel([completed, completed, generating, failed])).toBe(
      '생성 완료 2개 · 생성 중 1개',
    );
    expect(revisionProgressLabel([completed, failed, pending])).toBe('수정 문구 생성 완료 1 / 3개');
    expect(revisionProgressLabel(Array(7).fill(completed))).toBe('수정 문구 생성 완료 7 / 7개');
  });
});

describe('09 수정 제안 화면 계산 (이슈 #47)', () => {
  it('바꾸기 전/후를 이으면 원문·수정문이 그대로 나온다', () => {
    const before =
      '기타피부암 및 갑상선암은 암의 정의에서 제외되는 바, 기타피부암 또는 갑상선암으로 진단확정 되었을 경우 암진단비는 지급되지 않습니다.';
    const after =
      '기타피부암과 갑상선암은 암의 정의에서 제외됩니다. 따라서 기타피부암 또는 갑상선암으로 진단확정되면 암진단비를 지급하지 않습니다.';
    const diff = diffText(before, after);
    expect(join(diff.before)).toBe(before);
    expect(join(diff.after)).toBe(after);
    expect(diff.before.every((s) => s.type !== 'added')).toBe(true);
    expect(diff.after.every((s) => s.type !== 'removed')).toBe(true);
    expect(diff.before.some((s) => s.type === 'removed' && s.text.includes('및'))).toBe(true);
    expect(diff.after.some((s) => s.type === 'added' && s.text.includes('과'))).toBe(true);
    // 바뀌지 않은 긴 부분은 그대로 둔다
    expect(diff.after.some((s) => s.type === 'same' && s.text.includes('암의 정의에서 제외'))).toBe(
      true,
    );
  });

  it('같은 글이면 바뀐 곳이 없고, 빈 원문이면 전부 새로 넣은 글', () => {
    expect(diffText('같은 문장', '같은 문장')).toEqual({
      before: [{ type: 'same', text: '같은 문장' }],
      after: [{ type: 'same', text: '같은 문장' }],
    });
    expect(diffText('', '새 문장').after).toEqual([{ type: 'added', text: '새 문장' }]);
  });

  it('너무 긴 글은 비교하지 않고 통째로 바뀐 것으로 본다', () => {
    const long = 'ㄱ'.repeat(2100);
    const diff = diffText(long, `${long}ㄴ`);
    expect(diff.before).toEqual([{ type: 'removed', text: long }]);
    expect(diff.after).toEqual([{ type: 'added', text: `${long}ㄴ` }]);
  });

  it('근거 줄: 읽은 사람 수와 바꾼 점', () => {
    expect(
      evidenceLine({
        readCount: 58,
        personaCount: 81,
        changes: ["'~되는 바' 법률 말투를 두 문장으로"],
      }),
    ).toBe("원문 이 부분을 81명 중 58명만 읽음 · '~되는 바' 법률 말투를 두 문장으로");
    expect(evidenceLine({ readCount: 81, personaCount: 81 })).toBe(
      '원문 이 부분을 81명 중 81명 읽음',
    );
    expect(evidenceLine({ readCount: null, personaCount: 81, aside: true })).toBe(
      '원문이 괄호 속 문장이라 덜 읽힘',
    );
    expect(changeLabel('UNHIDE')).toBe('괄호 꺼내기');
    expect(changeLabel(null)).toBe('표현 다듬기');
  });

  it('서버 응답을 화면 모델로 바꾼다', () => {
    expect(
      toRevisionQuestion({
        questionId: 7,
        number: 1,
        questionText: '질문',
        level: 'RISK',
        accuracy: 42.3,
        sourceAvailable: false,
        suggested: false,
      }),
    ).toMatchObject({ questionId: '7', sourceUnavailableReason: 'EXCERPT_UNAVAILABLE' });

    const detail = toRevisionDetail({
      experimentId: 3,
      questionId: 7,
      number: 1,
      questionText: '질문',
      personaCount: 81,
      source: {
        documentId: 9,
        filename: 'a.pdf',
        version: 1,
        page: 4,
        text: '원문',
        aside: true,
        readCount: 13,
      },
      suggestion: {
        suggestionId: 5,
        originalText: '원문',
        text: '수정문',
        reason: '이유',
        changeType: 'UNHIDE',
        changes: ['괄호 꺼냄'],
      },
    });
    expect(detail).toMatchObject({
      state: 'saved',
      nextVersion: 2,
      personaCount: 81,
      original: { text: '원문', page: 4, readCount: 13, aside: true },
      suggestion: { suggestionId: '5', changeType: 'UNHIDE', changes: ['괄호 꺼냄'] },
    });
    expect(toRevisionDetail({ questionId: 7, source: null, suggestion: null })).toMatchObject({
      state: 'idle',
      original: null,
      sourceUnavailableReason: 'EXCERPT_UNAVAILABLE',
    });
  });
});

describe('09 서버 API 호출', () => {
  it('만들기는 POST 로 접수(202)만 받고 결과는 상세 조회로 본다 (sona-server #114)', async () => {
    vi.resetModules();
    const post = vi.fn().mockResolvedValue({
      status: 202,
      data: { data: { jobId: 'j1', questionId: 7, status: 'PENDING' } },
    });
    const get = vi.fn().mockResolvedValue({
      data: { data: { experimentId: 3, questionId: 7, source: null, suggestion: null } },
    });
    vi.doMock('../api/client', () => ({ default: { post, get } }));
    const { documentRevisionApi } = await import('../api/documentRevision');
    await documentRevisionApi.generate({ experimentId: '3', questionId: '7' });
    expect(post).toHaveBeenCalledWith('/experiments/3/questions/7/revision');
    expect(get).toHaveBeenCalledWith('/experiments/3/questions/7/revision', {
      signal: undefined,
    });
    vi.doUnmock('../api/client');
  });
});
